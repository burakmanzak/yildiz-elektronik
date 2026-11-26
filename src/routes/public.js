const fs = require('fs');
const path = require('path');
const express = require('express');
const { formatPrice } = require('../helpers');
const { Categories, Products, Requests, SORTS } = require('../db');
const { validatePartRequest } = require('../validation');

const router = express.Router();

// Ana sayfa
router.get('/', async (req, res) => {
  const [featured, brands, productCount] = await Promise.all([Products.featured(8), Products.brands(), Products.count()]);
  res.render('home', {
    title: 'TV Yedek Parça',
    categories: res.locals.navCategories,
    featured, brands: brands.slice(0, 12), productCount,
  });
});

// Ürün listesi: arama, kategori, marka, sıralama, sayfalama
router.get('/urunler', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const category = String(req.query.kategori || '');
  const brand = String(req.query.marka || '').slice(0, 30);
  const sort = SORTS[req.query.sirala] ? req.query.sirala : 'onerilen';
  const page = parseInt(req.query.sayfa, 10) || 1;

  const categories = res.locals.navCategories;
  const activeCategory = categories.find(c => c.slug === category) || null;
  const [result, brands] = await Promise.all([
    Products.search({ q, category: activeCategory ? category : '', brand, sort, page }),
    Products.brands(),
  ]);

  res.render('products', {
    title: activeCategory ? activeCategory.name : (q ? `"${q}" arama sonuçları` : 'Tüm Ürünler'),
    categories, activeCategory, brands,
    filters: { q, kategori: activeCategory ? category : '', marka: brand, sirala: sort === 'onerilen' ? '' : sort },
    ...result,
  });
});

// Kısa adres: /kategori/anakart → /urunler?kategori=anakart
router.get('/kategori/:slug', (req, res) => {
  res.redirect(301, `/urunler?kategori=${encodeURIComponent(req.params.slug)}`);
});

// Ürün paylaşım önizlemesi (WhatsApp vb.): küçük JPEG varsa onu, yoksa ürün fotoğrafını kullan
const OG_DIR = path.join(__dirname, '..', '..', 'public', 'img', 'urunler', 'og');
function productOg(p) {
  const ogFile = path.join(OG_DIR, `${p.code}.jpg`);
  const hasOg = /^\/img\/urunler\//.test(p.image_url || '') && fs.existsSync(ogFile);
  const parts = [formatPrice(p.price), p.category_name, p.tv_model ? `${p.brand} ${p.tv_model} uyumlu` : p.brand, `Ürün kodu: ${p.code}`];
  return {
    type: 'product',
    title: p.title,
    description: parts.join(' · '),
    image: hasOg ? `/img/urunler/og/${p.code}.jpg` : (p.image_url || null),
    imageWidth: hasOg ? 600 : null,
    imageHeight: hasOg ? 600 : null,
    price: p.price.toFixed(2),
    path: `/urun/${p.code}`,
  };
}

// Ürün detay
router.get('/urun/:code', async (req, res, next) => {
  const product = await Products.byCode(String(req.params.code).toUpperCase().slice(0, 20));
  if (!product) return next();
  res.render('product', { title: product.title, product, related: await Products.related(product, 4), og: productOg(product) });
});

// KVKK aydınlatma metni
router.get('/kvkk', (req, res) => {
  res.render('kvkk', { title: 'KVKK Aydınlatma Metni', updated: '26.11.2026' });
});

// Parça talep / iletişim formu
async function contactValues(req, product) {
  const values = {};
  if (req.user) Object.assign(values, { name: req.user.full_name, phone: req.user.phone || '', kvkk: true });
  if (product) Object.assign(values, { product_code: product.code, tv_model: `${product.brand} ${product.tv_model || ''}`.trim(), part: product.category_name });
  return values;
}

router.get('/iletisim', async (req, res) => {
  const code = String(req.query.urun || '').toUpperCase().slice(0, 20);
  const product = code ? await Products.byCode(code) : null;
  res.render('contact', { title: 'İletişim & Parça Talebi', values: await contactValues(req, product), errors: {}, product });
});

router.post('/iletisim', async (req, res) => {
  if (req.body.website) return res.redirect('/iletisim'); // bot tuzağı
  const { data, errors } = validatePartRequest(req.body);
  if (Object.keys(errors).length) {
    const product = data.product_code ? await Products.byCode(data.product_code) : null;
    return res.status(422).render('contact', { title: 'İletişim & Parça Talebi', values: data, errors, product });
  }
  await Requests.create({ ...data, user_id: req.user ? req.user.id : null });
  req.session.flash = {
    type: 'success',
    text: req.user ? 'Talebiniz alındı. Durumunu "Hesabım" sayfasından takip edebilirsiniz.' : 'Talebiniz alındı. En kısa sürede sizi arayacağız.',
  };
  res.redirect(req.user ? '/hesabim#talepler' : '/iletisim#form');
});

module.exports = router;

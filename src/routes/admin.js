// Yönetim paneli — giriş /giris sayfasından yapılır.
// personel: panel + parça talepleri
// yonetici: hepsi (ürün, kategori, kullanıcı yönetimi dahil)
const express = require('express');
const { Categories, Products, Requests, Users } = require('../db');
const { requireRole, ROLES } = require('../auth');
const { validateProduct, validateCategory, STATUSES } = require('../validation');
const { checkUpload, saveUpload, removeUpload } = require('../uploads');

const router = express.Router();
const staff = requireRole('personel', 'yonetici');
const adminOnly = requireRole('yonetici');

router.use((req, res, next) => { res.locals.layoutAdmin = true; next(); });

// Eski adres: /admin/giris → /giris
router.get('/giris', (req, res) => res.redirect('/giris'));

router.use(staff);

const flash = (req, type, text) => { req.session.flash = { type, text }; };

// ---------- Panel ----------
router.get('/', async (req, res) => {
  const [productCount, categories, requestCounts, latest, userCounts] = await Promise.all([
    Products.count(), Categories.all(), Requests.countByStatus(), Requests.latest(6), Users.countByRole(),
  ]);
  res.render('admin/dashboard', { title: 'Panel', productCount, categoryCount: categories.length, requestCounts, latest, userCounts });
});

// ---------- Parça talepleri (personel + yönetici) ----------
router.get('/talepler', async (req, res) => {
  const status = STATUSES.includes(req.query.durum) ? req.query.durum : '';
  const [requests, counts] = await Promise.all([Requests.all(status), Requests.countByStatus()]);
  res.render('admin/requests', { title: 'Parça Talepleri', requests, status, counts, statuses: STATUSES });
});

router.post('/talepler/:id/durum', async (req, res) => {
  if (STATUSES.includes(req.body.status)) await Requests.setStatus(req.params.id, req.body.status);
  const back = String(req.body.back || '');
  res.redirect(/^\/admin(\/[\w\-?=&]*)?$/.test(back) ? back : '/admin/talepler');
});

router.post('/talepler/:id/sil', adminOnly, async (req, res) => {
  await Requests.remove(req.params.id);
  flash(req, 'success', 'Talep silindi.');
  res.redirect('/admin/talepler');
});

// ---------- Bundan sonrası yalnızca yönetici ----------
router.use(adminOnly);

// ---------- Ürünler (CRUD) ----------
router.get('/urunler', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const kategori = String(req.query.kategori || '');
  const [result, categories] = await Promise.all([
    Products.search({ q, category: kategori, sort: 'yeni', page: parseInt(req.query.sayfa, 10) || 1, perPage: 30 }),
    Categories.all(),
  ]);
  res.render('admin/products', { title: 'Ürünler', categories, filters: { q, kategori }, ...result });
});

const emptyProduct = { code: '', title: '', brand: '', tv_model: '', category_id: 0, price_input: '', image_url: '', description: '', stock: 'stokta', featured: false };

router.get('/urunler/yeni', async (req, res) => {
  res.render('admin/product-form', { title: 'Yeni Ürün', product: emptyProduct, errors: {}, categories: await Categories.all(), action: '/admin/urunler' });
});

router.post('/urunler', async (req, res) => {
  const categories = await Categories.all();
  const { data, errors } = validateProduct(req.body, categories.map(c => c.id));
  if (!errors.code && await Products.byCode(data.code)) errors.code = 'Bu ürün kodu zaten kullanılıyor.';
  const upload = checkUpload(req);
  if (upload && upload.error) errors.image = upload.error;
  if (Object.keys(errors).length) {
    return res.status(422).render('admin/product-form', { title: 'Yeni Ürün', product: data, errors, categories, action: '/admin/urunler' });
  }
  if (upload) data.image_url = await saveUpload(req.file, upload.ext, data.code);
  await Products.create(data);
  flash(req, 'success', `${data.code} eklendi.`);
  res.redirect('/admin/urunler');
});

router.get('/urunler/:id/duzenle', async (req, res, next) => {
  const p = await Products.byId(req.params.id);
  if (!p) return next();
  const product = { ...p, price_input: p.price.toFixed(2).replace('.', ',') };
  res.render('admin/product-form', { title: 'Ürünü Düzenle', product, errors: {}, categories: await Categories.all(), action: `/admin/urunler/${p.id}` });
});

router.post('/urunler/:id', async (req, res, next) => {
  const existing = await Products.byId(req.params.id);
  if (!existing) return next();
  const categories = await Categories.all();
  const { data, errors } = validateProduct(req.body, categories.map(c => c.id));
  const clash = !errors.code && await Products.byCode(data.code);
  if (clash && clash.id !== existing.id) errors.code = 'Bu ürün kodu başka bir üründe kullanılıyor.';
  const upload = checkUpload(req);
  if (upload && upload.error) errors.image = upload.error;
  if (Object.keys(errors).length) {
    return res.status(422).render('admin/product-form', { title: 'Ürünü Düzenle', product: { ...data, id: existing.id, image_url: data.image_url || existing.image_url }, errors, categories, action: `/admin/urunler/${existing.id}` });
  }
  if (upload) data.image_url = await saveUpload(req.file, upload.ext, data.code);
  await Products.update(existing.id, data);
  // Fotoğraf değiştiyse eski yüklenmiş dosyayı sil
  if (existing.image_url !== data.image_url) await removeUpload(existing.image_url);
  flash(req, 'success', `${data.code} güncellendi.`);
  res.redirect('/admin/urunler');
});

router.post('/urunler/:id/sil', async (req, res) => {
  const p = await Products.byId(req.params.id);
  if (p) {
    await Products.remove(p.id);
    await removeUpload(p.image_url);
    flash(req, 'success', `${p.code} silindi.`);
  }
  res.redirect('/admin/urunler');
});

// ---------- Kategoriler (CRUD) ----------
router.get('/kategoriler', async (req, res) => {
  const editId = parseInt(req.query.duzenle, 10);
  const editing = editId ? await Categories.byId(editId) : null;
  res.render('admin/categories', { title: 'Kategoriler', categories: await Categories.all(), editing, values: editing || {}, errors: {} });
});

async function saveCategory(req, res, id) {
  const { data, errors } = validateCategory(req.body);
  const clash = !errors.slug && await Categories.bySlug(data.slug);
  if (clash && clash.id !== id) errors.slug = 'Bu adres başka bir kategoride kullanılıyor.';
  if (Object.keys(errors).length) {
    return res.status(422).render('admin/categories', {
      title: 'Kategoriler', categories: await Categories.all(), editing: id ? await Categories.byId(id) : null, values: data, errors,
    });
  }
  if (id) await Categories.update(id, data); else await Categories.create(data);
  flash(req, 'success', `"${data.name}" ${id ? 'güncellendi' : 'eklendi'}.`);
  res.redirect('/admin/kategoriler');
}

router.post('/kategoriler', (req, res) => saveCategory(req, res, null));
router.post('/kategoriler/:id', async (req, res, next) => {
  const c = await Categories.byId(req.params.id);
  if (!c) return next();
  return saveCategory(req, res, c.id);
});

router.post('/kategoriler/:id/sil', async (req, res) => {
  const c = (await Categories.all()).find(x => x.id === Number(req.params.id));
  if (!c) return res.redirect('/admin/kategoriler');
  if (c.product_count > 0) flash(req, 'error', `"${c.name}" içinde ${c.product_count} ürün var; önce ürünleri taşıyın veya silin.`);
  else { await Categories.remove(c.id); flash(req, 'success', `"${c.name}" silindi.`); }
  res.redirect('/admin/kategoriler');
});

// ---------- Kullanıcılar ----------
router.get('/kullanicilar', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const role = ROLES.includes(req.query.rol) ? req.query.rol : '';
  const [users, counts] = await Promise.all([Users.list({ q, role }), Users.countByRole()]);
  res.render('admin/users', { title: 'Kullanıcılar', users, counts, filters: { q, rol: role }, roles: ROLES });
});

router.post('/kullanicilar/:id/rol', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) flash(req, 'error', 'Kendi rolünüzü değiştiremezsiniz.');
  else if (ROLES.includes(req.body.role) && await Users.byId(id)) {
    await Users.setRole(id, req.body.role);
    flash(req, 'success', 'Kullanıcı rolü güncellendi.');
  }
  res.redirect('/admin/kullanicilar');
});

router.post('/kullanicilar/:id/durum', async (req, res) => {
  const id = Number(req.params.id);
  const u = await Users.byId(id);
  if (id === req.user.id) flash(req, 'error', 'Kendi hesabınızı devre dışı bırakamazsınız.');
  else if (u) {
    await Users.setActive(id, !u.is_active);
    flash(req, 'success', `${u.email} ${u.is_active ? 'devre dışı bırakıldı' : 'yeniden etkinleştirildi'}.`);
  }
  res.redirect('/admin/kullanicilar');
});

module.exports = router;

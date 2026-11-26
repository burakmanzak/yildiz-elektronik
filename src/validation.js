// Sunucu tarafı form doğrulama. Her fonksiyon { data, errors } döner.
// errors boşsa veri kaydedilebilir.

const STOCKS = ['stokta', 'az', 'sorunuz', 'tukendi'];
const STATUSES = ['yeni', 'arandi', 'tamamlandi', 'iptal'];

const clean = v => (typeof v === 'string' ? v.trim() : '');

// Türk cep/sabit telefon: 05xx..., 5xx..., +90 5xx..., 0212... kabul edilir
function normalizePhone(raw) {
  let d = clean(raw).replace(/[^\d]/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^[2-5]\d{9}$/.test(d) ? `0${d}` : null;
}

function validatePartRequest(body) {
  const data = {
    name: clean(body.name),
    phone: clean(body.phone),
    tv_model: clean(body.tv_model),
    part: clean(body.part),
    message: clean(body.message),
    product_code: clean(body.product_code).toUpperCase(),
    kvkk: body.kvkk === 'on',
  };
  const errors = {};
  if (data.name.length < 3 || data.name.length > 60) errors.name = 'Ad soyad 3–60 karakter olmalı.';
  else if (!/^[\p{L} .'-]+$/u.test(data.name)) errors.name = 'Ad soyad yalnızca harf içermeli.';

  const phone = normalizePhone(data.phone);
  if (!phone) errors.phone = 'Geçerli bir telefon numarası girin (ör. 0532 123 45 67).';
  else data.phone = phone;

  if (data.tv_model.length < 2 || data.tv_model.length > 60) errors.tv_model = 'TV marka/model bilgisini girin (ör. Samsung UE48H5570AS).';
  if (data.part.length < 2 || data.part.length > 80) errors.part = 'İstediğiniz parçayı yazın (ör. anakart, BN41-02156A).';
  if (data.message.length > 500) errors.message = 'Not en fazla 500 karakter olabilir.';
  if (data.product_code && !/^[A-Z0-9-]{4,20}$/.test(data.product_code)) data.product_code = '';
  if (!data.kvkk) errors.kvkk = 'Sizi geri arayabilmemiz için onay vermeniz gerekiyor.';
  return { data, errors };
}

// "1.499,99" ve "1499.99" ikisi de 1499.99 olarak okunur
function parsePrice(raw) {
  const s = clean(raw).replace(/\s|TL/gi, '');
  return s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
}

function validateProduct(body, categoryIds) {
  const priceRaw = parsePrice(body.price);
  const data = {
    code: clean(body.code).toUpperCase(),
    title: clean(body.title),
    brand: clean(body.brand).toUpperCase(),
    tv_model: clean(body.tv_model),
    category_id: parseInt(body.category_id, 10) || 0,
    price: Number(priceRaw),
    price_input: clean(body.price),
    image_url: clean(body.image_url),
    description: clean(body.description),
    stock: clean(body.stock) || 'stokta',
    featured: body.featured === 'on',
  };
  const errors = {};
  if (!/^[A-Z0-9-]{4,20}$/.test(data.code)) errors.code = 'Ürün kodu 4–20 karakter; harf, rakam ve tire (ör. YL-MB-000050).';
  if (data.title.length < 5 || data.title.length > 200) errors.title = 'Başlık 5–200 karakter olmalı.';
  if (data.brand.length < 2 || data.brand.length > 30) errors.brand = 'Marka 2–30 karakter olmalı.';
  if (data.tv_model.length > 60) errors.tv_model = 'TV modeli en fazla 60 karakter.';
  if (!categoryIds.includes(data.category_id)) errors.category_id = 'Bir kategori seçin.';
  if (!priceRaw || !/^\d+(\.\d{1,2})?$/.test(priceRaw) || !Number.isFinite(data.price) || data.price < 0 || data.price > 1000000) errors.price = 'Geçerli bir fiyat girin (ör. 1499,99).';
  else data.price = Math.round(data.price * 100) / 100;
  if (data.image_url && !/^(https?:\/\/|\/)[^\s"'<>]+$/i.test(data.image_url)) errors.image_url = 'Görsel adresi http(s):// veya / ile başlamalı.';
  if (data.description.length > 2000) errors.description = 'Açıklama en fazla 2000 karakter.';
  if (!STOCKS.includes(data.stock)) errors.stock = 'Geçersiz stok durumu.';
  return { data, errors };
}

function validateCategory(body) {
  const data = {
    name: clean(body.name),
    slug: clean(body.slug).toLowerCase(),
    description: clean(body.description),
    sort: parseInt(body.sort, 10) || 0,
  };
  const errors = {};
  if (data.name.length < 2 || data.name.length > 50) errors.name = 'Kategori adı 2–50 karakter olmalı.';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.slug)) errors.slug = 'Adres yalnızca küçük harf, rakam ve tire içermeli (ör. tv-hoparlor).';
  if (data.description.length > 120) errors.description = 'Açıklama en fazla 120 karakter.';
  return { data, errors };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validatePassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (pw.length > 72) return 'Şifre en fazla 72 karakter olabilir.';
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(pw) || !/\d/.test(pw)) return 'Şifre en az bir harf ve bir rakam içermeli.';
  return null;
}

function validateName(name) {
  if (name.length < 3 || name.length > 60) return 'Ad soyad 3–60 karakter olmalı.';
  if (!/^[\p{L} .'-]+$/u.test(name)) return 'Ad soyad yalnızca harf içermeli.';
  return null;
}

function validateRegister(body) {
  const data = {
    full_name: clean(body.full_name),
    email: clean(body.email).toLowerCase(),
    phone: clean(body.phone),
    password: typeof body.password === 'string' ? body.password : '',
    password2: typeof body.password2 === 'string' ? body.password2 : '',
    kvkk: body.kvkk === 'on',
  };
  const errors = {};
  const nameErr = validateName(data.full_name);
  if (nameErr) errors.full_name = nameErr;
  if (!EMAIL_RE.test(data.email) || data.email.length > 120) errors.email = 'Geçerli bir e-posta adresi girin.';
  const phone = normalizePhone(data.phone);
  if (!phone) errors.phone = 'Geçerli bir telefon numarası girin (ör. 0532 123 45 67).';
  else data.phone = phone;
  const pwErr = validatePassword(data.password);
  if (pwErr) errors.password = pwErr;
  else if (data.password !== data.password2) errors.password2 = 'Şifreler eşleşmiyor.';
  if (!data.kvkk) errors.kvkk = 'Üyelik için KVKK Aydınlatma Metni\'ni onaylamanız gerekiyor.';
  return { data, errors };
}

function validateLogin(body) {
  const data = { email: clean(body.email).toLowerCase(), password: typeof body.password === 'string' ? body.password : '' };
  const errors = {};
  if (!EMAIL_RE.test(data.email)) errors.email = 'Geçerli bir e-posta adresi girin.';
  if (!data.password) errors.password = 'Şifrenizi girin.';
  return { data, errors };
}

function validateProfile(body) {
  const data = { full_name: clean(body.full_name), phone: clean(body.phone) };
  const errors = {};
  const nameErr = validateName(data.full_name);
  if (nameErr) errors.full_name = nameErr;
  const phone = normalizePhone(data.phone);
  if (!phone) errors.phone = 'Geçerli bir telefon numarası girin (ör. 0532 123 45 67).';
  else data.phone = phone;
  return { data, errors };
}

function validatePasswordChange(body) {
  const data = {
    current: typeof body.current === 'string' ? body.current : '',
    password: typeof body.password === 'string' ? body.password : '',
    password2: typeof body.password2 === 'string' ? body.password2 : '',
  };
  const errors = {};
  if (!data.current) errors.current = 'Mevcut şifrenizi girin.';
  const pwErr = validatePassword(data.password);
  if (pwErr) errors.password = pwErr;
  else if (data.password !== data.password2) errors.password2 = 'Şifreler eşleşmiyor.';
  else if (data.password === data.current) errors.password = 'Yeni şifre eskisinden farklı olmalı.';
  return { data, errors };
}

module.exports = {
  validatePassword, validateRegister, validateLogin, validateProfile, validatePasswordChange, validatePartRequest, validateProduct, validateCategory, normalizePhone, STOCKS, STATUSES };

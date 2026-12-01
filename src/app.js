const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const config = require('./config');
const helpers = require('./helpers');
const { Categories } = require('./db');
const { loadUser, ROLE_LABELS } = require('./auth');
const MssqlStore = require('./session-store');
const { parseProductForm } = require('./uploads');
const publicRoutes = require('./routes/public');
const accountRoutes = require('./routes/account');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.set('trust proxy', 1); // Nginx / load balancer arkasında doğru IP ve HTTPS algılama
app.disable('x-powered-by');

// Temel güvenlik başlıkları
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: isProd ? '7d' : 0 }));
app.use(express.urlencoded({ extended: false, limit: '50kb' }));

if (!process.env.SESSION_SECRET) {
  console.warn('UYARI: SESSION_SECRET tanımlı değil; her yeniden başlatmada oturumlar düşer.');
}
app.use(session({
  name: 'yildiz.sid',
  store: new MssqlStore({ ttl: 1000 * 60 * 60 * 24 * 7 }),
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  // COOKIE_SECURE=false: HTTPS olmadan (yalnızca IP ile) test ederken
  cookie: {
    httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7,
    secure: isProd && process.env.COOKIE_SECURE !== 'false',
  },
}));

// Şablonlara ortak değişkenler
app.use(async (req, res, next) => {
  Object.assign(res.locals, helpers, { config, path: req.path, query: req.query, ROLE_LABELS });
  // Varsayılan: iletişim bilgisi gizli. Aşağıdaki adımlardan biri hata verse bile
  // hata sayfası numarayı göstermez ve şablonlar çökmez.
  hideContact(req, res);
  // Paylaşım önizlemesi için tam adres. Canlıda SITE_URL tanımlayın (ör. https://yildizelektronik.com)
  res.locals.baseUrl = (config.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  if (!req.path.startsWith('/api')) res.locals.navCategories = await Categories.all();
  next();
});

// Oturumdaki kullanıcıyı yükle (req.user, res.locals.user)
app.use(loadUser);

// Telefon ve WhatsApp yalnızca giriş yapmış kullanıcılara gösterilir.
// Giriş yapmayanlar için numara şablonlara hiç gönderilmez (sayfa kaynağında da görünmez).
function hideContact(req, res) {
  res.locals.canContact = false;
  res.locals.loginLink = (returnTo = req.originalUrl) => `/giris?r=${encodeURIComponent(returnTo)}`;
  res.locals.config = { ...config, phoneDisplay: null, phoneTel: null, whatsapp: null };
  res.locals.waLink = () => res.locals.loginLink();
}
app.use((req, res, next) => {
  if (req.user) {
    res.locals.canContact = true;
    res.locals.config = config;
    res.locals.waLink = helpers.waLink;
  }
  next();
});

// Ürün formu fotoğraf içerdiği için multipart gelir; CSRF kontrolünden önce ayrıştırılmalı
app.post(['/admin/urunler', '/admin/urunler/:id'], parseProductForm);

// CSRF koruması: oturuma bağlı token, tüm POST isteklerinde kontrol edilir
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrf = req.session.csrf;
  if (req.method === 'POST') {
    const sent = req.body && req.body._csrf;
    const ok = typeof sent === 'string' && sent.length === req.session.csrf.length &&
      crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.session.csrf));
    if (!ok) return res.status(403).render('error', { title: 'Oturum süresi doldu', message: 'Sayfayı yenileyip tekrar deneyin.' });
  }
  next();
});

app.use('/api', apiRoutes);
app.use('/admin', adminRoutes);
app.use('/', accountRoutes);
app.use('/', publicRoutes);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Sayfa bulunamadı', message: 'Aradığınız sayfa taşınmış veya kaldırılmış olabilir.' });
});

// Express 5: async route'lardaki hatalar da buraya düşer
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  // Hata, ortak değişkenler hazırlanmadan (ör. veritabanı bağlantısında) oluşmuş olabilir
  if (!('canContact' in res.locals)) {
    Object.assign(res.locals, helpers, { config, path: req.path, query: req.query, ROLE_LABELS, baseUrl: '', flash: null });
    hideContact(req, res);
  }
  if (!res.locals.navCategories) res.locals.navCategories = [];
  if (res.headersSent) return;
  res.status(500).render('error', { title: 'Bir hata oluştu', message: 'Lütfen biraz sonra tekrar deneyin.' }, (renderErr, html) => {
    if (renderErr) { console.error(renderErr); return res.type('text').send('Bir hata oluştu. Lütfen biraz sonra tekrar deneyin.'); }
    res.send(html);
  });
});

module.exports = app;

// Kimlik doğrulama (authentication) ve yetkilendirme (authorization)
const bcrypt = require('bcryptjs');
const { Users } = require('./db');

const BCRYPT_COST = 11;
const ROLES = ['musteri', 'personel', 'yonetici'];
const ROLE_LABELS = { musteri: 'Müşteri', personel: 'Personel', yonetici: 'Yönetici' };

const hashPassword = pw => bcrypt.hash(pw, BCRYPT_COST);
const checkPassword = (pw, hash) => bcrypt.compare(pw, hash);

// Kullanıcı yoksa da aynı sürede cevap ver (e-posta tahmini yapılamasın)
const DUMMY_HASH = bcrypt.hashSync('yildiz-dummy-password', BCRYPT_COST);

async function authenticate(email, password) {
  const user = await Users.byEmailWithHash(email);
  const ok = await checkPassword(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return { error: 'E-posta veya şifre hatalı.' };
  if (!user.is_active) return { error: 'Hesabınız devre dışı. Lütfen bizimle iletişime geçin.' };
  delete user.password_hash;
  return { user };
}

// Oturumda yalnızca kimlik ve rol tutulur; şifre hash'i asla oturuma yazılmaz
function sessionUser(u) {
  return { id: u.id, full_name: u.full_name, email: u.email, phone: u.phone, role: u.role };
}

// Basit deneme sınırı: IP başına 15 dakikada 10 hatalı giriş
const attempts = new Map();
const WINDOW = 15 * 60 * 1000;
const limiter = {
  blocked(key) {
    const a = attempts.get(key);
    return !!a && a.count >= 10 && Date.now() - a.first < WINDOW;
  },
  fail(key) {
    const a = attempts.get(key);
    if (!a || Date.now() - a.first > WINDOW) attempts.set(key, { count: 1, first: Date.now() });
    else a.count++;
  },
  reset(key) { attempts.delete(key); },
};

// ---------- Middleware ----------
// Her istekte oturumdaki kullanıcıyı veritabanından tazele (rol değiştiyse / hesap kapatıldıysa hemen etkili olsun)
async function loadUser(req, res, next) {
  res.locals.user = null;
  if (req.session.userId) {
    const u = await Users.byId(req.session.userId);
    if (u && u.is_active) {
      req.user = sessionUser(u);
      res.locals.user = req.user;
    } else {
      delete req.session.userId;
    }
  }
  next();
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  req.session.returnTo = req.originalUrl;
  res.redirect('/giris');
}

// requireRole('personel', 'yonetici') → bu rollerden biri gerekli
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      req.session.returnTo = req.originalUrl;
      return res.redirect('/giris');
    }
    if (roles.includes(req.user.role)) return next();
    res.status(403).render('error', { title: 'Yetkiniz yok', message: 'Bu sayfayı görüntülemek için yetkiniz bulunmuyor.' });
  };
}

// Hiç aktif yönetici yoksa ADMIN_EMAIL / ADMIN_PASSWORD ile ilk yöneticiyi oluştur
async function ensureAdmin() {
  if (await Users.anyAdmin()) return;
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || password.length < 8) {
    console.warn('UYARI: Yönetici hesabı yok. ADMIN_EMAIL ve en az 8 karakterlik ADMIN_PASSWORD tanımlayıp yeniden başlatın');
    console.warn('       ya da: npm run yonetici-olustur -- eposta@ornek.com Sifre1234');
    return;
  }
  if (await Users.emailExists(email)) {
    const u = await Users.byEmailWithHash(email);
    await Users.setRole(u.id, 'yonetici');
    await Users.setActive(u.id, true);
    console.log(`${email} yönetici yapıldı.`);
    return;
  }
  await Users.create({ full_name: 'Yönetici', email, phone: null, password_hash: await hashPassword(password), role: 'yonetici' });
  console.log(`İlk yönetici oluşturuldu: ${email}`);
}

module.exports = {
  ROLES, ROLE_LABELS, hashPassword, checkPassword, authenticate, sessionUser,
  limiter, loadUser, requireLogin, requireRole, ensureAdmin,
};

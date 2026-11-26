// Üyelik: kayıt, giriş, çıkış, hesabım (profil, şifre, taleplerim)
const express = require('express');
const { Users, Requests } = require('../db');
const { hashPassword, checkPassword, authenticate, limiter, requireLogin } = require('../auth');
const { validateRegister, validateLogin, validateProfile, validatePasswordChange } = require('../validation');

const router = express.Router();

// Giriş sonrası dönülecek adres yalnızca site içi bir yol olabilir (open redirect'e karşı)
const safeReturn = url => (typeof url === 'string' && /^\/(?!\/)[\w\-/?=&%.]*$/.test(url) ? url : null);

// Oturum sabitleme saldırısına karşı girişte oturum kimliğini yenile
function logIn(req, user) {
  return new Promise((resolve, reject) => {
    const returnTo = safeReturn(req.session.returnTo);
    req.session.regenerate(err => {
      if (err) return reject(err);
      req.session.userId = user.id;
      resolve(returnTo);
    });
  });
}

const homeFor = role => (role === 'musteri' ? '/hesabim' : '/admin');

// ?r=/urun/YL-MB-000009 → giriş/kayıt sonrası o sayfaya dön
function rememberReturn(req) {
  const r = safeReturn(req.query.r);
  if (r && !/^\/(giris|uye-ol|cikis)/.test(r)) req.session.returnTo = r;
}

// ---------- Kayıt ----------
router.get('/uye-ol', (req, res) => {
  if (req.user) return res.redirect('/hesabim');
  rememberReturn(req);
  res.render('account/register', { title: 'Üye Ol', values: {}, errors: {} });
});

router.post('/uye-ol', async (req, res) => {
  if (req.user) return res.redirect('/hesabim');
  const { data, errors } = validateRegister(req.body);
  if (!errors.email && await Users.emailExists(data.email)) errors.email = 'Bu e-posta ile kayıtlı bir hesap var. Giriş yapmayı deneyin.';
  if (Object.keys(errors).length) {
    return res.status(422).render('account/register', { title: 'Üye Ol', values: { ...data, password: '', password2: '' }, errors });
  }
  const id = await Users.create({ ...data, password_hash: await hashPassword(data.password), role: 'musteri' });
  await Users.touchLogin(id);
  const returnTo = await logIn(req, { id });
  req.session.flash = { type: 'success', text: 'Hesabınız oluşturuldu, hoş geldiniz.' };
  res.redirect(returnTo || '/hesabim');
});

// ---------- Giriş / çıkış ----------
router.get('/giris', (req, res) => {
  if (req.user) return res.redirect(homeFor(req.user.role));
  rememberReturn(req);
  res.render('account/login', { title: 'Giriş Yap', values: {}, errors: {}, error: null });
});

router.post('/giris', async (req, res) => {
  const { data, errors } = validateLogin(req.body);
  const render = (status, error) => res.status(status).render('account/login', { title: 'Giriş Yap', values: { email: data.email }, errors, error });

  if (limiter.blocked(req.ip)) return render(429, 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
  if (Object.keys(errors).length) return render(422, null);

  const result = await authenticate(data.email, data.password);
  if (result.error) {
    limiter.fail(req.ip);
    return render(401, result.error);
  }
  limiter.reset(req.ip);
  await Users.touchLogin(result.user.id);
  const returnTo = await logIn(req, result.user);
  res.redirect(returnTo || homeFor(result.user.role));
});

router.post('/cikis', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('yildiz.sid');
    res.redirect('/');
  });
});

// ---------- Hesabım ----------
router.get('/hesabim', requireLogin, async (req, res) => {
  res.render('account/profile', {
    title: 'Hesabım',
    requests: await Requests.byUser(req.user.id),
    profile: req.user, profileErrors: {}, pwErrors: {},
  });
});

router.post('/hesabim', requireLogin, async (req, res) => {
  const { data, errors } = validateProfile(req.body);
  if (Object.keys(errors).length) {
    return res.status(422).render('account/profile', {
      title: 'Hesabım', requests: await Requests.byUser(req.user.id),
      profile: { ...req.user, ...data }, profileErrors: errors, pwErrors: {},
    });
  }
  await Users.updateProfile(req.user.id, data);
  req.session.flash = { type: 'success', text: 'Bilgileriniz güncellendi.' };
  res.redirect('/hesabim');
});

router.post('/hesabim/sifre', requireLogin, async (req, res) => {
  const { data, errors } = validatePasswordChange(req.body);
  if (!errors.current) {
    const hash = await Users.hashById(req.user.id);
    if (!(await checkPassword(data.current, hash))) errors.current = 'Mevcut şifre hatalı.';
  }
  if (Object.keys(errors).length) {
    return res.status(422).render('account/profile', {
      title: 'Hesabım', requests: await Requests.byUser(req.user.id),
      profile: req.user, profileErrors: {}, pwErrors: errors, openPw: true,
    });
  }
  await Users.setPassword(req.user.id, await hashPassword(data.password));
  req.session.flash = { type: 'success', text: 'Şifreniz değiştirildi.' };
  res.redirect('/hesabim');
});

module.exports = router;

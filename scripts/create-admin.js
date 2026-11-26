// Kullanım: npm run yonetici-olustur -- eposta@ornek.com Sifre1234 "Ad Soyad"
// Kullanıcı varsa yönetici yapar ve şifresini günceller, yoksa yeni yönetici oluşturur.
const { init, getPool, Users } = require('../src/db');
const { hashPassword } = require('../src/auth');
const { validatePassword } = require('../src/validation');

(async () => {
  const [emailArg, password, name = 'Yönetici'] = process.argv.slice(2);
  const email = (emailArg || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    console.error('Kullanım: npm run yonetici-olustur -- eposta@ornek.com Sifre1234 "Ad Soyad"');
    process.exit(1);
  }
  const pwErr = validatePassword(password);
  if (pwErr) { console.error(pwErr); process.exit(1); }

  await init();
  const hash = await hashPassword(password);
  const existing = await Users.byEmailWithHash(email);
  if (existing) {
    await Users.setPassword(existing.id, hash);
    await Users.setRole(existing.id, 'yonetici');
    await Users.setActive(existing.id, true);
    console.log(`${email} yönetici yapıldı, şifresi güncellendi.`);
  } else {
    await Users.create({ full_name: name, email, phone: null, password_hash: hash, role: 'yonetici' });
    console.log(`Yönetici oluşturuldu: ${email}`);
  }
  await (await getPool()).close();
})().catch(err => { console.error(err.message); process.exit(1); });

const { init } = require('./src/db');
const { ensureAdmin } = require('./src/auth');
const app = require('./src/app');

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await init();          // tabloları oluştur, boşsa örnek ürünleri yükle
    await ensureAdmin();   // hiç yönetici yoksa ortam değişkenlerinden ilk yöneticiyi oluştur
  } catch (err) {
    console.error('Veritabanına bağlanılamadı:', err.message);
    console.error('DB_SERVER, DB_USER, DB_PASSWORD ve DB_NAME ayarlarını kontrol edin (bkz. .env.example).');
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`Yıldız Elektronik çalışıyor: http://localhost:${PORT}`));
})();

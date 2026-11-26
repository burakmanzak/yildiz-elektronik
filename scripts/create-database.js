// Kullanım: npm run veritabani-olustur
//
// 1) Sunucuya YÖNETİCİ hesabıyla (DB_ADMIN_USER / DB_ADMIN_PASSWORD, ör. RDS'in "admin" kullanıcısı) bağlanır.
// 2) YildizElektronik veritabanını oluşturur (db/create-database.sql).
// 3) Uygulamanın kullanacağı kısıtlı kullanıcıyı (DB_USER / DB_PASSWORD) açar ya da şifresini günceller.
//    Bu kullanıcı sadece YildizElektronik veritabanında okuma/yazma ve tablo oluşturma yetkisine sahip olur;
//    sunucudaki diğer veritabanlarına ve sunucu ayarlarına erişemez.
//
// Kurulumdan sonra DB_ADMIN_USER / DB_ADMIN_PASSWORD satırlarını .env dosyasından silebilirsiniz.
// DB_ADMIN_* tanımlı değilse DB_USER ile bağlanır ve sadece veritabanını oluşturur (yerel kullanım).
const fs = require('fs');
const path = require('path');
const sql = require('mssql');

const DB_NAME = process.env.DB_NAME || 'YildizElektronik';
const APP_USER = process.env.DB_USER;
const APP_PASSWORD = process.env.DB_PASSWORD;
const ADMIN_USER = process.env.DB_ADMIN_USER;
const ADMIN_PASSWORD = process.env.DB_ADMIN_PASSWORD;

function fail(msg) { console.error('Hata:', msg); process.exit(1); }

(async () => {
  if (!/^[A-Za-z][A-Za-z0-9_]{2,50}$/.test(DB_NAME)) fail('DB_NAME yalnızca harf, rakam ve _ içermeli.');
  const useAdmin = !!(ADMIN_USER && ADMIN_PASSWORD);
  if (useAdmin) {
    if (!APP_USER || !APP_PASSWORD) fail('.env içinde DB_USER ve DB_PASSWORD (uygulama kullanıcısı) tanımlı olmalı.');
    if (APP_USER.toLowerCase() === ADMIN_USER.toLowerCase()) fail('DB_USER, yönetici hesabından farklı olmalı (ör. yildiz_app).');
    if (!/^[A-Za-z][A-Za-z0-9_]{2,50}$/.test(APP_USER)) fail('DB_USER yalnızca harf, rakam ve _ içermeli (ör. yildiz_app).');
    if (APP_PASSWORD.length < 12 || !/[a-z]/.test(APP_PASSWORD) || !/[A-Z]/.test(APP_PASSWORD) || !/\d/.test(APP_PASSWORD)) {
      fail('DB_PASSWORD en az 12 karakter olmalı ve büyük harf, küçük harf, rakam içermeli.');
    }
  }

  const cfg = {
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 1433,
    user: useAdmin ? ADMIN_USER : APP_USER,
    password: useAdmin ? ADMIN_PASSWORD : APP_PASSWORD,
    database: 'master',
    options: { encrypt: process.env.DB_ENCRYPT !== 'false', trustServerCertificate: process.env.DB_TRUST_CERT !== 'false' },
  };
  const pool = await new sql.ConnectionPool(cfg).connect();

  // 1) Veritabanı
  const script = fs.readFileSync(path.join(__dirname, '..', 'db', 'create-database.sql'), 'utf8')
    .replace(/YildizElektronik/g, DB_NAME);
  for (const batch of script.split(/^\s*GO\s*$/im).map(s => s.trim()).filter(Boolean)) {
    await pool.request().batch(batch);
  }
  console.log(`✓ ${DB_NAME} veritabanı hazır.`);

  // 2) Uygulama kullanıcısı (yalnızca yönetici hesabıyla bağlanıldıysa)
  if (useAdmin) {
    // CREATE LOGIN parametre kabul etmediği için ad ve şifre QUOTENAME ile güvenli biçimde kaçırılır
    await pool.request()
      .input('login', sql.NVarChar(128), APP_USER)
      .input('pwd', sql.NVarChar(128), APP_PASSWORD)
      .query(`
        DECLARE @s NVARCHAR(MAX);
        IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @login)
          SET @s = N'CREATE LOGIN ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@pwd, '''') + N', CHECK_POLICY = ON, DEFAULT_DATABASE = ' + QUOTENAME('${DB_NAME}');
        ELSE
          SET @s = N'ALTER LOGIN ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@pwd, '''');
        EXEC sp_executesql @s;`);

    await pool.request()
      .input('login', sql.NVarChar(128), APP_USER)
      .query(`
        DECLARE @s NVARCHAR(MAX) = N'USE ' + QUOTENAME('${DB_NAME}') + N';
          DECLARE @q NVARCHAR(258) = QUOTENAME(@u), @c NVARCHAR(MAX);
          IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = @u)
          BEGIN SET @c = N''CREATE USER '' + @q + N'' FOR LOGIN '' + @q; EXEC (@c); END
          SET @c = N''ALTER ROLE db_datareader ADD MEMBER '' + @q; EXEC (@c);
          SET @c = N''ALTER ROLE db_datawriter ADD MEMBER '' + @q; EXEC (@c);
          SET @c = N''ALTER ROLE db_ddladmin ADD MEMBER '' + @q; EXEC (@c);
          SET @c = N''GRANT REFERENCES ON SCHEMA::dbo TO '' + @q; EXEC (@c);';
        EXEC sp_executesql @s, N'@u SYSNAME', @u = @login;`);

    // Tabloları yönetici hesabıyla oluştur (uygulama açılışta yalnızca kontrol eder)
    const dbPool = await new sql.ConnectionPool({ ...cfg, database: DB_NAME }).connect();
    const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
    for (const batch of schema.split(/^\s*GO\s*$/im).map(s => s.trim()).filter(Boolean)) {
      await dbPool.request().batch(batch);
    }
    await dbPool.close();
    console.log('✓ Tablolar oluşturuldu.');
    console.log(`✓ Uygulama kullanıcısı "${APP_USER}" hazır (okuma, yazma, tablo oluşturma — yalnızca ${DB_NAME}).`);
    console.log('  Artık .env içindeki DB_ADMIN_USER ve DB_ADMIN_PASSWORD satırlarını silebilirsiniz.');
  }

  console.log('Sonraki adım: npm start');
  await pool.close();
})().catch(err => fail(err.message));

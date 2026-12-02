/* =============================================================
   YEREL GELİŞTİRME İÇİN: uygulamanın kullanacağı SQL girişi.
   (RDS'te gerek yok; orada RDS'i kurarken verdiğiniz "admin"
   kullanıcısını kullanırsınız.)
   Önce create-database.sql çalıştırılmış olmalı.
   SSMS'te master'a bağlıyken çalıştırın. Önce şifreyi kendi
   belirleyeceğiniz şifreyle değiştirin; aynı şifreyi .env içindeki
   DB_PASSWORD satırına yazın.
   ============================================================= */
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'yildiz_app')
    CREATE LOGIN yildiz_app WITH PASSWORD = N'Buraya-Guclu-Bir-Sifre1', CHECK_POLICY = ON;
GO
USE YildizElektronik;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'yildiz_app')
    CREATE USER yildiz_app FOR LOGIN yildiz_app;
GO
-- Uygulama ilk açılışta tabloları kendisi oluşturduğu için db_owner veriyoruz
ALTER ROLE db_owner ADD MEMBER yildiz_app;
GO

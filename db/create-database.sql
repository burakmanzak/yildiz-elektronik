/* =============================================================
   Yıldız Elektronik — Veritabanı oluşturma (bir kez çalıştırılır)
   SSMS'te master veritabanına bağlıyken çalıştırın.
   Hem yerel SQL Server Express'te hem Amazon RDS'te çalışır.

   Harmanlama (collation) Latin1_General_100_CI_AI:
   - CI: büyük/küçük harf duyarsız  → "samsung" = "SAMSUNG"
   - AI: aksan duyarsız             → "kart" araması "kartı" ile de eşleşir
   Türkçe karakterler NVARCHAR kolonlarda sorunsuz saklanır.
   ============================================================= */
IF DB_ID(N'YildizElektronik') IS NULL
BEGIN
    CREATE DATABASE YildizElektronik COLLATE Latin1_General_100_CI_AI;
END
GO

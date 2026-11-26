/* =============================================================
   Yıldız Elektronik — Tablolar
   Uygulama her açılışta bu dosyayı çalıştırır; tablolar zaten
   varsa dokunmaz (idempotent). İsterseniz SSMS'te elle de
   çalıştırabilirsiniz (YildizElektronik veritabanı seçiliyken).
   ============================================================= */

/* ---------- Kategoriler ---------- */
IF OBJECT_ID(N'dbo.categories', N'U') IS NULL
CREATE TABLE dbo.categories (
    id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_categories PRIMARY KEY,
    slug        NVARCHAR(60)  NOT NULL CONSTRAINT UQ_categories_slug UNIQUE,
    name        NVARCHAR(50)  NOT NULL,
    description NVARCHAR(120) NULL,
    sort        INT           NOT NULL CONSTRAINT DF_categories_sort DEFAULT (0)
);
GO

/* ---------- Ürünler ---------- */
IF OBJECT_ID(N'dbo.products', N'U') IS NULL
CREATE TABLE dbo.products (
    id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_products PRIMARY KEY,
    code        NVARCHAR(20)   NOT NULL CONSTRAINT UQ_products_code UNIQUE,
    title       NVARCHAR(200)  NOT NULL,
    brand       NVARCHAR(30)   NOT NULL,
    tv_model    NVARCHAR(60)   NULL,
    category_id INT            NOT NULL CONSTRAINT FK_products_categories REFERENCES dbo.categories(id),
    price       DECIMAL(10,2)  NOT NULL CONSTRAINT CK_products_price CHECK (price >= 0),
    image_url   NVARCHAR(500)  NULL,
    description NVARCHAR(2000) NULL,
    stock       NVARCHAR(10)   NOT NULL CONSTRAINT DF_products_stock DEFAULT (N'stokta')
                CONSTRAINT CK_products_stock CHECK (stock IN (N'stokta', N'az', N'sorunuz', N'tukendi')),
    featured    BIT            NOT NULL CONSTRAINT DF_products_featured DEFAULT (0),
    created_at  DATETIME2(0)   NOT NULL CONSTRAINT DF_products_created DEFAULT (SYSUTCDATETIME()),
    updated_at  DATETIME2(0)   NOT NULL CONSTRAINT DF_products_updated DEFAULT (SYSUTCDATETIME())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_products_category' AND object_id = OBJECT_ID(N'dbo.products'))
    CREATE INDEX IX_products_category ON dbo.products(category_id);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_products_brand' AND object_id = OBJECT_ID(N'dbo.products'))
    CREATE INDEX IX_products_brand ON dbo.products(brand);
GO

/* ---------- Kullanıcılar ----------
   role: musteri  → site üyesi, kendi taleplerini görür
         personel → yönetim panelinde talepleri yönetir
         yonetici → her şey (ürün, kategori, kullanıcı)
   Şifre düz metin olarak DEĞİL, bcrypt hash'i olarak saklanır. */
IF OBJECT_ID(N'dbo.users', N'U') IS NULL
CREATE TABLE dbo.users (
    id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_users PRIMARY KEY,
    full_name     NVARCHAR(60)  NOT NULL,
    email         NVARCHAR(120) NOT NULL CONSTRAINT UQ_users_email UNIQUE,
    phone         NVARCHAR(11)  NULL,
    password_hash NVARCHAR(100) NOT NULL,
    role          NVARCHAR(10)  NOT NULL CONSTRAINT DF_users_role DEFAULT (N'musteri')
                  CONSTRAINT CK_users_role CHECK (role IN (N'musteri', N'personel', N'yonetici')),
    is_active     BIT           NOT NULL CONSTRAINT DF_users_active DEFAULT (1),
    created_at    DATETIME2(0)  NOT NULL CONSTRAINT DF_users_created DEFAULT (SYSUTCDATETIME()),
    last_login_at DATETIME2(0)  NULL
);
GO

/* ---------- Parça talepleri (iletişim formu) ---------- */
IF OBJECT_ID(N'dbo.part_requests', N'U') IS NULL
CREATE TABLE dbo.part_requests (
    id           INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_part_requests PRIMARY KEY,
    user_id      INT           NULL CONSTRAINT FK_part_requests_users REFERENCES dbo.users(id) ON DELETE SET NULL,
    name         NVARCHAR(60)  NOT NULL,
    phone        NVARCHAR(11)  NOT NULL,
    tv_model     NVARCHAR(60)  NOT NULL,
    part         NVARCHAR(80)  NOT NULL,
    message      NVARCHAR(500) NULL,
    product_code NVARCHAR(20)  NULL,
    status       NVARCHAR(12)  NOT NULL CONSTRAINT DF_part_requests_status DEFAULT (N'yeni')
                 CONSTRAINT CK_part_requests_status CHECK (status IN (N'yeni', N'arandi', N'tamamlandi', N'iptal')),
    created_at   DATETIME2(0)  NOT NULL CONSTRAINT DF_part_requests_created DEFAULT (SYSUTCDATETIME())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_part_requests_user' AND object_id = OBJECT_ID(N'dbo.part_requests'))
    CREATE INDEX IX_part_requests_user ON dbo.part_requests(user_id);
GO

/* ---------- Oturumlar (giriş yapan kullanıcılar sunucu yeniden başlasa da düşmesin) ---------- */
IF OBJECT_ID(N'dbo.sessions', N'U') IS NULL
CREATE TABLE dbo.sessions (
    sid     NVARCHAR(255) NOT NULL CONSTRAINT PK_sessions PRIMARY KEY,
    data    NVARCHAR(MAX) NOT NULL,
    expires DATETIME2(0)  NOT NULL
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_sessions_expires' AND object_id = OBJECT_ID(N'dbo.sessions'))
    CREATE INDEX IX_sessions_expires ON dbo.sessions(expires);
GO

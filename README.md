# Yıldız Elektronik — TV Yedek Parça Sitesi

BİLP2135 Web ve İnternet Programcılığı II — Gerçek Müşteri Web Projesi
Müşteri: **Yıldız Elektronik** · Brief: [`docs/BRIEF.md`](docs/BRIEF.md) · Brief kanıtı: [`docs/brief-kaniti.pdf`](docs/brief-kaniti.pdf)

| | |
|---|---|
| **Canlı site** | https://yildizelektronik.tr |
| **GitHub** | https://github.com/burakmanzak/yildiz-elektronik |
| **Hazırlayan** | Burak Manzak — 25BILP0077 |

Satışa yönelik ürün kataloğu. Sepet yok; siparişler **telefon ve WhatsApp** (+90 534 041 57 09) üzerinden alınır.
Üyelik isteğe bağlıdır: üye müşteriler parça taleplerinin durumunu hesaplarından takip eder.

## Teknolojiler

| Katman | Seçim |
|---|---|
| Backend | Node.js 22 + Express 5 |
| Şablon | EJS (sunucu tarafı render) |
| Veritabanı | **Microsoft SQL Server** (yerelde SQL Server Express, canlıda Amazon RDS for SQL Server Express) — `mssql` sürücüsü |
| Kimlik doğrulama | bcrypt ile hash'lenmiş şifreler, oturumlar SQL Server'da (`dbo.sessions`) |
| Sunucu | Amazon EC2 (Node.js uygulaması) |
| Stil | Saf CSS, marka paleti (#F7FBFC, #D6E6F2, #B9D7EA, #769FCD), responsive |

## Özellikler

**Ziyaretçi**
- Model / kart kodu / marka ile arama, kategori ve marka filtresi, fiyat sıralaması, sayfalama
- Ürün detayında **WhatsApp ile sipariş** (mesaj ürün kodu + fiyatla hazır gelir) ve **telefonla sipariş**
- Parça talep formu (istemci + sunucu doğrulaması, KVKK onayı, bot tuzağı)

**Üyelere açık iletişim**
- Telefon ve WhatsApp numarası yalnızca giriş yapmış kullanıcılara gösterilir; giriş yapmayanlar için numara sayfa kaynağında da yer almaz. Sipariş butonları ziyaretçiyi giriş sayfasına, girişten sonra da aynı ürüne geri götürür.

**Paylaşım önizlemesi (Open Graph)**
- Ürün linki WhatsApp, Telegram, Facebook vb. yerlerde paylaşıldığında ürün fotoğrafı, adı, fiyatı ve kodu görünür (`public/img/urunler/og/` içindeki küçük JPEG'ler). Çalışması için site herkese açık bir adreste olmalı ve `.env`'de `SITE_URL` tanımlı olmalı.

**KVKK**
- `/kvkk` aydınlatma metni; üyelik ve parça talep formlarındaki onay kutusundan ve sayfa altından bağlantı verilir.

**Üyelik (Authentication)**
- Üye ol, giriş yap, çıkış yap
- **Hesabım:** parça taleplerim ve durumları, profil güncelleme, şifre değiştirme
- Üye talep bırakırsa form bilgileri otomatik dolar, talep hesabına bağlanır
- Sipariş hattı ve WhatsApp numarası üye girişinden sonra görünür

**Roller (Authorization)**

| Rol | Yetki |
|---|---|
| `musteri` | Kendi hesabı ve talepleri |
| `personel` | Yönetim paneli: parça taleplerini görür, durumlarını günceller |
| `yonetici` | Hepsi: ürün / kategori CRUD, talep silme, **kullanıcı yönetimi** (rol değiştirme, hesap pasifleştirme) |

Rol veya hesap durumu değişince bir sonraki istekte hemen etkili olur (her istekte kullanıcı veritabanından okunur).

**Güvenlik**
- Şifreler bcrypt (cost 11) ile hash'lenir; düz metin şifre hiçbir yerde saklanmaz
- Girişte oturum kimliği yenilenir (session fixation), 15 dakikada 10 hatalı denemede geçici engel
- Tüm POST formlarında CSRF token; tüm SQL sorguları parametreli (SQL injection'a karşı)
- EJS otomatik HTML kaçışı (XSS'e karşı); httpOnly / sameSite çerez
- Veritabanı ve oturum bilgileri kodda değil, `.env` dosyasında

## Veritabanı şeması

```
categories     (id PK, slug UQ, name, description, sort)
products       (id PK, code UQ, title, brand, tv_model, category_id FK→categories,
                price DECIMAL(10,2), image_url, description, stock, featured BIT, created_at, updated_at)
users          (id PK, full_name, email UQ, phone, password_hash, role, is_active, created_at, last_login_at)
part_requests  (id PK, user_id FK→users NULL, name, phone, tv_model, part, message, product_code, status, created_at)
sessions       (sid PK, data, expires)
```

- `db/create-database.sql` — veritabanını oluşturur (bir kez)
- `db/schema.sql` — tablolar; uygulama her açılışta çalıştırır, mevcut tablolara dokunmaz
- İlk açılışta tablolar boşsa firmanın 89 ürünü ve 8 kategorisi (`src/seed-data.js`) otomatik yüklenir

## 1) Yerelde çalıştırma (Windows + SQL Server Express)

1. **SQL Server** (Express ya da Developer sürümü) ve **SSMS** kurulu olsun.
2. **SQL Server Configuration Manager** → SQL Server Network Configuration (64 bit) → *Protocols for &lt;sunucu adı&gt;* → **TCP/IP: Enabled** → TCP/IP özellikleri → *IP Addresses* → en altta **IPAll → TCP Port: 1433** (TCP Dynamic Ports boş) → SQL Server servisini yeniden başlatın.
   Varsayılan kurulumda (Developer) sunucu adı `localhost`, Express kurulumunda `localhost\SQLEXPRESS` olur; Express için `.env`'e `DB_INSTANCE=SQLEXPRESS` ekleyin.
3. SSMS'te sunucuya sağ tık → Properties → Security → **SQL Server and Windows Authentication mode** → servisi yeniden başlatın.
4. SSMS'te sırasıyla çalıştırın: `db/create-database.sql`, ardından şifresini değiştirdiğiniz `db/local-login.sql`.
5. Proje klasöründe:
   ```bash
   copy .env.example .env     # yerel bölümdeki DB_ ayarlarını açın, RDS ve DB_ADMIN_ satırlarını silin,
                              # SITE_URL=http://localhost:3000 ve NODE_ENV=development yapın
   npm install
   npm start                  # http://localhost:3000
   ```
6. `.env`'deki `ADMIN_EMAIL` / `ADMIN_PASSWORD` ile `/giris` sayfasından yönetici olarak girin.
   Sonradan yönetici eklemek için: `npm run yonetici-olustur -- eposta@ornek.com Sifre1234 "Ad Soyad"`

## 2) Canlıya alma: Amazon RDS + EC2 (bu projede kullanılan kurulum)

Canlı ortam: AWS **eu-north-1 (Stockholm)** · RDS for SQL Server Express (`db.t3.micro`) · EC2 Ubuntu 24.04 (`t3.micro`) · Nginx · Let's Encrypt (HTTPS) · alan adı `yildizelektronik.tr`.

### RDS (veritabanı)
1. **RDS → Create database** → *Standard create* → Engine: **Microsoft SQL Server**, Edition: **Express**.
2. Instance: **db.t3.micro**, depolama 20 GB. Master username: `admin` (şifreyi not alın).
3. Connectivity: **Public access: No** (veritabanına internetten erişilemez).
4. Oluştuktan sonra *Actions → Set up EC2 connection* ile EC2 sunucusunu bağlayın; AWS gerekli güvenlik gruplarını (yalnızca EC2 → RDS, port 1433) kendisi oluşturur.

### EC2 (uygulama sunucusu)
1. **Launch instance** → Ubuntu 24.04, **t3.micro**, 15 GB disk, yeni key pair. Security group: SSH (22), HTTP (80), HTTPS (443).
2. Sabit adres için bir **Elastic IP** oluşturup sunucuya bağlayın.
3. Sunucuya bağlanıp (EC2 Instance Connect):
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs git
   # 1 GB RAM için takas alanı
   sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   git clone https://github.com/burakmanzak/yildiz-elektronik.git && cd yildiz-elektronik
   npm ci --omit=dev
   cp .env.example .env && nano .env   # RDS endpoint, DB_ADMIN_* (RDS ana kullanıcı), DB_PASSWORD, SESSION_SECRET, SITE_URL
   chmod 600 .env
   ```
4. Veritabanını, tabloları ve kısıtlı uygulama kullanıcısını oluşturun (bir kez):
   ```bash
   npm run veritabani-olustur
   sed -i '/^DB_ADMIN_/d' .env          # RDS ana kullanıcı bilgisi artık gerekmez
   ```
   Uygulama RDS'e yalnızca **bu veritabanında** okuma/yazma/tablo oluşturma yetkisi olan `yildiz_app` kullanıcısıyla bağlanır.
5. Uygulamayı sürekli çalışır hale getirin:
   ```bash
   sudo npm i -g pm2
   pm2 start npm --name yildiz -- start && pm2 save
   sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
   ```
6. Nginx ters vekil sunucu (`/etc/nginx/sites-available/yildiz`):
   ```nginx
   server {
       listen 80 default_server;
       server_name yildizelektronik.tr www.yildizelektronik.tr;
       client_max_body_size 6m;
       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   ```bash
   sudo ln -s /etc/nginx/sites-available/yildiz /etc/nginx/sites-enabled/ && sudo rm /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx
   ```
7. Alan adının DNS panelinde **A** kaydını Elastic IP'ye yönlendirin, ardından HTTPS:
   ```bash
   sudo apt-get install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d yildizelektronik.tr -d www.yildizelektronik.tr --redirect
   sed -i 's|^SITE_URL=.*|SITE_URL=https://yildizelektronik.tr|; /^COOKIE_SECURE=/d' .env && pm2 restart yildiz
   ```
   Sertifika certbot tarafından otomatik yenilenir.

### Küçük veritabanı sunucusu için performans notu
`db.t3.micro` (1 GB RAM) üzerinde SQL Server, sıralama/gruplama içeren sorgularda bellek beklemesine (`RESOURCE_SEMAPHORE`) düşebiliyor. Bu nedenle kategori ve ürün kataloğu uygulama belleğinde önbelleğe alınır (`src/db.js` → *Katalog önbelleği*): veritabanından dakikada en fazla bir kez basit bir `SELECT` ile okunur; arama, filtre, sıralama ve sayfalama Node.js tarafında yapılır. Yönetim panelinden ürün/kategori değiştiğinde önbellek hemen yenilenir.

### Kodu güncelleme
```bash
cd ~/yildiz-elektronik && git pull && npm ci --omit=dev && pm2 restart yildiz
```

> **Maliyet notu:** AWS Free Plan kredisiyle çalışır. RDS T3 sınıfı "unlimited" modda olduğundan uzun süre yüksek CPU ek kredi tüketebilir; Billing → Bills'ten takip edin. Proje bitince RDS, EC2 ve Elastic IP silinmelidir.

## Klasör yapısı

```
server.js                  Veritabanını hazırlar, uygulamayı başlatır
src/app.js                 Express ayarları, oturum, CSRF, hata sayfaları
src/db.js                  SQL Server bağlantısı ve tüm sorgular
src/auth.js                Şifre hash, giriş, rol kontrolü (middleware)
src/session-store.js       Oturumları SQL Server'da tutan depo
src/validation.js          Form doğrulama kuralları
src/uploads.js             Fotoğraf yükleme (multer, tip/boyut kontrolü)
src/routes/public.js       Ana sayfa, ürünler, ürün detay, iletişim
src/routes/account.js      Üye ol, giriş, çıkış, hesabım
src/routes/admin.js        Yönetim paneli (rol bazlı)
src/routes/api.js          JSON API (/api/urunler, /api/kategoriler)
db/                        SQL betikleri
docs/                      Müşteri brief'i (BRIEF.md) ve brief kanıtı (brief-kaniti.pdf)
scripts/                   Yardımcı komutlar (veritabanı oluşturma, yönetici ekleme)
views/                     EJS şablonları
public/                    CSS, JS, logo
```

## Ürün fotoğrafları

- **Katalog fotoğrafları:** `public/img/urunler/<ÜRÜN-KODU>.webp` (web için küçültülmüş, toplam ~20 MB). Projeyle birlikte GitHub'a ve sunucuya gider.
- **Yeni ürünler:** Yönetim panelinde ürün formundan fotoğraf yüklenir (JPG/PNG/WEBP, en fazla 5 MB). Dosya tipi ilk baytlarından kontrol edilir, rastgele adla `public/uploads/` klasörüne kaydedilir. Fotoğraf değiştirilince ya da ürün silinince eski dosya silinir.
- `public/uploads/` `.gitignore`'dadır: sunucuya yeni kod yüklendiğinde panelden eklenen fotoğraflar silinmez. EC2'de bu klasörü ara ara yedekleyin.

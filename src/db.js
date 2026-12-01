// Veritabanı katmanı — Microsoft SQL Server (yerelde SQL Server Express, canlıda Amazon RDS).
// Tüm sorgular parametrelidir (@ad); kullanıcı verisi asla SQL metnine eklenmez.
const fs = require('fs');
const path = require('path');
const sql = require('mssql');
const { categories: seedCategories, buildProducts } = require('./seed-data');

const bool = (v, def) => (v === undefined ? def : /^(1|true|yes)$/i.test(v));

const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_NAME || 'YildizElektronik',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
  options: {
    encrypt: bool(process.env.DB_ENCRYPT, true),
    // Yerel SQL Server ve RDS kendinden imzalı / Amazon CA sertifikası kullanır
    trustServerCertificate: bool(process.env.DB_TRUST_CERT, true),
    // Adlandırılmış örnek (ör. SQLEXPRESS) — DB_PORT verilmediyse kullanılır
    instanceName: process.env.DB_INSTANCE || undefined,
  },
};
if (config.options.instanceName && !process.env.DB_PORT) delete config.port;

let poolPromise = null;
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config).connect().catch(err => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

// Parametreli sorgu. params: { ad: değer } veya { ad: [sql.Tip, değer] }
async function query(text, params = {}, tx = null) {
  const req = tx ? new sql.Request(tx) : (await getPool()).request();
  for (const [name, val] of Object.entries(params)) {
    if (Array.isArray(val)) req.input(name, val[0], val[1]);
    else req.input(name, val === undefined ? null : val);
  }
  return req.query(text);
}
const rows = async (text, params) => (await query(text, params)).recordset;
const one = async (text, params) => (await query(text, params)).recordset[0] || null;

// Tip kısayolları
const T = {
  str: (v, n = 4000) => [sql.NVarChar(n), v === '' || v === undefined ? null : v],
  int: v => { const n = typeof v === 'number' ? v : parseInt(v, 10); return [sql.Int, Number.isInteger(n) ? n : null]; },
  bit: v => [sql.Bit, v ? 1 : 0],
  money: v => [sql.Decimal(10, 2), v],
};

// LIKE içinde özel anlamı olan karakterleri kaçır
const likeEscape = s => s.replace(/[[\]%_]/g, ch => `[${ch}]`);

// ---------- Kurulum: şema + örnek veri ----------
async function init() {
  const pool = await getPool();
  const script = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  // SSMS'teki gibi "GO" satırlarına göre parçala
  for (const batch of script.split(/^\s*GO\s*$/im).map(s => s.trim()).filter(Boolean)) {
    await pool.request().batch(batch);
  }

  const { n } = await one('SELECT COUNT(*) AS n FROM dbo.categories');
  if (n === 0) {
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const ids = {};
      for (const c of seedCategories) {
        const r = await query(`INSERT INTO dbo.categories (slug, name, description, sort)
          OUTPUT INSERTED.id VALUES (@slug, @name, @description, @sort)`,
        { slug: T.str(c.slug, 60), name: T.str(c.name, 50), description: T.str(c.description, 120), sort: T.int(c.sort) }, tx);
        ids[c.slug] = r.recordset[0].id;
      }
      for (const p of buildProducts()) {
        await query(`INSERT INTO dbo.products (code, title, brand, tv_model, category_id, price, image_url, stock, featured)
          VALUES (@code, @title, @brand, @tv_model, @category_id, @price, @image_url, @stock, @featured)`, {
          code: T.str(p.code, 20), title: T.str(p.title, 200), brand: T.str(p.brand, 30), tv_model: T.str(p.tv_model, 60),
          category_id: T.int(ids[p.category]), price: T.money(p.price), image_url: T.str(p.image_url, 500),
          stock: T.str(p.stock, 10), featured: T.bit(p.featured),
        }, tx);
      }
      await tx.commit();
      console.log('Veritabanı örnek verilerle dolduruldu.');
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }
}

// ---------- Katalog önbelleği ----------
// Kategoriler ve ürünler az değişir; her sayfada veritabanına gitmek yerine bellekte tutulur.
// Ayrıca küçük sunucularda (ör. RDS db.t3.micro, 1 GB RAM) SQL Server'ın sıralama/gruplama için
// bellek beklemesini (RESOURCE_SEMAPHORE) önlemek amacıyla katalog sorguları ORDER BY / JOIN /
// GROUP BY içermez; sıralama, filtreleme ve sayfalama Node tarafında yapılır.
const CATALOG_TTL = 60 * 1000;
let catalog = null;      // { categories, products, loadedAt }
let catalogLoading = null;

const fixProduct = p => (p ? { ...p, price: Number(p.price), featured: !!p.featured } : p);
const trCompare = (a, b) => String(a).localeCompare(String(b), 'tr');
// Büyük/küçük harf ve aksan duyarsız arama (veritabanındaki CI_AI karşılaştırmasıyla aynı mantık)
const fold = s => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');

async function loadCatalog() {
  const [cats, prods] = await Promise.all([
    rows('SELECT id, slug, name, description, sort FROM dbo.categories'),
    rows(`SELECT id, code, title, brand, tv_model, category_id, price, image_url, description, stock, featured, created_at, updated_at
      FROM dbo.products`),
  ]);
  const byId = new Map(cats.map(c => [c.id, { ...c, product_count: 0 }]));
  const products = prods.map(p => {
    const c = byId.get(p.category_id);
    if (c) c.product_count++;
    const item = fixProduct({ ...p, category: c ? c.slug : null, category_name: c ? c.name : null });
    item._search = fold([p.title, p.code, p.tv_model, p.brand].join(' '));
    return item;
  });
  const categories = [...byId.values()].sort((a, b) => a.sort - b.sort || trCompare(a.name, b.name));
  return { categories, products, loadedAt: Date.now() };
}

async function getCatalog() {
  if (catalog && Date.now() - catalog.loadedAt < CATALOG_TTL) return catalog;
  if (!catalogLoading) {
    catalogLoading = loadCatalog()
      .then(c => { catalog = c; return c; })
      .finally(() => { catalogLoading = null; });
  }
  // Önbellek eskiyse ve yenileme başarısız olursa eldeki veriyle devam et
  try { return await catalogLoading; } catch (e) { if (catalog) return catalog; throw e; }
}
function invalidateCatalog() { catalog = null; }
const strip = ({ _search, ...p }) => p; // eslint-disable-line no-unused-vars
const afterWrite = async promise => { const r = await promise; invalidateCatalog(); return r; };

// ---------- Kategoriler ----------
const Categories = {
  async all() { return (await getCatalog()).categories.map(c => ({ ...c })); },
  async bySlug(slug) { const c = (await getCatalog()).categories.find(x => x.slug === slug); return c ? { ...c } : null; },
  async byId(id) {
    const n = Number(id);
    const c = (await getCatalog()).categories.find(x => x.id === n);
    return c ? { ...c } : null;
  },
  create(c) {
    return afterWrite(query('INSERT INTO dbo.categories (slug, name, description, sort) VALUES (@slug, @name, @description, @sort)',
      { slug: T.str(c.slug, 60), name: T.str(c.name, 50), description: T.str(c.description, 120), sort: T.int(c.sort) }));
  },
  update(id, c) {
    return afterWrite(query('UPDATE dbo.categories SET slug = @slug, name = @name, description = @description, sort = @sort WHERE id = @id',
      { id: T.int(id), slug: T.str(c.slug, 60), name: T.str(c.name, 50), description: T.str(c.description, 120), sort: T.int(c.sort) }));
  },
  remove(id) { return afterWrite(query('DELETE FROM dbo.categories WHERE id = @id', { id: T.int(id) })); },
};

// ---------- Ürünler ----------
const time = d => (d ? new Date(d).getTime() : 0);
const byNewest = (a, b) => b.id - a.id;
const SORTS = {
  onerilen: (a, b) => (b.featured - a.featured) || byNewest(a, b),
  'fiyat-artan': (a, b) => (a.price - b.price) || byNewest(a, b),
  'fiyat-azalan': (a, b) => (b.price - a.price) || byNewest(a, b),
  yeni: (a, b) => (time(b.created_at) - time(a.created_at)) || byNewest(a, b),
};

const Products = {
  async search({ q = '', category = '', brand = '', sort = 'onerilen', page = 1, perPage = 24 } = {}) {
    const { products } = await getCatalog();
    // Her kelime başlıkta, kodda, modelde veya markada geçmeli (ör. "samsung bn41")
    const words = String(q).split(/\s+/).filter(Boolean).slice(0, 6).map(fold);
    const list = products.filter(p =>
      words.every(w => p._search.includes(w)) &&
      (!category || p.category === category) &&
      (!brand || fold(p.brand) === fold(brand)));
    list.sort(SORTS[sort] || SORTS.onerilen); // yalnızca sabit listeden seçilir
    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const items = list.slice((current - 1) * perPage, current * perPage).map(strip);
    return { items, total, pages, page: current };
  },
  async featured(limit = 8) {
    return (await getCatalog()).products.filter(p => p.featured).sort(byNewest).slice(0, limit).map(strip);
  },
  async related(product, limit = 4) {
    const { products } = await getCatalog();
    const sameModel = p => (product.tv_model && p.tv_model === product.tv_model ? 0 : 1);
    return products
      .filter(p => p.id !== product.id && ((product.tv_model && p.tv_model === product.tv_model) || p.category_id === product.category_id))
      .sort((a, b) => (sameModel(a) - sameModel(b)) || (b.featured - a.featured) || byNewest(a, b))
      .slice(0, limit).map(strip);
  },
  async byCode(code) {
    const p = (await getCatalog()).products.find(x => x.code === String(code));
    return p ? strip(p) : null;
  },
  async byId(id) {
    const n = Number(id);
    const p = (await getCatalog()).products.find(x => x.id === n);
    return p ? strip(p) : null;
  },
  async brands() {
    const counts = new Map();
    for (const p of (await getCatalog()).products) counts.set(p.brand, (counts.get(p.brand) || 0) + 1);
    return [...counts].map(([brand, n]) => ({ brand, n })).sort((a, b) => (b.n - a.n) || trCompare(a.brand, b.brand));
  },
  async count() { return (await getCatalog()).products.length; },
  _params(p) {
    return {
      code: T.str(p.code, 20), title: T.str(p.title, 200), brand: T.str(p.brand, 30), tv_model: T.str(p.tv_model, 60),
      category_id: T.int(p.category_id), price: T.money(p.price), image_url: T.str(p.image_url, 500),
      description: T.str(p.description, 2000), stock: T.str(p.stock, 10), featured: T.bit(p.featured),
    };
  },
  create(p) {
    return afterWrite(query(`INSERT INTO dbo.products (code, title, brand, tv_model, category_id, price, image_url, description, stock, featured)
      VALUES (@code, @title, @brand, @tv_model, @category_id, @price, @image_url, @description, @stock, @featured)`, this._params(p)));
  },
  update(id, p) {
    return afterWrite(query(`UPDATE dbo.products SET code = @code, title = @title, brand = @brand, tv_model = @tv_model,
      category_id = @category_id, price = @price, image_url = @image_url, description = @description,
      stock = @stock, featured = @featured, updated_at = SYSUTCDATETIME() WHERE id = @id`, { ...this._params(p), id: T.int(id) }));
  },
  remove(id) { return afterWrite(query('DELETE FROM dbo.products WHERE id = @id', { id: T.int(id) })); },
};

// ---------- Kullanıcılar ----------
// Satırları bir sütuna göre say (GROUP BY yerine; bkz. katalog önbelleği açıklaması)
const tally = (list, key) => list.reduce((acc, x) => { acc[x[key]] = (acc[x[key]] || 0) + 1; return acc; }, {});

const USER_COLS = 'id, full_name, email, phone, role, is_active, created_at, last_login_at';
const fixUser = u => (u ? { ...u, is_active: !!u.is_active } : u);

const Users = {
  async byId(id) { return fixUser(await one(`SELECT ${USER_COLS} FROM dbo.users WHERE id = @id`, { id: T.int(id) })); },
  // Giriş için şifre hash'i de döner — yalnızca auth katmanında kullanılır
  async byEmailWithHash(email) {
    return fixUser(await one(`SELECT ${USER_COLS}, password_hash FROM dbo.users WHERE email = @email`, { email: T.str(email, 120) }));
  },
  async hashById(id) { return (await one('SELECT password_hash FROM dbo.users WHERE id = @id', { id: T.int(id) }))?.password_hash; },
  async emailExists(email, exceptId = 0) {
    return !!(await one('SELECT 1 AS x FROM dbo.users WHERE email = @email AND id <> @id', { email: T.str(email, 120), id: T.int(exceptId) }));
  },
  async create(u) {
    const r = await query(`INSERT INTO dbo.users (full_name, email, phone, password_hash, role)
      OUTPUT INSERTED.id VALUES (@full_name, @email, @phone, @hash, @role)`, {
      full_name: T.str(u.full_name, 60), email: T.str(u.email, 120), phone: T.str(u.phone, 11),
      hash: T.str(u.password_hash, 100), role: T.str(u.role || 'musteri', 10),
    });
    return r.recordset[0].id;
  },
  updateProfile(id, { full_name, phone }) {
    return query('UPDATE dbo.users SET full_name = @full_name, phone = @phone WHERE id = @id',
      { id: T.int(id), full_name: T.str(full_name, 60), phone: T.str(phone, 11) });
  },
  setPassword(id, hash) {
    return query('UPDATE dbo.users SET password_hash = @hash WHERE id = @id', { id: T.int(id), hash: T.str(hash, 100) });
  },
  touchLogin(id) { return query('UPDATE dbo.users SET last_login_at = SYSUTCDATETIME() WHERE id = @id', { id: T.int(id) }); },
  async list({ q = '', role = '' } = {}) {
    const where = [];
    const params = {};
    if (q) { where.push('(full_name LIKE @q OR email LIKE @q OR phone LIKE @q)'); params.q = T.str(`%${likeEscape(q)}%`, 130); }
    if (role) { where.push('role = @role'); params.role = T.str(role, 10); }
    // ORDER BY id DESC birincil anahtar sırasıdır (ek sıralama belleği gerekmez); talep sayıları Node'da hesaplanır
    const [r, reqs] = await Promise.all([
      rows(`SELECT ${USER_COLS} FROM dbo.users u ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.id DESC`, params),
      rows('SELECT user_id FROM dbo.part_requests WHERE user_id IS NOT NULL'),
    ]);
    const counts = tally(reqs, 'user_id');
    return r.map(u => fixUser({ ...u, request_count: counts[u.id] || 0 }));
  },
  setRole(id, role) { return query('UPDATE dbo.users SET role = @role WHERE id = @id', { id: T.int(id), role: T.str(role, 10) }); },
  setActive(id, active) { return query('UPDATE dbo.users SET is_active = @a WHERE id = @id', { id: T.int(id), a: T.bit(active) }); },
  async countByRole() {
    return tally(await rows('SELECT role FROM dbo.users'), 'role');
  },
  async anyAdmin() { return !!(await one("SELECT TOP (1) 1 AS x FROM dbo.users WHERE role = N'yonetici' AND is_active = 1")); },
};

// ---------- Parça talepleri ----------
const Requests = {
  all(status = '') {
    if (status) return rows('SELECT * FROM dbo.part_requests WHERE status = @status ORDER BY id DESC', { status: T.str(status, 12) });
    return rows('SELECT * FROM dbo.part_requests ORDER BY id DESC');
  },
  byUser(userId) {
    return rows('SELECT * FROM dbo.part_requests WHERE user_id = @uid ORDER BY id DESC', { uid: T.int(userId) });
  },
  latest(limit = 5) { return rows('SELECT TOP (@limit) * FROM dbo.part_requests ORDER BY id DESC', { limit: T.int(limit) }); },
  async countByStatus() {
    return tally(await rows('SELECT status FROM dbo.part_requests'), 'status');
  },
  create(r) {
    return query(`INSERT INTO dbo.part_requests (user_id, name, phone, tv_model, part, message, product_code)
      VALUES (@user_id, @name, @phone, @tv_model, @part, @message, @product_code)`, {
      user_id: T.int(r.user_id || null), name: T.str(r.name, 60), phone: T.str(r.phone, 11), tv_model: T.str(r.tv_model, 60),
      part: T.str(r.part, 80), message: T.str(r.message, 500), product_code: T.str(r.product_code, 20),
    });
  },
  setStatus(id, status) {
    return query('UPDATE dbo.part_requests SET status = @status WHERE id = @id', { id: T.int(id), status: T.str(status, 12) });
  },
  remove(id) { return query('DELETE FROM dbo.part_requests WHERE id = @id', { id: T.int(id) }); },
};

module.exports = { sql, getPool, query, init, Categories, Products, Users, Requests, SORTS, invalidateCatalog };

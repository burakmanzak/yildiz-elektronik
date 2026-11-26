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

// ---------- Kategoriler ----------
const Categories = {
  all() {
    return rows(`SELECT c.id, c.slug, c.name, c.description, c.sort,
        (SELECT COUNT(*) FROM dbo.products p WHERE p.category_id = c.id) AS product_count
      FROM dbo.categories c ORDER BY c.sort, c.name`);
  },
  bySlug(slug) { return one('SELECT * FROM dbo.categories WHERE slug = @slug', { slug: T.str(slug, 60) }); },
  byId(id) { return one('SELECT * FROM dbo.categories WHERE id = @id', { id: T.int(id) }); },
  create(c) {
    return query('INSERT INTO dbo.categories (slug, name, description, sort) VALUES (@slug, @name, @description, @sort)',
      { slug: T.str(c.slug, 60), name: T.str(c.name, 50), description: T.str(c.description, 120), sort: T.int(c.sort) });
  },
  update(id, c) {
    return query('UPDATE dbo.categories SET slug = @slug, name = @name, description = @description, sort = @sort WHERE id = @id',
      { id: T.int(id), slug: T.str(c.slug, 60), name: T.str(c.name, 50), description: T.str(c.description, 120), sort: T.int(c.sort) });
  },
  remove(id) { return query('DELETE FROM dbo.categories WHERE id = @id', { id: T.int(id) }); },
};

// ---------- Ürünler ----------
const SORTS = {
  onerilen: 'p.featured DESC, p.id DESC',
  'fiyat-artan': 'p.price ASC, p.id DESC',
  'fiyat-azalan': 'p.price DESC, p.id DESC',
  yeni: 'p.created_at DESC, p.id DESC',
};

const PRODUCT_COLS = `p.id, p.code, p.title, p.brand, p.tv_model, p.category_id, p.price, p.image_url,
  p.description, p.stock, p.featured, p.created_at, p.updated_at, c.slug AS category, c.name AS category_name`;

// SQL Server DECIMAL değerini sayı olarak döndürür; BIT → boolean
const fixProduct = p => (p ? { ...p, price: Number(p.price), featured: !!p.featured } : p);

const Products = {
  async search({ q = '', category = '', brand = '', sort = 'onerilen', page = 1, perPage = 24 } = {}) {
    const where = [];
    const params = {};
    // Her kelime başlıkta, kodda, modelde veya markada geçmeli (ör. "samsung bn41")
    q.split(/\s+/).filter(Boolean).slice(0, 6).forEach((word, i) => {
      where.push(`(p.title LIKE @w${i} OR p.code LIKE @w${i} OR p.tv_model LIKE @w${i} OR p.brand LIKE @w${i})`);
      params[`w${i}`] = T.str(`%${likeEscape(word)}%`, 210);
    });
    if (category) { where.push('c.slug = @category'); params.category = T.str(category, 60); }
    if (brand) { where.push('p.brand = @brand'); params.brand = T.str(brand, 30); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const orderSql = SORTS[sort] || SORTS.onerilen; // yalnızca sabit listeden seçilir

    const { total } = await one(`SELECT COUNT(*) AS total FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id ${whereSql}`, params);
    const pages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const items = await rows(`SELECT ${PRODUCT_COLS} FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id ${whereSql}
      ORDER BY ${orderSql} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
    { ...params, offset: T.int((current - 1) * perPage), limit: T.int(perPage) });
    return { items: items.map(fixProduct), total, pages, page: current };
  },
  async featured(limit = 8) {
    const r = await rows(`SELECT TOP (@limit) ${PRODUCT_COLS} FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id WHERE p.featured = 1 ORDER BY p.id DESC`, { limit: T.int(limit) });
    return r.map(fixProduct);
  },
  async related(product, limit = 4) {
    const r = await rows(`SELECT TOP (@limit) ${PRODUCT_COLS} FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id
      WHERE p.id <> @id AND (p.tv_model = @tv_model OR p.category_id = @category_id)
      ORDER BY CASE WHEN p.tv_model = @tv_model THEN 0 ELSE 1 END, p.featured DESC, p.id DESC`,
    { limit: T.int(limit), id: T.int(product.id), tv_model: T.str(product.tv_model, 60), category_id: T.int(product.category_id) });
    return r.map(fixProduct);
  },
  async byCode(code) {
    return fixProduct(await one(`SELECT ${PRODUCT_COLS} FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id WHERE p.code = @code`, { code: T.str(code, 20) }));
  },
  async byId(id) {
    return fixProduct(await one(`SELECT ${PRODUCT_COLS} FROM dbo.products p
      JOIN dbo.categories c ON c.id = p.category_id WHERE p.id = @id`, { id: T.int(id) }));
  },
  brands() {
    return rows('SELECT brand, COUNT(*) AS n FROM dbo.products GROUP BY brand ORDER BY n DESC, brand');
  },
  async count() { return (await one('SELECT COUNT(*) AS n FROM dbo.products')).n; },
  _params(p) {
    return {
      code: T.str(p.code, 20), title: T.str(p.title, 200), brand: T.str(p.brand, 30), tv_model: T.str(p.tv_model, 60),
      category_id: T.int(p.category_id), price: T.money(p.price), image_url: T.str(p.image_url, 500),
      description: T.str(p.description, 2000), stock: T.str(p.stock, 10), featured: T.bit(p.featured),
    };
  },
  create(p) {
    return query(`INSERT INTO dbo.products (code, title, brand, tv_model, category_id, price, image_url, description, stock, featured)
      VALUES (@code, @title, @brand, @tv_model, @category_id, @price, @image_url, @description, @stock, @featured)`, this._params(p));
  },
  update(id, p) {
    return query(`UPDATE dbo.products SET code = @code, title = @title, brand = @brand, tv_model = @tv_model,
      category_id = @category_id, price = @price, image_url = @image_url, description = @description,
      stock = @stock, featured = @featured, updated_at = SYSUTCDATETIME() WHERE id = @id`, { ...this._params(p), id: T.int(id) });
  },
  remove(id) { return query('DELETE FROM dbo.products WHERE id = @id', { id: T.int(id) }); },
};

// ---------- Kullanıcılar ----------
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
    const r = await rows(`SELECT ${USER_COLS},
        (SELECT COUNT(*) FROM dbo.part_requests r WHERE r.user_id = u.id) AS request_count
      FROM dbo.users u ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.id DESC`, params);
    return r.map(fixUser);
  },
  setRole(id, role) { return query('UPDATE dbo.users SET role = @role WHERE id = @id', { id: T.int(id), role: T.str(role, 10) }); },
  setActive(id, active) { return query('UPDATE dbo.users SET is_active = @a WHERE id = @id', { id: T.int(id), a: T.bit(active) }); },
  async countByRole() {
    const r = await rows('SELECT role, COUNT(*) AS n FROM dbo.users GROUP BY role');
    return Object.fromEntries(r.map(x => [x.role, x.n]));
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
    const r = await rows('SELECT status, COUNT(*) AS n FROM dbo.part_requests GROUP BY status');
    return Object.fromEntries(r.map(x => [x.status, x.n]));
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

module.exports = { sql, getPool, query, init, Categories, Products, Users, Requests, SORTS };

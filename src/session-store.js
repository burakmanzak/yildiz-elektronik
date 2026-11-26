// express-session için SQL Server oturum deposu (dbo.sessions tablosu).
// Sunucu yeniden başlasa da kullanıcıların oturumu açık kalır.
const session = require('express-session');
const { sql, query } = require('./db');

const DAY = 24 * 60 * 60 * 1000;

class MssqlStore extends session.Store {
  constructor({ ttl = DAY, cleanupEvery = 60 * 60 * 1000 } = {}) {
    super();
    this.ttl = ttl;
    // Süresi dolmuş oturumları saatte bir temizle
    this.timer = setInterval(() => {
      query('DELETE FROM dbo.sessions WHERE expires < SYSUTCDATETIME()').catch(err => console.error('Oturum temizliği:', err.message));
    }, cleanupEvery);
    this.timer.unref();
  }

  expiry(sess) {
    const exp = sess && sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires) : new Date(Date.now() + this.ttl);
    return exp;
  }

  get(sid, cb) {
    query('SELECT data FROM dbo.sessions WHERE sid = @sid AND expires > SYSUTCDATETIME()', { sid: [sql.NVarChar(255), sid] })
      .then(r => cb(null, r.recordset[0] ? JSON.parse(r.recordset[0].data) : null))
      .catch(cb);
  }

  set(sid, sess, cb = () => {}) {
    // Varsa güncelle, yoksa ekle
    query(`UPDATE dbo.sessions SET data = @data, expires = @expires WHERE sid = @sid;
      IF @@ROWCOUNT = 0 INSERT INTO dbo.sessions (sid, data, expires) VALUES (@sid, @data, @expires);`, {
      sid: [sql.NVarChar(255), sid],
      data: [sql.NVarChar(sql.MAX), JSON.stringify(sess)],
      expires: [sql.DateTime2(0), this.expiry(sess)],
    }).then(() => cb(null)).catch(cb);
  }

  touch(sid, sess, cb = () => {}) {
    query('UPDATE dbo.sessions SET expires = @expires WHERE sid = @sid', {
      sid: [sql.NVarChar(255), sid], expires: [sql.DateTime2(0), this.expiry(sess)],
    }).then(() => cb(null)).catch(cb);
  }

  destroy(sid, cb = () => {}) {
    query('DELETE FROM dbo.sessions WHERE sid = @sid', { sid: [sql.NVarChar(255), sid] }).then(() => cb(null)).catch(cb);
  }
}

module.exports = MssqlStore;

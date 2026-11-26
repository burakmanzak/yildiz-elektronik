// Ürün fotoğrafı yükleme (yönetim paneli)
// Dosya önce bellekte tutulur; form doğrulaması geçerse diske yazılır.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const PUBLIC_PREFIX = '/uploads/';
const MAX_BYTES = 5 * 1024 * 1024;
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Dosya uzantısına/MIME tipine güvenmeyip ilk baytlara bakıyoruz
function detectImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 20 },
}).single('image');

// Multipart formu ayrıştırır. Yalnızca yöneticiler için çalışır (diğerleri için gövde boş kalır, CSRF reddeder).
function parseProductForm(req, res, next) {
  if (!req.is('multipart/form-data') || !req.user || req.user.role !== 'yonetici') return next();
  parser(req, res, err => {
    if (err) {
      req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? 'Fotoğraf en fazla 5 MB olabilir.' : 'Fotoğraf yüklenemedi.';
      req.body = req.body || {};
    }
    next();
  });
}

// Yüklenen dosyayı kontrol eder: { error } veya { ext } ya da dosya yoksa null döner
function checkUpload(req) {
  if (req.uploadError) return { error: req.uploadError };
  if (!req.file || !req.file.size) return null;
  const ext = detectImage(req.file.buffer);
  if (!ext) return { error: 'Yalnızca JPG, PNG veya WEBP fotoğraf yükleyebilirsiniz.' };
  return { ext };
}

// Diske yazar ve site içi adresi döner
async function saveUpload(file, ext, code) {
  const safeCode = String(code).toLowerCase().replace(/[^a-z0-9-]/g, '');
  const name = `${safeCode}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(UPLOAD_DIR, name), file.buffer, { flag: 'wx' });
  return PUBLIC_PREFIX + name;
}

// Yalnızca panelden yüklenmiş dosyaları siler (public/img klasöründeki katalog fotoğraflarına dokunmaz)
async function removeUpload(url) {
  if (typeof url !== 'string' || !url.startsWith(PUBLIC_PREFIX)) return;
  const name = path.basename(url);
  if (!/^[a-z0-9-]+\.(jpg|png|webp)$/.test(name)) return;
  await fs.promises.unlink(path.join(UPLOAD_DIR, name)).catch(() => {});
}

module.exports = { parseProductForm, checkUpload, saveUpload, removeUpload, detectImage };

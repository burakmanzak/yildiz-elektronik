// Görünümlerde (EJS) kullanılan yardımcılar
const config = require('./config');

const priceFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatPrice = n => `${priceFmt.format(n)} TL`;

const STOCK_LABELS = {
  stokta: { text: 'Stokta', cls: 'ok' },
  az: { text: 'Son adetler', cls: 'warn' },
  sorunuz: { text: 'Stok sorunuz', cls: 'info' },
  tukendi: { text: 'Tükendi', cls: 'off' },
};

const STATUS_LABELS = { yeni: 'Yeni', arandi: 'Arandı', tamamlandi: 'Tamamlandı', iptal: 'İptal' };

function waLink(text) {
  return `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`;
}

function orderMessage(p) {
  return `Merhaba, ${p.code} kodlu ürünü sipariş vermek istiyorum.\n\n${p.title}\nFiyat: ${formatPrice(p.price)}\n\nStok ve uyumluluk bilgisi alabilir miyim?`;
}

const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toLocaleUpperCase('tr');

function formatDate(value) {
  // Veritabanı UTC saklar; İstanbul saatine çevir
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' });
}

// Mevcut sorgu parametrelerini koruyarak yeni bir URL oluşturur
function queryUrl(base, current, changes) {
  const params = new URLSearchParams();
  const merged = { ...current, ...changes };
  for (const [k, v] of Object.entries(merged)) {
    if (v !== undefined && v !== null && v !== '' && !(k === 'sayfa' && Number(v) === 1)) params.set(k, v);
  }
  const s = params.toString();
  return s ? `${base}?${s}` : base;
}

module.exports = { formatPrice, initials, STOCK_LABELS, STATUS_LABELS, waLink, orderMessage, formatDate, queryUrl };

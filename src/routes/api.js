// Salt okunur REST API — ürün ve kategori verisini JSON olarak verir
const express = require('express');
const { Categories, Products, SORTS } = require('../db');

const router = express.Router();

router.get('/kategoriler', async (req, res) => res.json(await Categories.all()));

router.get('/urunler', async (req, res) => {
  const { q = '', kategori = '', marka = '', sirala = 'onerilen' } = req.query;
  const result = await Products.search({
    q: String(q).slice(0, 80), category: String(kategori), brand: String(marka).slice(0, 30),
    sort: SORTS[sirala] ? sirala : 'onerilen', page: parseInt(req.query.sayfa, 10) || 1,
    perPage: Math.min(Math.max(parseInt(req.query.adet, 10) || 24, 1), 100),
  });
  res.json(result);
});

router.get('/urunler/:code', async (req, res) => {
  const p = await Products.byCode(String(req.params.code).toUpperCase().slice(0, 20));
  if (!p) return res.status(404).json({ error: 'Ürün bulunamadı' });
  res.json(p);
});

module.exports = router;

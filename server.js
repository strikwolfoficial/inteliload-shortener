const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'links.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ byCode: {}, bySlug: {} }, null, 2));

app.use(cors()); // Permite requisições do domínio da landing page
app.use(express.json());

function readDB() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// 1. Endpoint chamado pelo Modal "Criar Código"
app.post('/api/shorten', (req, res) => {
  const { url, slug } = req.body;
  if (!url || !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: 'URL inválida. Use http:// ou https://' });
  }

  const db = readDB();

  // Gera código numérico único de 5 dígitos
  let code;
  do {
    code = String(Math.floor(10000 + Math.random() * 89999));
  } while (db.byCode[code]);

  const cleanSlug = (slug || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]/g, '') || `app-${code}`;

  if (db.bySlug[cleanSlug]) {
    return res.status(409).json({ error: 'Este apelido já está em uso.' });
  }

  const entry = {
    code,
    slug: cleanSlug,
    url: url.trim(),
    createdAt: new Date().toISOString()
  };

  db.byCode[code] = entry;
  db.bySlug[cleanSlug] = entry;
  writeDB(db);

  return res.json({
    code,
    slug: cleanSlug,
    shortUrl: `https://inteliload.dynv6.net/${cleanSlug}`,
    targetUrl: entry.url
  });
});

// 2. Endpoint para o App Android InteliLoader resolver códigos numéricos ou slugs via JSON
app.get('/api/resolve/:key', (req, res) => {
  const key = req.params.key.toLowerCase().trim();
  const db = readDB();
  const item = db.byCode[key] || db.bySlug[key];

  if (!item) return res.status(404).json({ error: 'Código ou link não encontrado' });
  return res.json(item);
});

// 3. Redirecionamento direto HTTP 302 (quando acessado via https://inteliload.dynv6.net/meu-app)
app.get('/:slug', (req, res) => {
  const slug = req.params.slug.toLowerCase().trim();
  const db = readDB();
  const item = db.bySlug[slug] || db.byCode[slug];

  if (!item) {
    return res.status(404).send('Link não encontrado no InteliLoad.');
  }
  return res.redirect(302, item.url);
});

app.get('/', (req, res) => {
  res.redirect(302, 'https://inteliplay.dynv6.net/');
});

app.listen(PORT, () => console.log(`InteliLoad Shortener rodando na porta ${PORT}`));

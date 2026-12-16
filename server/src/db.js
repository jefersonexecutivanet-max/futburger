import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { databasePath, isProduction } from './paths.js';

fs.mkdirSync(path.dirname(databasePath), { recursive: true });
export const db = new DatabaseSync(databasePath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','staff','kitchen')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  ingredients TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL,
  image_url TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drivers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  fulfillment TEXT NOT NULL CHECK(fulfillment IN ('delivery','pickup')),
  address_street TEXT NOT NULL DEFAULT '',
  address_number TEXT NOT NULL DEFAULT '',
  address_neighborhood TEXT NOT NULL DEFAULT '',
  address_complement TEXT NOT NULL DEFAULT '',
  address_reference TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL,
  change_for_cents INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  subtotal_cents INTEGER NOT NULL,
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'received'
    CHECK(status IN ('received','confirmed','preparing','out_for_delivery','delivered','cancelled')),
  driver_id INTEGER REFERENCES drivers(id),
  cancel_reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  confirmed_at TEXT,
  preparing_at TEXT,
  out_for_delivery_at TEXT,
  delivered_at TEXT,
  cancelled_at TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  line_total_cents INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`);

function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value));
}

export function seed() {
  const defaults = {
    store_name: 'FUT BURGER',
    store_tagline: 'Escolha seu combo e entre em campo!',
    store_phone: '',
    store_whatsapp: '',
    store_address: '',
    delivery_fee_cents: '0',
    delivery_enabled: '1',
    pickup_enabled: '1',
    opening_hours: JSON.stringify({
      mon: { open: '00:00', close: '23:59', enabled: true },
      tue: { open: '00:00', close: '23:59', enabled: true },
      wed: { open: '00:00', close: '23:59', enabled: true },
      thu: { open: '00:00', close: '23:59', enabled: true },
      fri: { open: '00:00', close: '23:59', enabled: true },
      sat: { open: '00:00', close: '23:59', enabled: true },
      sun: { open: '00:00', close: '23:59', enabled: true },
    }),
    payment_methods: JSON.stringify([
      { id: 'pix', name: 'Pix', enabled: true },
      { id: 'cash', name: 'Dinheiro', enabled: true },
      { id: 'credit', name: 'Cartão de crédito', enabled: true },
      { id: 'debit', name: 'Cartão de débito', enabled: true },
    ]),
    sound_enabled: '1',
  };
  for (const [k, v] of Object.entries(defaults)) {
    if (getSetting(k) === null) setSetting(k, v);
  }

  // one-time migration: early builds shipped 18h-23h defaults; open all day by default
  if (getSetting('opening_hours_migrated') === null) {
    try {
      const h = JSON.parse(getSetting('opening_hours') || '{}');
      const first = h.mon || {};
      if (String(first.open) === '18:00' && String(first.close) === '23:00') {
        setSetting('opening_hours', defaults.opening_hours);
      }
    } catch {}
    setSetting('opening_hours_migrated', '1');
  }

  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (catCount === 0) {
    db.prepare('INSERT INTO categories(name, sort_order, active) VALUES(?,?,1)').run('Combos', 1);
  }
  const comboCat = db.prepare("SELECT id FROM categories WHERE name='Combos' LIMIT 1").get();

  const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  if (prodCount === 0) {
    const products = [
      { name: 'COMBO 01 - CRAQUE BACON + CAMISA 10', description: 'Batata 150g. Refrigerante 1 litro.', price_cents: 5599, sort_order: 1, image_url: 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 02 - HAT-TRICK + VIRADA', description: 'Batata 150g. Refrigerante 1 litro.', price_cents: 5999, sort_order: 2, image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 03 - SUB 20 + CAMISA 10', description: 'Batata 150g. Refrigerante 1 litro.', price_cents: 4799, sort_order: 3, image_url: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 04 - CAMISA 10', description: 'Batata 200g. Refrigerante em lata.', price_cents: 3399, sort_order: 4, image_url: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 05 - CRAQUE BACON', description: 'Batata 200g. Refrigerante em lata.', price_cents: 3699, sort_order: 5, image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 06 - HAT-TRICK', description: 'Batata 200g. Refrigerante em lata.', price_cents: 3699, sort_order: 6, image_url: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 07 - VIRADA', description: 'Batata 200g. Refrigerante em lata.', price_cents: 3499, sort_order: 7, image_url: 'https://images.unsplash.com/photo-1520072959219-c595dc870360?q=80&w=900&auto=format&fit=crop' },
      { name: 'COMBO 08 - SUB 20', description: 'Batata 150g. Refrigerante em lata.', price_cents: 2999, sort_order: 8, image_url: 'https://images.unsplash.com/photo-1596662951482-0c4ba74a6df6?q=80&w=900&auto=format&fit=crop' },
    ];
    const stmt = db.prepare(`INSERT INTO products(category_id,name,description,ingredients,price_cents,image_url,active,sort_order) VALUES(?,?,?,?,?,?,1,?)`);
    for (const p of products) {
      stmt.run(comboCat.id, p.name, p.description, '', p.price_cents, p.image_url, p.sort_order);
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const adminEmail = String(process.env.ADMIN_EMAIL || 'admin@futburger.com').toLowerCase().trim();
    const generatedPassword = isProduction && !process.env.ADMIN_PASSWORD;
    const adminPassword = process.env.ADMIN_PASSWORD
      || (isProduction ? `FB@${crypto.randomBytes(12).toString('base64url')}` : 'futburger123');
    const hash = bcrypt.hashSync(adminPassword, 10);
    db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)')
      .run('Administrador', adminEmail, hash, 'admin');

    if (generatedPassword) {
      console.warn('============================================================');
      console.warn('SENHA INICIAL DO ADMINISTRADOR (gerada automaticamente):');
      console.warn(`E-mail: ${adminEmail}`);
      console.warn(`Senha:  ${adminPassword}`);
      console.warn('Copie agora e troque no painel em Usuários e acessos.');
      console.warn('============================================================');
    } else if (!isProduction) {
      console.log('Admin padrão: admin@futburger.com / futburger123 (altere após o primeiro acesso)');
    }
  }
}

export function nextOrderCode() {
  const today = new Date();
  const ymd = today.toLocaleDateString('sv-SE').replace(/-/g, ''); // YYYYMMDD
  const row = db.prepare("SELECT COUNT(*) as c FROM orders WHERE code LIKE ?").get(`${ymd}-%`);
  const seq = String((row.c || 0) + 1).padStart(3, '0');
  return `${ymd}-${seq}`;
}

export function logAudit({ userId = null, action, entity, entityId = '', details = '' }) {
  db.prepare('INSERT INTO audit_logs(user_id,action,entity,entity_id,details) VALUES(?,?,?,?,?)')
    .run(userId, action, entity, String(entityId), typeof details === 'string' ? details : JSON.stringify(details));
}

export function getPublicSettings() {
  const keys = ['store_name','store_tagline','store_phone','store_whatsapp','store_address','delivery_fee_cents','delivery_enabled','pickup_enabled','opening_hours','payment_methods'];
  const out = {};
  for (const k of keys) out[k] = getSetting(k);
  out.delivery_fee_cents = Number(out.delivery_fee_cents || 0);
  out.delivery_enabled = out.delivery_enabled === '1';
  out.pickup_enabled = out.pickup_enabled === '1';
  out.opening_hours = JSON.parse(out.opening_hours || '{}');
  out.payment_methods = JSON.parse(out.payment_methods || '[]');
  return out;
}


import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import bcrypt from 'bcryptjs';
import { db, seed, nextOrderCode, logAudit, getPublicSettings } from './db.js';
import { authRequired, requireRole, loginHandler, meHandler } from './auth.js';
import { webDistPath, isProduction } from './paths.js';

seed();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ---- realtime ----
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(type, payload) {
  const msg = JSON.stringify({ type, payload, at: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}
wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'hello', payload: { ok: true } }));
});

// ---- helpers ----
const money = (n) => Number.isFinite(n) && n >= 0;
function safeInt(v, def = 0) { const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : def; }
function nowIso() { return new Date().toISOString(); }
function getSetting(key) { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key); return r ? r.value : null; }
function setSetting(key, value) { db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value)); }
function isStoreOpen() {
  let hours;
  try { hours = JSON.parse(getSetting('opening_hours') || '{}'); } catch { return true; }
  const dayKeys = ['sun','mon','tue','wed','thu','fri','sat'];
  const cfg = hours[dayKeys[new Date().getDay()]];
  if (!cfg || cfg.enabled === false) return false;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const toMins = (s) => { const [h,m] = String(s || '0:0').split(':').map(Number); return h*60+(m||0); };
  const a = toMins(cfg.open), b = toMins(cfg.close);
  if (b <= a) return mins >= a || mins <= b; // overnight
  return mins >= a && mins <= b;
}
function mapOrder(row) {
  if (!row) return null;
  const items = db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id').all(row.id);
  return { ...row, items };
}
function publicOrder(row) {
  if (!row) return null;
  const o = mapOrder(row);
  return {
    id: o.id, code: o.code, status: o.status, fulfillment: o.fulfillment,
    customer_name: o.customer_name, customer_phone_tail: String(o.customer_phone).slice(-4),
    subtotal_cents: o.subtotal_cents, delivery_fee_cents: o.delivery_fee_cents, total_cents: o.total_cents,
    payment_method: o.payment_method, created_at: o.created_at, updated_at: o.updated_at,
    confirmed_at: o.confirmed_at, preparing_at: o.preparing_at, out_for_delivery_at: o.out_for_delivery_at,
    delivered_at: o.delivered_at, cancelled_at: o.cancelled_at,
    items: o.items.map(i => ({ product_name: i.product_name, quantity: i.quantity, unit_price_cents: i.unit_price_cents, line_total_cents: i.line_total_cents })),
  };
}

const STATUS_FLOW = ['received','confirmed','preparing','out_for_delivery','delivered'];
function canTransition(from, to) {
  if (to === 'cancelled') return ['received','confirmed','preparing','out_for_delivery'].includes(from);
  const iFrom = STATUS_FLOW.indexOf(from);
  const iTo = STATUS_FLOW.indexOf(to);
  if (iFrom === -1 || iTo === -1) return false;
  // allow skipping steps forward for admin/staff (e.g. pickup: preparing -> delivered)
  return iTo > iFrom;
}
function statusTimestampField(status) {
  return ({ confirmed: 'confirmed_at', preparing: 'preparing_at', out_for_delivery: 'out_for_delivery_at', delivered: 'delivered_at', cancelled: 'cancelled_at' })[status] || null;
}

// ---- public ----
app.get('/api/health', (req,res)=> res.json({ok:true, name:'FUT BURGER API'}));

app.get('/api/public/settings', (req, res) => {
  res.json({ ...getPublicSettings(), is_open_now: isStoreOpen() });
});

app.get('/api/public/menu', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories WHERE active=1 ORDER BY sort_order, id').all();
  const products = db.prepare('SELECT * FROM products WHERE active=1 ORDER BY sort_order, id').all();
  res.json({ categories, products });
});

app.post('/api/public/orders', (req, res) => {
  try {
    const b = req.body || {};
    const name = String(b.customer_name || '').trim();
    const phone = String(b.customer_phone || '').trim();
    const fulfillment = b.fulfillment === 'pickup' ? 'pickup' : 'delivery';
    const payment_method = String(b.payment_method || '').trim();
    const notes = String(b.notes || '').trim().slice(0, 500);
    const change_for_cents = b.change_for_cents === null || b.change_for_cents === undefined || b.change_for_cents === '' ? null : safeInt(b.change_for_cents, null);
    const address = b.address || {};
    const itemsIn = Array.isArray(b.items) ? b.items : [];

    if (name.length < 2) return res.status(400).json({ error: 'Informe seu nome.' });
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 8) return res.status(400).json({ error: 'Informe um telefone válido.' });
    if (!itemsIn.length) return res.status(400).json({ error: 'Seu carrinho está vazio.' });

    const settings = getPublicSettings();
    if (!isStoreOpen()) return res.status(400).json({ error: 'A FUT BURGER está fechada no momento. Confira nossos horários.' });
    if (fulfillment === 'delivery' && !settings.delivery_enabled) return res.status(400).json({ error: 'Entrega indisponível no momento.' });
    if (fulfillment === 'pickup' && !settings.pickup_enabled) return res.status(400).json({ error: 'Retirada indisponível no momento.' });
    const pm = settings.payment_methods.find(p => p.id === payment_method && p.enabled);
    if (!pm) return res.status(400).json({ error: 'Forma de pagamento inválida.' });

    let addr = { street:'', number:'', neighborhood:'', complement:'', reference:'' };
    if (fulfillment === 'delivery') {
      addr = {
        street: String(address.street||'').trim(),
        number: String(address.number||'').trim(),
        neighborhood: String(address.neighborhood||'').trim(),
        complement: String(address.complement||'').trim().slice(0,120),
        reference: String(address.reference||'').trim().slice(0,120),
      };
      if (!addr.street || !addr.number || !addr.neighborhood) return res.status(400).json({ error: 'Informe rua, número e bairro para entrega.' });
    }

    // calculate server-side
    const merged = new Map();
    for (const it of itemsIn) {
      const pid = safeInt(it.product_id, 0);
      const qty = safeInt(it.quantity, 0);
      if (pid <= 0 || qty <= 0) return res.status(400).json({ error: 'Item inválido no carrinho.' });
      merged.set(pid, (merged.get(pid) || 0) + qty);
    }
    const lines = [];
    let subtotal = 0;
    for (const [pid, qty] of merged.entries()) {
      if (qty > 50) return res.status(400).json({ error: 'Quantidade muito alta em um item.' });
      const product = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(pid);
      if (!product) return res.status(400).json({ error: 'Um produto do carrinho não está mais disponível.' });
      const lineTotal = product.price_cents * qty;
      subtotal += lineTotal;
      lines.push({ product_id: product.id, product_name: product.name, unit_price_cents: product.price_cents, quantity: qty, line_total_cents: lineTotal });
    }
    const delivery_fee_cents = fulfillment === 'delivery' ? Number(settings.delivery_fee_cents || 0) : 0;
    const total = subtotal + delivery_fee_cents;
    if (payment_method === 'cash' && change_for_cents !== null) {
      if (change_for_cents < total) return res.status(400).json({ error: 'O valor para troco deve ser maior ou igual ao total.' });
    }

    const code = nextOrderCode();
    const insertOrder = db.prepare(`INSERT INTO orders (code,customer_name,customer_phone,fulfillment,address_street,address_number,address_neighborhood,address_complement,address_reference,payment_method,change_for_cents,notes,subtotal_cents,delivery_fee_cents,total_cents,status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'received')`);
    const insertItem = db.prepare(`INSERT INTO order_items (order_id,product_id,product_name,unit_price_cents,quantity,line_total_cents) VALUES (?,?,?,?,?,?)`);

    let orderId;
    db.exec('BEGIN IMMEDIATE');
    try {
      const info = insertOrder.run(code, name, phoneDigits, fulfillment, addr.street, addr.number, addr.neighborhood, addr.complement, addr.reference, payment_method, change_for_cents, notes, subtotal, delivery_fee_cents, total);
      orderId = info.lastInsertRowid;
      for (const l of lines) insertItem.run(orderId, l.product_id, l.product_name, l.unit_price_cents, l.quantity, l.line_total_cents);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const order = mapOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(orderId));
    broadcast('order.created', { order });
    res.status(201).json({ order: publicOrder(order), tracking: { code: order.code, phone_tail: phoneDigits.slice(-4) } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Não foi possível criar o pedido.' });
  }
});

app.get('/api/public/orders/:code', (req, res) => {
  const code = String(req.params.code || '').trim();
  const phone = String(req.query.phone || '').replace(/\D/g,'');
  if (!code || phone.length < 4) return res.status(400).json({ error: 'Informe código e telefone.' });
  const order = db.prepare('SELECT * FROM orders WHERE code = ?').get(code);
  if (!order) return res.status(404).json({ error: 'Pedido não encontrado.' });
  const orderPhone = String(order.customer_phone || '').replace(/\D/g,'');
  if (!orderPhone.endsWith(phone) && orderPhone !== phone) return res.status(403).json({ error: 'Telefone não confere com o pedido.' });
  res.json({ order: publicOrder(order) });
});
app.post('/api/auth/login', loginHandler);
app.get('/api/auth/me', authRequired, meHandler);

// ---- admin: settings ----
app.get('/api/admin/settings', authRequired, requireRole('admin','staff'), (req, res) => {
  const s = getPublicSettings();
  s.sound_enabled = getSetting('sound_enabled') === '1';
  res.json(s);
});

app.put('/api/admin/settings', authRequired, requireRole('admin'), (req, res) => {
  const b = req.body || {};
  const allowed = ['store_name','store_tagline','store_phone','store_whatsapp','store_address','delivery_fee_cents','delivery_enabled','pickup_enabled','opening_hours','payment_methods','sound_enabled'];
  for (const k of allowed) {
    if (!(k in b)) continue;
    let v = b[k];
    if (k === 'delivery_fee_cents') v = Math.max(0, safeInt(v, 0));
    if (k === 'delivery_enabled' || k === 'pickup_enabled' || k === 'sound_enabled') v = v ? '1' : '0';
    if (k === 'opening_hours' || k === 'payment_methods') v = JSON.stringify(v);
    setSetting(k, v);
  }
  logAudit({ userId: req.user.id, action: 'update', entity: 'settings', details: Object.keys(b) });
  broadcast('settings.updated', getPublicSettings());
  res.json(getPublicSettings());
});

// ---- admin: categories ----
app.get('/api/admin/categories', authRequired, requireRole('admin','staff'), (req,res) => {
  res.json(db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all());
});
app.post('/api/admin/categories', authRequired, requireRole('admin'), (req,res) => {
  const name = String(req.body?.name||'').trim();
  if (!name) return res.status(400).json({error:'Nome obrigatório.'});
  const sort = safeInt(req.body?.sort_order, 0);
  const info = db.prepare('INSERT INTO categories(name,sort_order,active) VALUES(?,?,?)').run(name, sort, req.body?.active === false ? 0 : 1);
  logAudit({ userId: req.user.id, action:'create', entity:'category', entityId: info.lastInsertRowid, details:{name} });
  const cat = db.prepare('SELECT * FROM categories WHERE id=?').get(info.lastInsertRowid);
  broadcast('menu.updated', {});
  res.status(201).json(cat);
});
app.put('/api/admin/categories/:id', authRequired, requireRole('admin'), (req,res) => {
  const id = safeInt(req.params.id);
  const cur = db.prepare('SELECT * FROM categories WHERE id=?').get(id);
  if (!cur) return res.status(404).json({error:'Categoria não encontrada.'});
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : cur.name;
  const sort = req.body?.sort_order !== undefined ? safeInt(req.body.sort_order, cur.sort_order) : cur.sort_order;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : cur.active;
  db.prepare('UPDATE categories SET name=?, sort_order=?, active=? WHERE id=?').run(name, sort, active, id);
  logAudit({ userId: req.user.id, action:'update', entity:'category', entityId:id });
  broadcast('menu.updated', {});
  res.json(db.prepare('SELECT * FROM categories WHERE id=?').get(id));
});

// ---- admin: products ----
app.get('/api/admin/products', authRequired, requireRole('admin','staff'), (req,res) => {
  res.json(db.prepare('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.sort_order, p.id').all());
});
app.post('/api/admin/products', authRequired, requireRole('admin'), (req,res) => {
  const b = req.body || {};
  const name = String(b.name||'').trim();
  if (!name) return res.status(400).json({error:'Nome obrigatório.'});
  const price = safeInt(b.price_cents, -1);
  if (price < 0) return res.status(400).json({error:'Preço inválido.'});
  const info = db.prepare(`INSERT INTO products(category_id,name,description,ingredients,price_cents,image_url,active,sort_order) VALUES(?,?,?,?,?,?,?,?)`)
    .run(b.category_id || null, name, String(b.description||'').trim(), String(b.ingredients||'').trim(), price, String(b.image_url||'').trim(), b.active === false ? 0 : 1, safeInt(b.sort_order,0));
  logAudit({ userId:req.user.id, action:'create', entity:'product', entityId: info.lastInsertRowid, details:{name, price_cents:price} });
  broadcast('menu.updated', {});
  res.status(201).json(db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid));
});
app.put('/api/admin/products/:id', authRequired, requireRole('admin'), (req,res) => {
  const id = safeInt(req.params.id);
  const cur = db.prepare('SELECT * FROM products WHERE id=?').get(id);
  if (!cur) return res.status(404).json({error:'Produto não encontrado.'});
  const b = req.body || {};
  const name = b.name !== undefined ? String(b.name).trim() : cur.name;
  const price = b.price_cents !== undefined ? safeInt(b.price_cents, -1) : cur.price_cents;
  if (!name) return res.status(400).json({error:'Nome obrigatório.'});
  if (price < 0) return res.status(400).json({error:'Preço inválido.'});
  db.prepare(`UPDATE products SET category_id=?, name=?, description=?, ingredients=?, price_cents=?, image_url=?, active=?, sort_order=?, updated_at=datetime('now','localtime') WHERE id=?`)
    .run(b.category_id !== undefined ? b.category_id : cur.category_id,
         name,
         b.description !== undefined ? String(b.description).trim() : cur.description,
         b.ingredients !== undefined ? String(b.ingredients).trim() : cur.ingredients,
         price,
         b.image_url !== undefined ? String(b.image_url).trim() : cur.image_url,
         b.active !== undefined ? (b.active ? 1 : 0) : cur.active,
         b.sort_order !== undefined ? safeInt(b.sort_order, cur.sort_order) : cur.sort_order,
         id);
  logAudit({ userId:req.user.id, action:'update', entity:'product', entityId:id, details:b });
  broadcast('menu.updated', {});
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(id));
});
app.delete('/api/admin/products/:id', authRequired, requireRole('admin'), (req,res) => {
  const id = safeInt(req.params.id);
  const cur = db.prepare('SELECT * FROM products WHERE id=?').get(id);
  if (!cur) return res.status(404).json({error:'Produto não encontrado.'});
  // soft delete (keep history)
  db.prepare("UPDATE products SET active=0, updated_at=datetime('now','localtime') WHERE id=?").run(id);
  logAudit({ userId:req.user.id, action:'deactivate', entity:'product', entityId:id });
  broadcast('menu.updated', {});
  res.json({ok:true});
});

// ---- admin: orders ----
app.get('/api/admin/orders', authRequired, requireRole('admin','staff','kitchen'), (req,res) => {
  const status = String(req.query.status || '').trim();
  const q = String(req.query.q || '').trim();
  const limit = Math.min(200, Math.max(1, safeInt(req.query.limit, 100)));
  let sql = 'SELECT * FROM orders';
  const where = [];
  const params = [];
  if (status) { where.push('status = ?'); params.push(status); }
  if (q) { where.push('(code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)'); params.push(`%${q}%`,`%${q}%`,`%${q}%`); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY id DESC LIMIT ?';
  params.push(limit);
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(mapOrder));
});

app.get('/api/admin/orders/:id', authRequired, requireRole('admin','staff','kitchen'), (req,res) => {
  const row = db.prepare('SELECT * FROM orders WHERE id=?').get(safeInt(req.params.id));
  if (!row) return res.status(404).json({error:'Pedido não encontrado.'});
  res.json(mapOrder(row));
});

app.patch('/api/admin/orders/:id/status', authRequired, requireRole('admin','staff','kitchen'), (req,res) => {
  const id = safeInt(req.params.id);
  const to = String(req.body?.status || '').trim();
  const cancel_reason = String(req.body?.cancel_reason || '').trim().slice(0,200);
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (!order) return res.status(404).json({error:'Pedido não encontrado.'});
  if (order.status === to) return res.json(mapOrder(order));
  if (!canTransition(order.status, to)) return res.status(400).json({error:`Transição inválida: ${order.status} -> ${to}.`});

  // kitchen can only move to preparing
  if (req.user.role === 'kitchen' && !['preparing'].includes(to)) {
    return res.status(403).json({error:'Cozinha só pode marcar como Em preparação.'});
  }

  const tsField = statusTimestampField(to);
  const sets = ['status=?', "updated_at=datetime('now','localtime')"];
  const params = [to];
  if (tsField) { sets.push(`${tsField}=datetime('now','localtime')`); }
  if (to === 'cancelled') { sets.push('cancel_reason=?'); params.push(cancel_reason); }
  params.push(id);
  db.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id=?`).run(...params);
  logAudit({ userId:req.user.id, action:'status_change', entity:'order', entityId:id, details:{from:order.status,to,cancel_reason} });
  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(id));
  broadcast('order.updated', { order: updated });
  res.json(updated);
});

app.patch('/api/admin/orders/:id/driver', authRequired, requireRole('admin','staff'), (req,res) => {
  const id = safeInt(req.params.id);
  const driverId = req.body?.driver_id === null ? null : safeInt(req.body?.driver_id, 0);
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (!order) return res.status(404).json({error:'Pedido não encontrado.'});
  if (driverId !== null) {
    const d = db.prepare('SELECT * FROM drivers WHERE id=? AND active=1').get(driverId);
    if (!d) return res.status(400).json({error:'Entregador inválido.'});
  }
  db.prepare("UPDATE orders SET driver_id=?, updated_at=datetime('now','localtime') WHERE id=?").run(driverId, id);
  logAudit({ userId:req.user.id, action:'assign_driver', entity:'order', entityId:id, details:{driver_id:driverId} });
  const updated = mapOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(id));
  broadcast('order.updated', { order: updated });
  res.json(updated);
});

// ---- drivers ----
app.get('/api/admin/drivers', authRequired, requireRole('admin','staff'), (req,res) => {
  res.json(db.prepare('SELECT * FROM drivers ORDER BY active DESC, name').all());
});
app.post('/api/admin/drivers', authRequired, requireRole('admin'), (req,res) => {
  const name = String(req.body?.name||'').trim();
  const phone = String(req.body?.phone||'').trim();
  if (!name) return res.status(400).json({error:'Nome obrigatório.'});
  const info = db.prepare('INSERT INTO drivers(name,phone,active) VALUES(?,?,1)').run(name, phone);
  logAudit({ userId:req.user.id, action:'create', entity:'driver', entityId:info.lastInsertRowid, details:{name} });
  res.status(201).json(db.prepare('SELECT * FROM drivers WHERE id=?').get(info.lastInsertRowid));
});
app.put('/api/admin/drivers/:id', authRequired, requireRole('admin'), (req,res) => {
  const id = safeInt(req.params.id);
  const cur = db.prepare('SELECT * FROM drivers WHERE id=?').get(id);
  if (!cur) return res.status(404).json({error:'Entregador não encontrado.'});
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : cur.name;
  const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : cur.phone;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : cur.active;
  db.prepare('UPDATE drivers SET name=?,phone=?,active=? WHERE id=?').run(name, phone, active, id);
  logAudit({ userId:req.user.id, action:'update', entity:'driver', entityId:id });
  res.json(db.prepare('SELECT * FROM drivers WHERE id=?').get(id));
});

// ---- reports ----
app.get('/api/admin/reports/summary', authRequired, requireRole('admin','staff'), (req,res) => {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  // default: today
  const today = new Date().toLocaleDateString('sv-SE');
  const fromDate = from || today;
  const toDate = to || today;
  const params = [fromDate, toDate + ' 23:59:59'];
  const totals = db.prepare(`
    SELECT 
      COUNT(*) as orders_count,
      SUM(CASE WHEN status != 'cancelled' THEN total_cents ELSE 0 END) as revenue_cents,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count,
      SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered_count
    FROM orders WHERE created_at BETWEEN ? AND ?`).get(...params);
  const topProducts = db.prepare(`
    SELECT oi.product_name, SUM(oi.quantity) as qty, SUM(oi.line_total_cents) as total_cents
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.created_at BETWEEN ? AND ? AND o.status != 'cancelled'
    GROUP BY oi.product_name ORDER BY qty DESC LIMIT 10`).all(...params);
  const byStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM orders WHERE created_at BETWEEN ? AND ? GROUP BY status`).all(...params);
  res.json({ from: fromDate, to: toDate, totals, topProducts, byStatus });
});

// ---- admin users (minimal) ----
app.get('/api/admin/users', authRequired, requireRole('admin'), (req,res) => {
  res.json(db.prepare('SELECT id,name,email,role,active,created_at FROM users ORDER BY id').all());
});
app.post('/api/admin/users', authRequired, requireRole('admin'), (req,res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({error:'Nome, e-mail e senha são obrigatórios.'});
  if (!['admin','staff','kitchen'].includes(role)) return res.status(400).json({error:'Perfil inválido.'});
  const hash = bcrypt.hashSync(String(password), 10);
  try {
    const info = db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)')
      .run(String(name).trim(), String(email).toLowerCase().trim(), hash, role);
    logAudit({ userId:req.user.id, action:'create', entity:'user', entityId:info.lastInsertRowid });
    res.status(201).json({ id: info.lastInsertRowid, name, email, role });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return res.status(400).json({error:'E-mail já cadastrado.'});
    throw e;
  }
});
app.put('/api/admin/users/:id', authRequired, requireRole('admin'), (req,res) => {
  const id = safeInt(req.params.id);
  const cur = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  if (!cur) return res.status(404).json({error:'Usuário não encontrado.'});
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : cur.name;
  const role = req.body?.role !== undefined ? String(req.body.role) : cur.role;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : cur.active;
  if (!['admin','staff','kitchen'].includes(role)) return res.status(400).json({error:'Perfil inválido.'});
  if (id === req.user.id && (!active || role !== 'admin')) return res.status(400).json({error:'Você não pode remover seu próprio acesso de admin.'});
  db.prepare('UPDATE users SET name=?, role=?, active=? WHERE id=?').run(name, role, active, id);
  if (req.body?.password) {
    const hash = bcrypt.hashSync(String(req.body.password), 10);
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, id);
  }
  logAudit({ userId:req.user.id, action:'update', entity:'user', entityId:id });
  res.json({ id, name, email: cur.email, role, active: !!active });
});

// ---- static (production build) ----
if (fs.existsSync(webDistPath)) {
  app.use(express.static(webDistPath));
  app.get('/*splat', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
} else if (isProduction) {
  console.warn('Atenção: build do frontend não encontrado em', webDistPath);
}

const PORT = Number(process.env.PORT || 3001);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`FUT BURGER server running on 0.0.0.0:${PORT}`);
  if (process.env.DATABASE_PATH) console.log('Banco:', process.env.DATABASE_PATH);
});

function shutdown() {
  server.close(() => {
    try { db.close(); } catch {}
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);


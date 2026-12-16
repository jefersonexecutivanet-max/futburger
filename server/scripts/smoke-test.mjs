import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const health = await req('/api/health');
assert.equal(health.status, 200);
assert.equal(health.data.ok, true);

const menu = await req('/api/public/menu');
assert.equal(menu.status, 200);
assert.equal(menu.data.products.length, 8);
assert.equal(menu.data.products.find(p => p.name.includes('COMBO 01')).price_cents, 5599);
assert.equal(menu.data.products.find(p => p.name.includes('COMBO 08')).price_cents, 2999);

const settings = await req('/api/public/settings');
assert.equal(settings.status, 200);
assert.equal(settings.data.store_name, 'FUT BURGER');

const login = await req('/api/auth/login', { method: 'POST', body: { email: 'admin@futburger.com', password: 'futburger123' } });
assert.equal(login.status, 200);
const token = login.data.token;
assert.ok(token);

const unauth = await req('/api/admin/orders');
assert.equal(unauth.status, 401);

const order = await req('/api/public/orders', {
  method: 'POST',
  body: {
    customer_name: 'Teste Automatizado',
    customer_phone: '11999991111',
    fulfillment: 'delivery',
    address: { street: 'Rua Teste', number: '10', neighborhood: 'Centro' },
    payment_method: 'pix',
    notes: 'Pedido de teste',
    items: [{ product_id: 8, quantity: 1 }],
  },
});
assert.equal(order.status, 201, JSON.stringify(order.data));
const code = order.data.order.code;
assert.equal(order.data.order.total_cents, 2999 + Number(settings.data.delivery_fee_cents || 0));

const publicLookup = await req(`/api/public/orders/${code}?phone=1111`);
assert.equal(publicLookup.status, 200);

const badLookup = await req(`/api/public/orders/${code}?phone=0000`);
assert.equal(badLookup.status, 403);

const confirm = await req(`/api/admin/orders/${order.data.order.id}/status`, { method: 'PATCH', token, body: { status: 'confirmed' } });
assert.equal(confirm.status, 200, JSON.stringify(confirm.data));
assert.equal(confirm.data.status, 'confirmed');

const prep = await req(`/api/admin/orders/${order.data.order.id}/status`, { method: 'PATCH', token, body: { status: 'preparing' } });
assert.equal(prep.status, 200);
assert.equal(prep.data.status, 'preparing');

const out = await req(`/api/admin/orders/${order.data.order.id}/status`, { method: 'PATCH', token, body: { status: 'out_for_delivery' } });
assert.equal(out.status, 200);
assert.equal(out.data.status, 'out_for_delivery');

const delivered = await req(`/api/admin/orders/${order.data.order.id}/status`, { method: 'PATCH', token, body: { status: 'delivered' } });
assert.equal(delivered.status, 200);
assert.equal(delivered.data.status, 'delivered');

const report = await req('/api/admin/reports/summary', { token });
assert.equal(report.status, 200);
assert.ok(report.data.totals.orders_count >= 1);

console.log('Smoke test passed: health, cardápio, preços, login, autorização, pedido, consulta, status e relatório.');

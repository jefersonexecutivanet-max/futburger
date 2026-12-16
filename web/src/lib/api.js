export const API_BASE = import.meta.env.VITE_API_BASE || '';

export function formatBRL(cents) {
  return (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export async function api(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Accept': 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Erro na solicitação.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function getToken() { return localStorage.getItem('fb_token') || ''; }
export function setToken(t) { if (t) localStorage.setItem('fb_token', t); else localStorage.removeItem('fb_token'); }
export function getUser() { try { return JSON.parse(localStorage.getItem('fb_user') || 'null'); } catch { return null; } }
export function setUser(u) { if (u) localStorage.setItem('fb_user', JSON.stringify(u)); else localStorage.removeItem('fb_user'); }
export function logout() { setToken(''); setUser(''); }

export const STATUS_LABELS = {
  received: 'Pedido recebido',
  confirmed: 'Pedido confirmado',
  preparing: 'Em preparação',
  out_for_delivery: 'Saiu para entrega',
  delivered: 'Pedido entregue',
  cancelled: 'Pedido cancelado',
};

export const STATUS_SHORT = {
  received: 'Recebido',
  confirmed: 'Confirmado',
  preparing: 'Em preparação',
  out_for_delivery: 'Saiu p/ entrega',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
};

export function statusLabel(s) { return STATUS_LABELS[s] || s; }

export function paymentLabel(id) {
  return ({ pix: 'Pix', cash: 'Dinheiro', credit: 'Cartão de crédito', debit: 'Cartão de débito' })[id] || id;
}

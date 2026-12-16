import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { api, formatBRL, formatDateTime, formatTime, statusLabel, STATUS_SHORT, paymentLabel, getToken } from '../lib/api';
import { useWs } from '../lib/realtime';

const COLUMNS = [
  { key: 'received', label: 'Recebidos', color: '#d4a843' },
  { key: 'confirmed', label: 'Confirmados', color: '#6fda9a' },
  { key: 'preparing', label: 'Em preparação', color: '#f6b26b' },
  { key: 'out_for_delivery', label: 'Saiu p/ entrega', color: '#8fc5ff' },
];

const NEXT = { received: 'confirmed', confirmed: 'preparing', preparing: 'out_for_delivery', out_for_delivery: 'delivered' };
const NEXT_LABEL = { received: 'Confirmar', confirmed: 'Iniciar preparo', preparing: 'Saiu p/ entrega', out_for_delivery: 'Marcar entregue' };

export default function AdminOrders() {
  const token = getToken();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('active'); // active | all | delivered | cancelled
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drivers, setDrivers] = useState([]);

  const load = useCallback(async () => {
    try {
      const qs = filter === 'all' ? '' : filter === 'active' ? '' : `?status=${filter}`;
      const list = await api(`/api/admin/orders${qs}`, { token });
      let filtered = list;
      if (filter === 'active') filtered = list.filter(o => !['delivered','cancelled'].includes(o.status));
      setOrders(filtered);
      if (selected) {
        const fresh = list.find(o => o.id === selected.id);
        if (fresh) setSelected(fresh);
      }
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [filter, token]); // eslint-disable-line

  useEffect(() => { setLoading(true); load(); }, [filter]); // eslint-disable-line
  useEffect(() => { const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  useEffect(() => { api('/api/admin/drivers', { token }).then(setDrivers).catch(() => {}); }, [token]);

  useWs((msg) => {
    if (msg.type === 'order.created' || msg.type === 'order.updated') load();
  }, true);

  async function moveStatus(order, to) {
    setBusy(true); setError('');
    try {
      await api(`/api/admin/orders/${order.id}/status`, { method: 'PATCH', token, body: { status: to } });
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function cancelOrder(order) {
    const reason = window.prompt('Motivo do cancelamento (opcional):') || '';
    if (reason === null) return;
    setBusy(true); setError('');
    try {
      await api(`/api/admin/orders/${order.id}/status`, { method: 'PATCH', token, body: { status: 'cancelled', cancel_reason: reason } });
      await load();
      setSelected(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function assignDriver(orderId, driverId) {
    setBusy(true); setError('');
    try {
      await api(`/api/admin/orders/${orderId}/driver`, { method: 'PATCH', token, body: { driver_id: driverId || null } });
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function printOrder(order) {
    const w = window.open('', '_blank', 'width=420,height=700');
    if (!w) return;
    const items = order.items.map(i => `<tr><td>${i.quantity}x</td><td>${i.product_name}</td><td style="text-align:right">${formatBRL(i.line_total_cents)}</td></tr>`).join('');
    const addr = order.fulfillment === 'delivery'
      ? `<p><strong>Entrega:</strong><br>${order.address_street}, ${order.address_number} - ${order.address_neighborhood}${order.address_complement ? ' ('+order.address_complement+')' : ''}${order.address_reference ? '<br>Ref: '+order.address_reference : ''}</p>`
      : `<p><strong>Retirada no local</strong></p>`;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Comanda ${order.code}</title>
      <style>body{font-family:Arial,sans-serif;padding:16px;color:#111;font-size:13px;max-width:320px;margin:0 auto}
      h1{font-size:20px;margin:0 0 4px;text-align:center} .sub{text-align:center;margin:0 0 12px;font-size:12px}
      hr{border:none;border-top:1px dashed #999;margin:10px 0} table{width:100%;border-collapse:collapse} td{padding:4px 0;vertical-align:top}
      .total{font-size:16px;font-weight:bold} .muted{color:#555}</style></head><body>
      <h1>FUT BURGER</h1><p class="sub">Comanda de pedido</p><hr>
      <p><strong>Pedido:</strong> #${order.code}<br><strong>Data:</strong> ${formatDateTime(order.created_at)}</p>
      <p><strong>Cliente:</strong> ${order.customer_name}<br><strong>Telefone:</strong> ${order.customer_phone}</p>
      ${addr}
      <hr><table>${items}</table><hr>
      <table>
        <tr><td>Subtotal</td><td style="text-align:right">${formatBRL(order.subtotal_cents)}</td></tr>
        <tr><td>Entrega</td><td style="text-align:right">${order.delivery_fee_cents ? formatBRL(order.delivery_fee_cents) : '-'}</td></tr>
        <tr class="total"><td>Total</td><td style="text-align:right">${formatBRL(order.total_cents)}</td></tr>
      </table>
      <p><strong>Pagamento:</strong> ${paymentLabel(order.payment_method)}${order.payment_method === 'cash' && order.change_for_cents ? ' (troco p/ ' + formatBRL(order.change_for_cents) + ')' : ''}</p>
      ${order.notes ? `<p><strong>Obs.:</strong> ${order.notes}</p>` : ''}
      <hr><p class="muted" style="text-align:center">FUT BURGER - Pedido próprio</p>
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  }

  const grouped = useMemo(() => {
    const g = { received:[], confirmed:[], preparing:[], out_for_delivery:[] };
    for (const o of orders) { if (g[o.status]) g[o.status].push(o); }
    return g;
  }, [orders]);

  const showBoard = filter === 'active';

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Pedidos</h1>
          <p>Acompanhe e gerencie os pedidos em tempo real.</p>
        </div>
        <div className="row">
          <select value={filter} onChange={e => setFilter(e.target.value)} style={{width:'auto', minWidth:180}}>
            <option value="active">Ativos (painel)</option>
            <option value="all">Todos</option>
            <option value="delivered">Entregues</option>
            <option value="cancelled">Cancelados</option>
          </select>
          <button className="btn btn-outline btn-sm" onClick={load}>Atualizar</button>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}

      {showBoard ? (
        <div className="orders-board">
          {COLUMNS.map(col => (
            <div className="order-col" key={col.key}>
              <div className="order-col-head">
                <h3><span style={{display:'inline-block', width:8, height:8, borderRadius:99, background:col.color, marginRight:8, verticalAlign:'middle'}}></span>{col.label}</h3>
                <span className="order-col-count">{grouped[col.key].length}</span>
              </div>
              <div className="order-col-body">
                {grouped[col.key].length === 0 && <div style={{padding:'24px 10px', textAlign:'center', color:'#666', fontSize:13}}>Nenhum pedido</div>}
                {grouped[col.key].map(o => (
                  <article className={`order-card ${o.status === 'received' ? 'new' : ''}`} key={o.id} onClick={() => setSelected(o)}>
                    <div className="order-card-top">
                      <span className="order-card-code">#{o.code}</span>
                      <span className="order-card-time">{formatTime(o.created_at)}</span>
                    </div>
                    <div className="order-card-name">{o.customer_name}</div>
                    <div className="order-card-meta">{o.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'} · {paymentLabel(o.payment_method)}</div>
                    <div className="order-card-items">{o.items.slice(0,3).map(i => `${i.quantity}x ${i.product_name}`).join(', ')}{o.items.length > 3 ? '...' : ''}</div>
                    <div className="order-card-foot">
                      <span className="order-card-total">{formatBRL(o.total_cents)}</span>
                      {NEXT[o.status] && (
                        <button className="btn btn-primary btn-sm" style={{padding:'8px 10px', fontSize:10}} disabled={busy}
                          onClick={(e) => { e.stopPropagation(); moveStatus(o, NEXT[o.status]); }}>
                          {NEXT_LABEL[o.status]}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Quando</th><th>Cliente</th><th>Tipo</th><th>Status</th><th>Total</th><th></th></tr></thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td style={{fontWeight:700, color:'var(--gold)'}}>#{o.code}</td>
                    <td className="td-muted">{formatDateTime(o.created_at)}</td>
                    <td>{o.customer_name}<div className="td-muted" style={{fontSize:12}}>{o.customer_phone}</div></td>
                    <td>{o.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'}</td>
                    <td><span className={`status-badge status-${o.status}`} style={{padding:'6px 10px', fontSize:10}}>{STATUS_SHORT[o.status] || o.status}</span></td>
                    <td className="td-price">{formatBRL(o.total_cents)}</td>
                    <td className="td-actions"><button className="btn btn-ghost btn-sm" onClick={() => setSelected(o)}>Ver</button></td>
                  </tr>
                ))}
                {orders.length === 0 && <tr><td colSpan={7} style={{padding:30, textAlign:'center', color:'#888'}}>Nenhum pedido.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-overlay open" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <span className="pill">Pedido</span>
                <h3 style={{marginTop:8}}>#{selected.code}</h3>
                <div className="muted" style={{fontSize:13, marginTop:6}}>{formatDateTime(selected.created_at)}</div>
              </div>
              <div className="row">
                <span className={`status-badge status-${selected.status}`}>{statusLabel(selected.status)}</span>
                <button className="drawer-close" onClick={() => setSelected(null)} aria-label="Fechar">×</button>
              </div>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-block">
                  <h4>Cliente</h4>
                  <p><strong>{selected.customer_name}</strong><br />{selected.customer_phone}</p>
                </div>
                <div className="detail-block">
                  <h4>Entrega</h4>
                  <p>{selected.fulfillment === 'delivery' ? (
                    <>{selected.address_street}, {selected.address_number}<br />{selected.address_neighborhood}{selected.address_complement ? ` - ${selected.address_complement}` : ''}{selected.address_reference ? <><br /><span className="muted">Ref.: {selected.address_reference}</span></> : ''}</>
                  ) : 'Retirada no local'}</p>
                </div>
                <div className="detail-block">
                  <h4>Pagamento</h4>
                  <p>{paymentLabel(selected.payment_method)}{selected.payment_method === 'cash' && selected.change_for_cents ? <><br /><span className="muted">Troco para {formatBRL(selected.change_for_cents)}</span></> : ''}</p>
                </div>
                <div className="detail-block">
                  <h4>Observações</h4>
                  <p>{selected.notes || <span className="muted">Nenhuma</span>}</p>
                </div>
              </div>

              <div className="detail-items">
                <h4 style={{fontSize:11, fontWeight:800, letterSpacing:1.4, textTransform:'uppercase', color:'#9a958d', margin:'0 0 10px'}}>Itens</h4>
                {selected.items.map((it, i) => (
                  <div className="summary-line" key={i}>
                    <span><strong style={{color:'var(--gold)'}}>{it.quantity}x</strong> {it.product_name}</span>
                    <span>{formatBRL(it.line_total_cents)}</span>
                  </div>
                ))}
                <div className="summary-divider" />
                <div className="summary-line muted"><span>Subtotal</span><span>{formatBRL(selected.subtotal_cents)}</span></div>
                <div className="summary-line muted"><span>Entrega</span><span>{selected.delivery_fee_cents ? formatBRL(selected.delivery_fee_cents) : '—'}</span></div>
                <div className="summary-total mt-8"><span>Total</span><span className="value">{formatBRL(selected.total_cents)}</span></div>
              </div>

              {selected.fulfillment === 'delivery' && (
                <div className="mt-24">
                  <label>Entregador</label>
                  <div className="row">
                    <select value={selected.driver_id || ''} onChange={e => assignDriver(selected.id, e.target.value ? Number(e.target.value) : null)} style={{maxWidth:320}}>
                      <option value="">Sem entregador atribuído</option>
                      {drivers.filter(d => d.active).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer" style={{justifyContent:'space-between'}}>
              <div className="row">
                {['received','confirmed','preparing'].includes(selected.status) && (
                  <button className="btn btn-ghost" style={{color:'#f08a87'}} disabled={busy} onClick={() => cancelOrder(selected)}>Cancelar pedido</button>
                )}
              </div>
              <div className="row">
                <button className="btn btn-outline btn-sm" onClick={() => printOrder(selected)}>Imprimir comanda</button>
                {NEXT[selected.status] && (
                  <button className="btn btn-primary" disabled={busy} onClick={() => moveStatus(selected, NEXT[selected.status])}>{NEXT_LABEL[selected.status]}</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

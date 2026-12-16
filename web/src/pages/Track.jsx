import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formatBRL, formatDateTime, formatTime, statusLabel, paymentLabel } from '../lib/api';

const STEPS = [
  { key: 'received', label: 'Pedido recebido' },
  { key: 'confirmed', label: 'Confirmado' },
  { key: 'preparing', label: 'Em preparação' },
  { key: 'out_for_delivery', label: 'Saiu para entrega' },
  { key: 'delivered', label: 'Entregue' },
];

function stepIndex(status) { return STEPS.findIndex(s => s.key === status); }

export default function Track() {
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState(params.get('code') || '');
  const [phone, setPhone] = useState(params.get('phone') || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isNew = params.get('new') === '1';

  async function lookup(c = code, p = phone) {
    const cc = (c || '').trim();
    const pp = (p || '').replace(/\D/g,'');
    if (!cc || pp.length < 4) { setError('Informe o código do pedido e os 4 últimos dígitos do telefone.'); return; }
    setLoading(true); setError('');
    try {
      const res = await api(`/api/public/orders/${encodeURIComponent(cc)}?phone=${encodeURIComponent(pp)}`);
      setOrder(res.order);
      setParams({ code: cc, phone: pp });
    } catch (err) {
      setOrder(null);
      setError(err.message || 'Pedido não encontrado.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.get('code') && params.get('phone')) {
      lookup(params.get('code'), params.get('phone'));
    }
    // eslint-disable-next-line
  }, []);

  // polling for live status
  useEffect(() => {
    if (!order) return;
    if (['delivered','cancelled'].includes(order.status)) return;
    const t = setInterval(() => {
      const cc = params.get('code') || code;
      const pp = params.get('phone') || phone;
      if (cc && pp) api(`/api/public/orders/${encodeURIComponent(cc)}?phone=${encodeURIComponent(pp)}`).then(r => setOrder(r.order)).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [order, params, code, phone]);

  const currentIdx = order ? stepIndex(order.status) : -1;
  const cancelled = order?.status === 'cancelled';

  const timeFor = (key) => {
    const map = { received: order?.created_at, confirmed: order?.confirmed_at, preparing: order?.preparing_at, out_for_delivery: order?.out_for_delivery_at, delivered: order?.delivered_at };
    return formatTime(map[key]);
  };

  return (
    <main className="page-wrap">
      <div className="container track-layout">
        <div className="page-hero-sm">
          <span className="section-kicker">Acompanhamento</span>
          <h1 className="section-title" style={{ marginBottom: 8 }}>Acompanhe seu <span className="gold">pedido</span></h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Consulte o status em tempo real usando o código do pedido e seu telefone.</p>
        </div>

        {isNew && order && (
          <div className="form-success" style={{ marginBottom: 20 }}>
            <strong>Pedido enviado com sucesso!</strong> A FUT BURGER recebeu seu pedido. Guarde o código <strong>{order.code}</strong> para acompanhar.
          </div>
        )}

        <div className="panel">
          <form onSubmit={(e) => { e.preventDefault(); lookup(); }} className="track-search">
            <div className="form-group">
              <label htmlFor="code">Código do pedido</label>
              <input id="code" value={code} onChange={e => setCode(e.target.value)} placeholder="Ex.: 20261216-001" />
            </div>
            <div className="form-group">
              <label htmlFor="phoneTrack">Telefone (4 últimos dígitos ou completo)</label>
              <input id="phoneTrack" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Ex.: 1234" />
            </div>
            <div className="form-group" style={{ flex: '0 0 auto' }}>
              <label style={{ opacity: 0 }}>Buscar</label>
              <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Buscando...' : 'Buscar pedido'}</button>
            </div>
          </form>
          {error && <div className="form-error mt-16" style={{ marginBottom: 0 }}>{error}</div>}
        </div>

        {order && (
          <div className="panel order-status-card">
            <div className="order-top">
              <div>
                <span className="pill">Pedido</span>
                <div className="order-code">#{order.code}</div>
                <div className="order-meta" style={{ marginTop: 8 }}>
                  <div><strong>Cliente:</strong> {order.customer_name}</div>
                  <div><strong>Feito em:</strong> {formatDateTime(order.created_at)}</div>
                  <div><strong>Tipo:</strong> {order.fulfillment === 'delivery' ? 'Entrega' : 'Retirada no local'}</div>
                  <div><strong>Pagamento:</strong> {paymentLabel(order.payment_method)}</div>
                </div>
              </div>
              <div>
                <span className={`status-badge status-${order.status}`}>
                  <span style={{ width: 8, height: 8, borderRadius: 999, background: 'currentColor', display: 'inline-block' }} />
                  {statusLabel(order.status)}
                </span>
              </div>
            </div>

            {cancelled ? (
              <div className="form-error" style={{ marginBottom: 0 }}>
                <strong>Pedido cancelado.</strong> Se precisar de ajuda, fale com a FUT BURGER.
              </div>
            ) : (
              <div className="timeline">
                {STEPS.map((s, idx) => {
                  const done = currentIdx > idx;
                  const current = currentIdx === idx;
                  return (
                    <div className={`timeline-step ${done ? 'done' : ''} ${current ? 'current' : ''}`} key={s.key}>
                      <div className="timeline-dot">{done ? '✓' : idx + 1}</div>
                      <div>
                        <div className="timeline-label">{s.label}</div>
                        <span className="timeline-time">{timeFor(s.key) || '\u00A0'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="track-items">
              <h3 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1.4, textTransform: 'uppercase', color: '#9a958d', margin: '0 0 10px' }}>Itens do pedido</h3>
              {order.items.map((it, i) => (
                <div className="track-item" key={i}>
                  <span>{it.quantity}x {it.product_name}</span>
                  <span style={{ color: '#f0ebe0', whiteSpace: 'nowrap' }}>{formatBRL(it.line_total_cents)}</span>
                </div>
              ))}
              <div className="summary-divider" />
              <div className="summary-line muted"><span>Subtotal</span><span>{formatBRL(order.subtotal_cents)}</span></div>
              <div className="summary-line muted"><span>Entrega</span><span>{order.delivery_fee_cents > 0 ? formatBRL(order.delivery_fee_cents) : '—'}</span></div>
              <div className="summary-total mt-16"><span>Total</span><span className="value">{formatBRL(order.total_cents)}</span></div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

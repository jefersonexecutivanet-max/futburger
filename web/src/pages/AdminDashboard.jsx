import React, { useEffect, useState } from 'react';
import { api, formatBRL, getToken, statusLabel } from '../lib/api';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState('');
  const token = getToken();

  async function load() {
    try {
      const [s, orders] = await Promise.all([
        api('/api/admin/reports/summary', { token }),
        api('/api/admin/orders?limit=8', { token }),
      ]);
      setSummary(s);
      setRecent(orders);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, []); // eslint-disable-line

  const t = summary?.totals || {};

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral da operação da FUT BURGER.</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={load}>Atualizar</button>
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="admin-cards">
        <div className="stat-card">
          <span className="stat-label">Pedidos hoje</span>
          <span className="stat-value">{t.orders_count ?? '—'}</span>
          <div className="stat-meta">Todos os status</div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Faturamento (não cancel.)</span>
          <span className="stat-value gold">{t.revenue_cents != null ? formatBRL(t.revenue_cents) : '—'}</span>
          <div className="stat-meta">Hoje</div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Entregues</span>
          <span className="stat-value green">{t.delivered_count ?? '—'}</span>
          <div className="stat-meta">Hoje</div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Cancelados</span>
          <span className="stat-value" style={{color:'#f08a87'}}>{t.cancelled_count ?? '—'}</span>
          <div className="stat-meta">Hoje</div>
        </div>
      </div>

      <div className="admin-grid-2">
        <div className="panel">
          <h2 className="panel-title">Pedidos recentes</h2>
          <p className="panel-sub">Últimos pedidos recebidos.</p>
          {recent.length === 0 ? (
            <div className="empty-state"><strong>Nenhum pedido ainda.</strong>Os pedidos do site aparecerão aqui.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Código</th><th>Cliente</th><th>Status</th><th>Total</th></tr></thead>
                <tbody>
                  {recent.map(o => (
                    <tr key={o.id}>
                      <td style={{fontWeight:700, color:'var(--gold)'}}>#{o.code}</td>
                      <td>{o.customer_name}<div className="td-muted" style={{fontSize:12}}>{o.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'}</div></td>
                      <td><span className={`status-badge status-${o.status}`} style={{padding:'6px 10px', fontSize:10}}>{statusLabel(o.status)}</span></td>
                      <td className="td-price">{formatBRL(o.total_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <h2 className="panel-title">Mais vendidos</h2>
          <p className="panel-sub">Produtos com maior saída hoje.</p>
          {!summary?.topProducts?.length ? (
            <div className="empty-state"><strong>Sem dados ainda.</strong>Quando houver pedidos, o ranking aparece aqui.</div>
          ) : (
            <div className="summary-lines">
              {summary.topProducts.map((p, i) => (
                <div className="summary-line" key={i}>
                  <span><strong style={{color:'var(--gold)', marginRight:8}}>{i.qty}x</strong>{p.product_name}</span>
                  <span className="td-muted">{formatBRL(p.total_cents)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

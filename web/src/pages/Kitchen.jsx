import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, formatTime, getToken, statusLabel } from '../lib/api';
import { useWs } from '../lib/realtime';

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.36);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.38);
    osc.onended = () => ctx.close();
  } catch {}
}

export default function Kitchen() {
  const token = getToken();
  const [orders, setOrders] = useState([]);
  const [sound, setSound] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seen = useRef(new Set());
  const initialized = useRef(false);

  const load = useCallback(async () => {
    try {
      const list = await api('/api/admin/orders?limit=100', { token });
      const active = list.filter(o => ['received','confirmed','preparing'].includes(o.status));
      if (initialized.current) {
        const fresh = active.filter(o => !seen.current.has(o.id));
        if (fresh.length) { beep(); }
      } else {
        initialized.current = true;
      }
      seen.current = new Set(active.map(o => o.id));
      setOrders(active);
    } catch (e) { setError(e.message); }
  }, [token]);

  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  useEffect(() => {
    api('/api/admin/settings', { token }).then(s => setSound(!!s.sound_enabled)).catch(()=>{});
  }, [token]);

  useWs((msg) => {
    if (msg.type === 'order.created') {
      load();
      if (sound) beep();
    }
    if (msg.type === 'order.updated') load();
  }, true);

  async function move(id, status) {
    setBusy(true); setError('');
    try {
      await api(`/api/admin/orders/${id}/status`, { method:'PATCH', token, body: { status } });
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function printTicket(order) {
    const w = window.open('', '_blank', 'width=360,height=700');
    if (!w) return;
    const rows = order.items.map(i => `<tr><td style="font-weight:bold">${i.quantity}x</td><td>${i.product_name}</td></tr>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Cozinha ${order.code}</title><style>
      body{font-family:monospace;font-size:14px;padding:12px;max-width:300px;margin:0 auto}
      h1{text-align:center;margin:0;font-size:18px} .center{text-align:center} hr{border:none;border-top:1px dashed #000;margin:8px 0}
      td{padding:3px 0;vertical-align:top} .big{font-size:20px;font-weight:bold}
      </style></head><body>
      <h1>FUT BURGER</h1><p class="center">Comanda de cozinha</p><hr>
      <p class="big center">#${order.code}</p>
      <p class="center">${formatTime(order.created_at)}</p><hr>
      <p><strong>${order.customer_name}</strong></p>
      <p>${order.fulfillment === 'delivery' ? 'ENTREGA' : 'RETIRADA'}</p><hr>
      <table>${rows}</table><hr>
      ${order.notes ? `<p><strong>OBS:</strong> ${order.notes}</p><hr>` : ''}
      <p class="center">Total: ${(order.total_cents/100).toFixed(2).replace('.',',')}</p>
      <script>window.onload=()=>window.print();</script></body></html>`);
    w.document.close();
  }

  const received = orders.filter(o => o.status === 'received');
  const preparing = orders.filter(o => o.status === 'preparing');
  const confirmed = orders.filter(o => o.status === 'confirmed');

  return (
    <div className="kitchen-shell">
      <div className="kitchen-top">
        <div>
          <h1 className="kitchen-title">Tela da <span>cozinha</span></h1>
          <p className="kitchen-sub">Pedidos novos recebem destaque. Atualize o status conforme o preparo.</p>
        </div>
        <div className="kitchen-controls">
          <span className="pill">{received.length} novos</span>
          <button className={`btn btn-sm ${sound ? 'btn-green' : 'btn-outline'}`} onClick={() => setSound(v=>!v)}>
            {sound ? 'Som ativado' : 'Som desativado'}
          </button>
          <button className="btn btn-outline btn-sm" onClick={load}>Atualizar</button>
          <a className="btn btn-ghost btn-sm" href="/admin">← Painel</a>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}

      {orders.length === 0 ? (
        <div className="empty-state">
          <strong>Nenhum pedido em preparo no momento.</strong>
          Novos pedidos aparecerão automaticamente nesta tela.
        </div>
      ) : (
        <div className="kitchen-grid">
          {orders.map(o => (
            <article className={`ticket ${o.status === 'received' ? 'is-new' : ''}`} key={o.id}>
              <div className="ticket-head">
                <div>
                  <p className="ticket-code">#{o.code}</p>
                  <span className={`status-badge status-${o.status}`} style={{padding:'5px 9px', fontSize:10, marginTop:6}}>{statusLabel(o.status)}</span>
                </div>
                <div className="ticket-time">{formatTime(o.created_at)}<span>{new Date(o.created_at.replace(' ','T')).toLocaleDateString('pt-BR')}</span></div>
              </div>
              <div className="ticket-customer">{o.customer_name} <span>· {o.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'}</span></div>
              <ul className="ticket-items">
                {o.items.map((it, i) => (
                  <li key={i}>
                    <span className="ticket-qty">{it.quantity}x</span>
                    <span>{it.product_name}</span>
                  </li>
                ))}
              </ul>
              {o.notes && <div className="ticket-notes"><strong>OBSERVAÇÕES:</strong> {o.notes}</div>}
              <div className="ticket-actions">
                {o.status === 'received' && (
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>move(o.id,'confirmed')}>Confirmar</button>
                )}
                {o.status === 'confirmed' && (
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>move(o.id,'preparing')}>Em preparação</button>
                )}
                {o.status === 'preparing' && (
                  <button className="btn btn-green btn-sm" disabled={busy} onClick={()=>move(o.id,'out_for_delivery')}>Pronto</button>
                )}
                <button className="btn btn-outline btn-sm" onClick={()=>printTicket(o)}>Imprimir</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

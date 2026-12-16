import React, { useEffect, useState } from 'react';
import { api, getToken } from '../lib/api';

export default function AdminDrivers() {
  const token = getToken();
  const [drivers, setDrivers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [d, o] = await Promise.all([
        api('/api/admin/drivers', { token }),
        api('/api/admin/orders?status=out_for_delivery', { token }),
      ]);
      setDrivers(d); setOrders(o);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); const t=setInterval(load, 10000); return ()=>clearInterval(t); }, []); // eslint-disable-line

  async function add(e) {
    e.preventDefault(); setError('');
    if (!form.name.trim()) { setError('Informe o nome.'); return; }
    setBusy(true);
    try {
      await api('/api/admin/drivers', { method:'POST', token, body: form });
      setForm({ name:'', phone:'' });
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function toggle(d) {
    try {
      await api(`/api/admin/drivers/${d.id}`, { method:'PUT', token, body: { active: !d.active } });
      await load();
    } catch (e) { setError(e.message); }
  }
  async function assign(orderId, driverId) {
    try {
      await api(`/api/admin/orders/${orderId}/driver`, { method:'PATCH', token, body: { driver_id: driverId || null } });
      await load();
    } catch (e) { setError(e.message); }
  }

  const pending = orders.filter(o => o.status === 'out_for_delivery');

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Entregadores</h1>
          <p>Cadastre entregadores, associe pedidos e acompanhe as entregas em andamento.</p>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}

      <div className="admin-grid-2">
        <div className="panel">
          <h2 className="panel-title">Entregas em andamento</h2>
          <p className="panel-sub">Pedidos que saíram para entrega.</p>
          {pending.length === 0 ? (
            <div className="empty-state"><strong>Nenhuma entrega pendente.</strong>Quando um pedido sair para entrega, aparece aqui.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Pedido</th><th>Cliente</th><th>Entregador</th></tr></thead>
                <tbody>
                  {pending.map(o => (
                    <tr key={o.id}>
                      <td style={{fontWeight:700, color:'var(--gold)'}}>#{o.code}</td>
                      <td>{o.customer_name}<div className="td-muted" style={{fontSize:12}}>{o.address_street}, {o.address_number} - {o.address_neighborhood}</div></td>
                      <td>
                        <select value={o.driver_id || ''} onChange={e=>assign(o.id, e.target.value ? Number(e.target.value) : null)} style={{minWidth:180}}>
                          <option value="">Sem entregador</option>
                          {drivers.filter(d=>d.active).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <h2 className="panel-title">Cadastrar entregador</h2>
          <p className="panel-sub">Equipe de entrega da FUT BURGER.</p>
          <form onSubmit={add}>
            <div className="form-group">
              <label>Nome *</label>
              <input value={form.name} onChange={e=>setForm({...form, name:e.target.value})} placeholder="Nome do entregador" />
            </div>
            <div className="form-group">
              <label>Telefone</label>
              <input value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} placeholder="(00) 00000-0000" />
            </div>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando...' : 'Adicionar'}</button>
          </form>
        </div>
      </div>

      <div className="panel mt-24">
        <h2 className="panel-title">Equipe cadastrada</h2>
        <p className="panel-sub">Ative ou desative entregadores.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Telefone</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {drivers.map(d => (
                <tr key={d.id}>
                  <td style={{fontWeight:700}}>{d.name}</td>
                  <td className="td-muted">{d.phone || '—'}</td>
                  <td>{d.active ? <span className="pill pill-green">Ativo</span> : <span className="pill pill-gray">Inativo</span>}</td>
                  <td className="td-actions"><button className="btn btn-ghost btn-sm" onClick={()=>toggle(d)}>{d.active ? 'Desativar' : 'Ativar'}</button></td>
                </tr>
              ))}
              {drivers.length === 0 && <tr><td colSpan={4} style={{padding:30, textAlign:'center', color:'#888'}}>Nenhum entregador cadastrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

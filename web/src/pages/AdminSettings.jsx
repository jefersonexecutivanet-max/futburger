import React, { useEffect, useState } from 'react';
import { api, getToken } from '../lib/api';

export default function AdminSettings() {
  const token = getToken();
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { api('/api/admin/settings', { token }).then(setS).catch(e=>setError(e.message)); }, [token]);

  function set(key, value) { setS(prev => ({ ...prev, [key]: value })); }
  function setPm(id, patch) {
    setS(prev => ({ ...prev, payment_methods: prev.payment_methods.map(m => m.id === id ? { ...m, ...patch } : m) }));
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setMsg(''); setError('');
    try {
      const payload = { ...s, delivery_fee_cents: Math.round(Number(String(s.delivery_fee_cents_display ?? (s.delivery_fee_cents/100)).replace(/\./g,'').replace(',','.')) * 100) };
      delete payload.delivery_fee_cents_display;
      const res = await api('/api/admin/settings', { method:'PUT', token, body: payload });
      setS(prev => ({ ...prev, ...res, delivery_fee_cents_display: (res.delivery_fee_cents/100).toFixed(2).replace('.',',') }));
      setMsg('Configurações salvas.');
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (!s) return <div><div className="admin-topbar"><div><h1>Configurações</h1><p>Carregando...</p></div></div>{error && <div className="form-error">{error}</div>}</div>;

  const feeDisplay = s.delivery_fee_cents_display ?? (Number(s.delivery_fee_cents||0)/100).toFixed(2).replace('.',',');

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Configurações</h1>
          <p>Defina funcionamento, entrega, pagamento e contatos da FUT BURGER.</p>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      {msg && <div className="form-success">{msg}</div>}

      <form onSubmit={save} style={{display:'flex', flexDirection:'column', gap:20, maxWidth: 980}}>
        <section className="panel">
          <h2 className="panel-title">Loja</h2>
          <p className="panel-sub">Informações exibidas no site.</p>
          <div className="form-grid">
            <div className="form-group">
              <label>Nome da loja</label>
              <input value={s.store_name || ''} onChange={e=>set('store_name', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Telefone</label>
              <input value={s.store_phone || ''} onChange={e=>set('store_phone', e.target.value)} placeholder="(00) 00000-0000" />
            </div>
            <div className="form-group">
              <label>WhatsApp (número com DDD)</label>
              <input value={s.store_whatsapp || ''} onChange={e=>set('store_whatsapp', e.target.value)} placeholder="11999999999" />
              <p className="form-hint">Usado no botão de WhatsApp do site.</p>
            </div>
            <div className="form-group">
              <label>Endereço da loja</label>
              <input value={s.store_address || ''} onChange={e=>set('store_address', e.target.value)} placeholder="Rua, número, bairro" />
            </div>
            <div className="form-group full">
              <label>Frase de destaque</label>
              <input value={s.store_tagline || ''} onChange={e=>set('store_tagline', e.target.value)} />
            </div>
          </div>
        </section>

        <section className="panel">
          <h2 className="panel-title">Entrega e retirada</h2>
          <p className="panel-sub">Controle a disponibilidade e a taxa. A taxa não é inventada: você define aqui.</p>
          <div className="form-grid">
            <div className="form-group">
              <label>Entrega habilitada</label>
              <select value={s.delivery_enabled ? '1':'0'} onChange={e=>set('delivery_enabled', e.target.value === '1')}>
                <option value="1">Sim</option>
                <option value="0">Não</option>
              </select>
            </div>
            <div className="form-group">
              <label>Retirada habilitada</label>
              <select value={s.pickup_enabled ? '1':'0'} onChange={e=>set('pickup_enabled', e.target.value === '1')}>
                <option value="1">Sim</option>
                <option value="0">Não</option>
              </select>
            </div>
            <div className="form-group">
              <label>Taxa de entrega (R$)</label>
              <input value={feeDisplay} onChange={e=>set('delivery_fee_cents_display', e.target.value)} placeholder="0,00" />
              <p className="form-hint">Use 0,00 se não houver taxa.</p>
            </div>
            <div className="form-group">
              <label>Som de novo pedido (cozinha)</label>
              <select value={s.sound_enabled ? '1':'0'} onChange={e=>set('sound_enabled', e.target.value === '1')}>
                <option value="1">Ativado</option>
                <option value="0">Desativado</option>
              </select>
            </div>
          </div>
        </section>

        <section className="panel">
          <h2 className="panel-title">Formas de pagamento</h2>
          <p className="panel-sub">Habilite as formas que a FUT BURGER aceita.</p>
          <div className="radio-group">
            {(s.payment_methods || []).map(m => (
              <label className={`radio-option ${m.enabled ? 'selected' : ''}`} key={m.id}>
                <input type="checkbox" checked={!!m.enabled} onChange={e=>setPm(m.id, { enabled: e.target.checked })} />
                <div>
                  <strong>{m.name}</strong>
                  <span>{m.enabled ? 'Disponível para o cliente' : 'Oculto no checkout'}</span>
                </div>
              </label>
            ))}
          </div>
        </section>

        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando...' : 'Salvar configurações'}</button>
        </div>
      </form>
    </div>
  );
}

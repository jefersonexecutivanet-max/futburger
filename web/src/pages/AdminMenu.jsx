import React, { useEffect, useState } from 'react';
import { api, formatBRL, getToken } from '../lib/api';

const empty = { name: '', description: '', price_cents: 0, image_url: '', category_id: '', active: true, sort_order: 0, ingredients: '' };

export default function AdminMenu() {
  const token = getToken();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null); // object or null
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const [p, c] = await Promise.all([
        api('/api/admin/products', { token }),
        api('/api/admin/categories', { token }),
      ]);
      setProducts(p); setCategories(c);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  function openNew() {
    setEditing({ ...empty, category_id: categories[0]?.id || '' , sort_order: (products.length + 1) });
  }
  function openEdit(p) {
    setEditing({ ...p, price_reais: (p.price_cents/100).toFixed(2).replace('.', ',') });
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      const price_cents = Math.round(Number(String(editing.price_reais ?? (editing.price_cents/100)).replace(/\./g,'').replace(',','.')) * 100);
      const payload = {
        name: editing.name, description: editing.description, ingredients: editing.ingredients || '',
        price_cents, image_url: editing.image_url, active: !!editing.active,
        sort_order: Number(editing.sort_order || 0), category_id: editing.category_id ? Number(editing.category_id) : null,
      };
      if (editing.id) await api(`/api/admin/products/${editing.id}`, { method:'PUT', token, body: payload });
      else await api('/api/admin/products', { method:'POST', token, body: payload });
      setEditing(null);
      await load();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function toggle(p) {
    try {
      await api(`/api/admin/products/${p.id}`, { method:'PUT', token, body: { active: !p.active } });
      await load();
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Cardápio</h1>
          <p>Gerencie produtos, preços e disponibilidade. Os preços exibidos ao cliente vêm do servidor.</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}>Novo produto</button>
      </div>
      {error && <div className="form-error">{error}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Produto</th><th>Categoria</th><th>Preço</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td>
                    <div style={{display:'flex', alignItems:'center', gap:12}}>
                      <img src={p.image_url} alt="" style={{width:52,height:52,objectFit:'cover',borderRadius:10,background:'#222'}} onError={(e)=>{e.currentTarget.style.visibility='hidden';}} />
                      <div>
                        <div style={{fontWeight:700}}>{p.name}</div>
                        <div className="td-muted" style={{fontSize:12}}>{p.description}</div>
                      </div>
                    </div>
                  </td>
                  <td className="td-muted">{p.category_name || '—'}</td>
                  <td className="td-price">{formatBRL(p.price_cents)}</td>
                  <td>{p.active ? <span className="pill pill-green">Ativo</span> : <span className="pill pill-gray">Inativo</span>}</td>
                  <td className="td-actions">
                    <div className="table-actions">
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Editar</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => toggle(p)}>{p.active ? 'Desativar' : 'Ativar'}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && <tr><td colSpan={5} style={{padding:30, textAlign:'center', color:'#888'}}>Nenhum produto cadastrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal-overlay open" onMouseDown={(e)=>{ if(e.target===e.currentTarget) setEditing(null); }}>
          <div className="modal" style={{maxWidth:760}}>
            <div className="modal-header">
              <div>
                <span className="pill">{editing.id ? 'Editar' : 'Novo'}</span>
                <h3 style={{marginTop:8}}>{editing.id ? 'Editar produto' : 'Novo produto'}</h3>
              </div>
              <button className="drawer-close" onClick={() => setEditing(null)}>×</button>
            </div>
            <form onSubmit={save}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-group full">
                    <label>Nome *</label>
                    <input value={editing.name} onChange={e=>setEditing({...editing, name:e.target.value})} required />
                  </div>
                  <div className="form-group full">
                    <label>Descrição (ex.: batata + refrigerante)</label>
                    <input value={editing.description} onChange={e=>setEditing({...editing, description:e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label>Preço (R$) *</label>
                    <input value={editing.price_reais ?? (editing.price_cents/100).toFixed(2).replace('.',',')} onChange={e=>setEditing({...editing, price_reais:e.target.value})} placeholder="59,99" required />
                  </div>
                  <div className="form-group">
                    <label>Categoria</label>
                    <select value={editing.category_id || ''} onChange={e=>setEditing({...editing, category_id:e.target.value})}>
                      <option value="">Sem categoria</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group full">
                    <label>URL da imagem</label>
                    <input value={editing.image_url} onChange={e=>setEditing({...editing, image_url:e.target.value})} placeholder="https://... ou /images/..." />
                    <p className="form-hint">Use uma URL de foto real do produto. Você pode trocar depois pelo painel.</p>
                  </div>
                  <div className="form-group">
                    <label>Ordem</label>
                    <input type="number" value={editing.sort_order} onChange={e=>setEditing({...editing, sort_order:e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select value={editing.active ? '1' : '0'} onChange={e=>setEditing({...editing, active: e.target.value === '1'})}>
                      <option value="1">Ativo</option>
                      <option value="0">Inativo</option>
                    </select>
                  </div>
                  <div className="form-group full">
                    <label>Ingredientes (opcional, para uso interno)</label>
                    <textarea value={editing.ingredients || ''} onChange={e=>setEditing({...editing, ingredients:e.target.value})} placeholder="Preencha quando a administração fornecer os ingredientes." />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={()=>setEditing(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando...' : 'Salvar produto'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { api, getToken, formatDateTime } from '../lib/api';

const empty = { name: '', email: '', password: '', role: 'staff', active: true };

export default function AdminUsers() {
  const token = getToken();
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try { setUsers(await api('/api/admin/users', { token })); }
    catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  async function save(e) {
    e.preventDefault();
    setBusy(true); setError(''); setMsg('');
    try {
      const payload = {
        name: editing.name,
        role: editing.role,
        active: !!editing.active,
        ...(editing.password ? { password: editing.password } : {}),
      };
      if (editing.id) {
        await api(`/api/admin/users/${editing.id}`, { method: 'PUT', token, body: payload });
        setMsg('Usuário atualizado.');
      } else {
        await api('/api/admin/users', { method: 'POST', token, body: { ...payload, email: editing.email, password: editing.password } });
        setMsg('Usuário criado.');
      }
      setEditing(null);
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const roleLabel = (r) => ({ admin: 'Administrador', staff: 'Equipe', kitchen: 'Cozinha' })[r] || r;

  return (
    <div>
      <div className="admin-topbar">
        <div>
          <h1>Usuários e acessos</h1>
          <p>Troque a senha do administrador e crie acessos para a equipe antes de compartilhar o sistema.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ ...empty })}>Novo usuário</button>
      </div>

      {error && <div className="form-error">{error}</div>}
      {msg && <div className="form-success">{msg}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Criado em</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 700 }}>{u.name}</td>
                  <td className="td-muted">{u.email}</td>
                  <td>{roleLabel(u.role)}</td>
                  <td>{u.active ? <span className="pill pill-green">Ativo</span> : <span className="pill pill-gray">Inativo</span>}</td>
                  <td className="td-muted">{formatDateTime(u.created_at)}</td>
                  <td className="td-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ ...u, password: '' })}>Editar / senha</button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: 'center', color: '#888' }}>Nenhum usuário.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal-overlay open" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <div className="modal" style={{ maxWidth: 620 }}>
            <div className="modal-header">
              <div>
                <span className="pill">{editing.id ? 'Editar' : 'Novo'}</span>
                <h3 style={{ marginTop: 8 }}>{editing.id ? editing.name : 'Novo usuário'}</h3>
              </div>
              <button className="drawer-close" onClick={() => setEditing(null)}>×</button>
            </div>
            <form onSubmit={save}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Nome *</label>
                    <input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>E-mail *</label>
                    <input type="email" value={editing.email} onChange={e => setEditing({ ...editing, email: e.target.value })} disabled={!!editing.id} required />
                  </div>
                  <div className="form-group">
                    <label>Perfil *</label>
                    <select value={editing.role} onChange={e => setEditing({ ...editing, role: e.target.value })}>
                      <option value="admin">Administrador</option>
                      <option value="staff">Equipe (pedidos, cardápio, relatórios)</option>
                      <option value="kitchen">Cozinha (somente preparo)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select value={editing.active ? '1' : '0'} onChange={e => setEditing({ ...editing, active: e.target.value === '1' })}>
                      <option value="1">Ativo</option>
                      <option value="0">Inativo</option>
                    </select>
                  </div>
                  <div className="form-group full">
                    <label>{editing.id ? 'Nova senha (deixe em branco para manter)' : 'Senha *'}</label>
                    <input type="password" value={editing.password} onChange={e => setEditing({ ...editing, password: e.target.value })} autoComplete="new-password" required={!editing.id} />
                    <p className="form-hint">Use uma senha longa. Você não pode remover seu próprio acesso de administrador.</p>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

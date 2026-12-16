import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

export default function AdminLogin() {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('admin@futburger.com');
  const [password, setPassword] = useState('futburger123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const from = loc.state?.from || '/admin';

  if (user) {
    nav(from, { replace: true });
  }

  async function submit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(email.trim(), password);
      nav(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Falha no login.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3v18M3 12h18" opacity=".35"/><path d="M7 4.5c1.5 1 2.5 3 2.5 5 0 3-1.5 4.5-2.5 7 1.5-1 2.5-3 2.5-5 0-3-1.5-4.5-2.5-7Z" fill="currentColor" stroke="none"/><path d="M17 4.5c-1.5 1-2.5 3-2.5 5 0 3 1.5 4.5 2.5 7-1.5-1-2.5-3-2.5-5 0-3 1.5-4.5 2.5-7Z" fill="currentColor" stroke="none"/></svg>
          </div>
        </div>
        <h1>Área da equipe</h1>
        <p className="login-sub">Acesse o painel da FUT BURGER para gerenciar pedidos, cardápio e operação.</p>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="email">E-mail</label>
            <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
          </div>
          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
        </form>
        <p className="form-hint" style={{ textAlign: 'center', marginTop: 18, marginBottom: 0 }}>
          Primeiro acesso padrão: <span style={{color:'#ccc'}}>admin@futburger.com</span> / <span style={{color:'#ccc'}}>futburger123</span>
        </p>
        <p style={{ textAlign: 'center', marginTop: 16, marginBottom: 0 }}>
          <a href="/" style={{ color: '#9a958d', fontSize: 13 }}>← Voltar para o site</a>
        </p>
      </div>
    </main>
  );
}

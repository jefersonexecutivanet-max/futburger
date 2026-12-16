import React from 'react';
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

export default function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const loc = useLocation();

  if (loading) return <div className="login-wrap"><div className="muted">Carregando...</div></div>;
  if (!user) return <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />;

  const isAdmin = user.role === 'admin';
  const isStaff = user.role === 'admin' || user.role === 'staff';

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3v18M3 12h18" opacity=".35"/></svg>
            </span>
            <div>
              <div className="admin-brand-title">Fut <span>Burger</span></div>
              <span className="admin-badge">Painel da operação</span>
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          <NavLink to="/admin" end><span className="nav-icon">▣</span>Dashboard</NavLink>
          <NavLink to="/admin/pedidos"><span className="nav-icon">☰</span>Pedidos</NavLink>
          {isStaff && <NavLink to="/admin/cardapio"><span className="nav-icon">🍔</span>Cardápio</NavLink>}
          {isAdmin && <NavLink to="/admin/entregadores"><span className="nav-icon">◉</span>Entregadores</NavLink>}
          {isAdmin && <NavLink to="/admin/usuarios"><span className="nav-icon">♙</span>Usuários e acessos</NavLink>}
          {isAdmin && <NavLink to="/admin/config"><span className="nav-icon">⚙</span>Configurações</NavLink>}
          <NavLink to="/admin/cozinha"><span className="nav-icon">▦</span>Tela da cozinha</NavLink>
          <a href="/" target="_blank" rel="noreferrer"><span className="nav-icon">↗</span>Ver site</a>
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-user">
            <strong>{user.name}</strong>
            <span>{user.email} · {user.role === 'admin' ? 'Administrador' : user.role === 'kitchen' ? 'Cozinha' : 'Equipe'}</span>
          </div>
          <button className="btn btn-ghost" style={{width:'100%', justifyContent:'flex-start'}} onClick={() => { logout(); window.location.href = '/admin/login'; }}>Sair</button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}

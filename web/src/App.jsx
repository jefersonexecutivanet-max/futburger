import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { CartProvider } from './lib/cart.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { api } from './lib/api';
import { Header, Footer, CartDrawer } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Checkout from './pages/Checkout.jsx';
import Track from './pages/Track.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminLayout from './pages/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminOrders from './pages/AdminOrders.jsx';
import AdminMenu from './pages/AdminMenu.jsx';
import AdminSettings from './pages/AdminSettings.jsx';
import AdminDrivers from './pages/AdminDrivers.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import Kitchen from './pages/Kitchen.jsx';
import { useAuth } from './lib/auth.jsx';

function ScrollToHash() {
  const loc = useLocation();
  useEffect(() => {
    if (loc.pathname === '/' && loc.hash) {
      const el = document.querySelector(loc.hash);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  }, [loc]);
  return null;
}

function KitchenRoute() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="login-wrap"><div className="muted">Carregando...</div></div>;
  if (!user) return <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />;
  return <Kitchen />;
}

function PublicLayout({ children, settings }) {
  return (
    <>
      <Header />
      {children}
      <Footer settings={settings} />
      <CartDrawer />
    </>
  );
}

function AppRoutes() {
  const [settings, setSettings] = useState(null);
  useEffect(() => { api('/api/public/settings').then(setSettings).catch(()=>{}); }, []);
  const loc = useLocation();
  const isAdmin = loc.pathname.startsWith('/admin') && !loc.pathname.startsWith('/admin/login');

  return (
    <>
      <ScrollToHash />
      <Routes>
        <Route path="/" element={<PublicLayout settings={settings}><Home settings={settings} /></PublicLayout>} />
        <Route path="/checkout" element={<PublicLayout settings={settings}><Checkout settings={settings} /></PublicLayout>} />
        <Route path="/acompanhar" element={<PublicLayout settings={settings}><Track /></PublicLayout>} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="pedidos" element={<AdminOrders />} />
          <Route path="cardapio" element={<AdminMenu />} />
          <Route path="config" element={<AdminSettings />} />
          <Route path="entregadores" element={<AdminDrivers />} />
          <Route path="usuarios" element={<AdminUsers />} />
        </Route>
        <Route path="/admin/cozinha" element={<KitchenRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </CartProvider>
    </BrowserRouter>
  );
}

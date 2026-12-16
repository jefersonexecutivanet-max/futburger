import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, getUser, setToken, setUser, logout as doLogout } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(getUser());
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    const token = getToken();
    if (!token) { setLoading(false); return; }
    api('/api/auth/me', { token })
      .then(d => { setUser(d.user); setUserState(d.user); })
      .catch(() => { doLogout(); setUserState(null); })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const d = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    setToken(d.token); setUser(d.user); setUserState(d.user);
    return d.user;
  }
  function logout() { doLogout(); setUserState(null); }

  return <AuthCtx.Provider value={{ user, loading, login, logout, token: getToken() }}>{children}</AuthCtx.Provider>;
}

export function useAuth() { return useContext(AuthCtx); }

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db, logAudit } from './db.js';
import { JWT_SECRET } from './config.js';

export { JWT_SECRET };
const TOKEN_TTL = '12h';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Não autenticado.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id,name,email,role,active FROM users WHERE id=?').get(payload.sub);
    if (!user || !user.active) return res.status(401).json({ error: 'Sessão inválida.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Sessão inválida.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Sem permissão.' });
    }
    next();
  };
}

export function loginHandler(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Informe e-mail e senha.' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
  if (!user || !user.active) return res.status(401).json({ error: 'Credenciais inválidas.' });
  const ok = bcrypt.compareSync(String(password), user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Credenciais inválidas.' });
  logAudit({ userId: user.id, action: 'login', entity: 'user', entityId: user.id });
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}

export function meHandler(req, res) {
  const { id, name, email, role } = req.user;
  res.json({ user: { id, name, email, role } });
}

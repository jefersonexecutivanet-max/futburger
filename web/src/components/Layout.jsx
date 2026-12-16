import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../lib/cart.jsx';
import { formatBRL } from '../lib/api';

export function Brand({ compact = false }) {
  return (
    <span className="brand-mark-wrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
      <span className="brand-mark" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3v18M3 12h18" opacity=".35"/>
          <path d="M7 4.5c1.5 1 2.5 3 2.5 5 0 3-1.5 4.5-2.5 7 1.5-1 2.5-3 2.5-5 0-3-1.5-4.5-2.5-7Z" fill="currentColor" stroke="none"/>
          <path d="M17 4.5c-1.5 1-2.5 3-2.5 5 0 3 1.5 4.5 2.5 7-1.5-1-2.5-3-2.5-5 0-3 1.5-4.5 2.5-7Z" fill="currentColor" stroke="none"/>
          <circle cx="12" cy="12" r="8.5"/>
        </svg>
      </span>
      {!compact && (
        <span>
          <span className="brand-name">Fut <span>Burger</span></span>
          <span className="brand-sub">Delivery &amp; Grill</span>
        </span>
      )}
    </span>
  );
}

export function Header({ variant = 'public' }) {
  const cart = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="site-header" style={scrolled ? { background: 'rgba(8,8,8,0.96)' } : undefined}>
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="FUT BURGER início" onClick={() => setMenuOpen(false)}>
          <Brand />
        </Link>

        <button className="mobile-toggle" aria-label="Abrir menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>
          <span /><span /><span />
        </button>

        <nav className={`main-nav ${menuOpen ? 'open' : ''}`}>
          <a href="/#cardapio" onClick={() => setMenuOpen(false)}>Cardápio</a>
          <a href="/#como-funciona" onClick={() => setMenuOpen(false)}>Como funciona</a>
          <NavLink to="/acompanhar" onClick={() => setMenuOpen(false)}>Acompanhar pedido</NavLink>
        </nav>

        <div className="header-actions">
          <button className="cart-trigger" onClick={() => cart.openCart()} aria-label="Abrir carrinho">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8Z"/></svg>
            <span className="cart-label">Carrinho</span>
            {cart.count > 0 && <span className="cart-count">{cart.count}</span>}
          </button>
          <a className="btn btn-primary btn-sm btn-header-cta" href="/#cardapio">Pedir agora</a>
        </div>
      </div>
    </header>
  );
}

export function Footer({ settings }) {
  const wa = (settings?.store_whatsapp || '').replace(/\D/g,'');
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="brand" style={{gap:14}}>
              <Brand />
            </div>
            <p>Hamburgueria temática de futebol com delivery próprio. Você pede direto para a FUT BURGER, sem intermediários.</p>
          </div>
          <div className="footer-col">
            <h4>Cardápio</h4>
            <ul>
              <li><a href="/#cardapio">Combos oficiais</a></li>
              <li><Link to="/acompanhar">Acompanhar pedido</Link></li>
              <li><a href="/#como-funciona">Como pedir</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Contato</h4>
            <ul>
              {settings?.store_phone && <li>Telefone: {settings.store_phone}</li>}
              {wa && <li><a href={`https://wa.me/55${wa}`} target="_blank" rel="noreferrer">WhatsApp</a></li>}
              {settings?.store_address && <li>{settings.store_address}</li>}
              {!settings?.store_phone && !wa && <li className="muted">Configure telefone/WhatsApp no painel.</li>}
            </ul>
          </div>
          <div className="footer-col">
            <h4>Atendimento</h4>
            <ul>
              <li>Peça pelo site e acompanhe em tempo real.</li>
              <li>Retirada ou entrega (conforme disponibilidade).</li>
              <li><Link to="/admin" style={{color:'#8d8880'}}>Área da equipe</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} FUT BURGER. Todos os direitos reservados.</span>
          <span>Delivery próprio da FUT BURGER.</span>
        </div>
      </div>
    </footer>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const { open, closeCart, items, inc, dec, remove, subtotal } = cart;
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') closeCart(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeCart]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);

  return (
    <>
      <div className={`drawer-overlay ${open ? 'open' : ''}`} onClick={closeCart} aria-hidden="true" />
      <aside className={`drawer ${open ? 'open' : ''}`} aria-label="Carrinho" aria-hidden={!open}>
        <div className="drawer-header">
          <h3>Seu pedido</h3>
          <button className="drawer-close" onClick={closeCart} aria-label="Fechar carrinho">×</button>
        </div>
        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">
                <svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8Z"/></svg>
              </div>
              <p><strong style={{color:'#ddd', display:'block', marginBottom:6}}>Seu carrinho está vazio</strong>Escolha um combo e entre em campo.</p>
              <a href="/#cardapio" className="btn btn-primary" onClick={closeCart}>Ver cardápio</a>
            </div>
          ) : items.map(item => (
            <div className="cart-line" key={item.product_id}>
              <img className="cart-line-img" src={item.image_url || 'https://images.unsplash.com/photo-1550547660-d9450f859349?q=80&w=300&auto=format&fit=crop'} alt="" />
              <div className="cart-line-body">
                <p className="cart-line-name">{item.name}</p>
                <div className="cart-line-price">{formatBRL(item.price_cents)}</div>
                <div className="row">
                  <div className="qty-control" aria-label={`Quantidade de ${item.name}`}>
                    <button className="qty-btn" onClick={() => dec(item.product_id)} aria-label="Diminuir">−</button>
                    <span className="qty-val">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => inc(item.product_id)} aria-label="Aumentar">+</button>
                  </div>
                  <button className="cart-line-remove" onClick={() => remove(item.product_id)}>Remover</button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="cart-totals">
              <div className="cart-totals-row"><span>Subtotal</span><span>{formatBRL(subtotal)}</span></div>
              <div className="cart-totals-row total"><span>Total</span><span>{formatBRL(subtotal)}</span></div>
            </div>
            <p className="form-hint" style={{marginTop:0, marginBottom:14}}>A taxa de entrega, quando houver, é calculada na finalização.</p>
            <Link to="/checkout" className="btn btn-primary btn-block" onClick={closeCart}>Finalizar pedido</Link>
          </div>
        )}
      </aside>
    </>
  );
}

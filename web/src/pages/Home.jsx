import React, { useEffect, useState } from 'react';
import { api, formatBRL } from '../lib/api';
import { useCart } from '../lib/cart.jsx';

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1553979459-d2229ba7433b?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1571091718767-18b5b1457add?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1550547660-d9450f859349?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1606755962773-d324e0a13086?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1520072959219-c595dc870360?q=80&w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1596662951482-0c4ba74a6df6?q=80&w=900&auto=format&fit=crop',
];

function comboLabel(name) {
  const m = String(name).match(/COMBO\s*(\d+)/i);
  return m ? `Combo ${m[1]}` : 'Combo';
}

function IconClock() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></svg>;
}
function IconMoto() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="7" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M10 17h5l2-5h-5l-1.5-3H7M12 12l-1 2"/></svg>;
}
function IconBurger() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 11a8 8 0 0 1 16 0H4ZM3 14h18M5 17h14"/></svg>;
}
function IconShield() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m12 3 7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3Z"/><path d="m9 12 2 2 4-5"/></svg>;
}

export default function Home({ settings }) {
  const cart = useCart();
  const [data, setData] = useState({ categories: [], products: [] });
  const [activeCat, setActiveCat] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api('/api/public/menu')
      .then(d => { if (alive) setData(d); })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const categories = data.categories || [];
  const products = (data.products || []).filter(p => activeCat === 'all' ? true : p.category_id === activeCat);
  const wa = (settings?.store_whatsapp || '').replace(/\D/g,'');
  const deliveryFee = Number(settings?.delivery_fee_cents || 0);

  return (
    <main>
      <section className="hero" id="inicio">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-pitch-lines" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker">Delivery próprio</span>
            <h1>
              <span className="line">Escolha seu</span>
              <span className="line gold">combo</span>
              <span className="line outline">e entre em campo!</span>
            </h1>
            <p className="hero-lead">
              O sabor campeão da FUT BURGER chega até você. Peça direto pelo nosso site, acompanhe seu pedido e receba em casa com a qualidade de quem joga pra ganhar.
            </p>
            <div className="hero-cta">
              <a className="btn btn-primary" href="#cardapio">Fazer meu pedido</a>
              {wa ? (
                <a className="btn btn-outline" href={`https://wa.me/55${wa}`} target="_blank" rel="noreferrer">Falar no WhatsApp</a>
              ) : (
                <a className="btn btn-outline" href="#cardapio">Ver combos</a>
              )}
            </div>
            <div className="hero-badges">
              <div className="hero-badge">
                <span className="hero-badge-icon"><IconBurger /></span>
                <div><strong>Combos de respeito</strong><span>Monte sua jogada perfeita</span></div>
              </div>
              <div className="hero-badge">
                <span className="hero-badge-icon green"><IconMoto /></span>
                <div><strong>Pedido direto</strong><span>Sem marketplace, sem comissão</span></div>
              </div>
            </div>
          </div>
          <div className="hero-side">
            <div className="hero-scoreboard">
              <span className="scoreboard-label">Placar da fome</span>
              <div className="scoreboard-teams">
                <span className="scoreboard-team">Você</span>
                <div className="scoreboard-score">3 × 0</div>
                <span className="scoreboard-team">Fome</span>
              </div>
              <p className="scoreboard-note"><strong>FUT BURGER</strong> em campo.<br />Peça agora e vire o jogo.</p>
            </div>
          </div>
        </div>
      </section>

      <div className="info-strip">
        <div className="info-strip-inner">
          <div className="info-strip-item">
            <span className="info-strip-icon"><IconBurger /></span>
            <div><strong>Cardápio oficial</strong><span>Combos montados para o jogo</span></div>
          </div>
          <div className="info-strip-item">
            <span className="info-strip-icon"><IconMoto /></span>
            <div><strong>{settings?.delivery_enabled ? 'Entrega disponível' : 'Consulte disponibilidade'}</strong><span>{deliveryFee > 0 ? `Taxa: ${formatBRL(deliveryFee)}` : 'Taxa configurada pela loja'}</span></div>
          </div>
          <div className="info-strip-item">
            <span className="info-strip-icon"><IconClock /></span>
            <div><strong>Pedido em tempo real</strong><span>Acompanhe do recebimento à entrega</span></div>
          </div>
          <div className="info-strip-item">
            <span className="info-strip-icon"><IconShield /></span>
            <div><strong>Compra direta</strong><span>Você fala com a FUT BURGER</span></div>
          </div>
        </div>
      </div>

      <section className="menu-section" id="cardapio">
        <div className="container">
          <div className="menu-header">
            <div>
              <span className="section-kicker">Cardápio</span>
              <h2 className="section-title">Nossos <span className="gold">combos</span></h2>
              <p className="section-sub">Escolha a escalação perfeita para matar sua fome. Combos completos, do jeito que a torcida gosta.</p>
            </div>
          </div>

          {categories.length > 1 && (
            <div className="category-tabs">
              <button className={`cat-tab ${activeCat === 'all' ? 'active' : ''}`} onClick={() => setActiveCat('all')}>Todos</button>
              {categories.map(c => (
                <button key={c.id} className={`cat-tab ${activeCat === c.id ? 'active' : ''}`} onClick={() => setActiveCat(c.id)}>{c.name}</button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="empty-state"><strong>Carregando cardápio...</strong>Preparando a escalação.</div>
          ) : products.length === 0 ? (
            <div className="empty-state"><strong>Nenhum produto disponível no momento.</strong>Volte em instantes.</div>
          ) : (
            <div className="menu-grid">
              {products.map((p, idx) => (
                <article className="product-card" key={p.id}>
                  <div className="product-media">
                    <span className="product-badge">{comboLabel(p.name)}</span>
                    <img
                      src={p.image_url || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]}
                      alt={p.name}
                      loading="lazy"
                      onError={(e) => { e.currentTarget.src = FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]; }}
                    />
                  </div>
                  <div className="product-body">
                    <h3 className="product-name">{p.name}</h3>
                    <p className="product-desc">{p.description}</p>
                    <div className="product-footer">
                      <div className="product-price"><small>R$</small>{(p.price_cents / 100).toFixed(2).replace('.', ',')}</div>
                      <button className="btn-add" onClick={() => cart.addItem(p)}>Adicionar</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="about-section" id="como-funciona">
        <div className="container">
          <div className="about-grid">
            <div className="about-visual">
              <img src="https://images.unsplash.com/photo-1550547660-d9450f859349?q=80&w=1200&auto=format&fit=crop" alt="Hambúrguer artesanal com batatas" loading="lazy" />
              <div className="about-visual-overlay" />
              <div className="about-visual-badge">
                <strong>FUT BURGER</strong>
                <span>Sabor de campeonato, direto pra você.</span>
              </div>
            </div>
            <div>
              <span className="section-kicker">Como funciona</span>
              <h2 className="section-title">Pedir é <span className="gold">jogada rápida</span></h2>
              <p className="section-sub">Sem complicação: você escolhe, confirma e acompanha. O pedido vai direto para a equipe da FUT BURGER.</p>
              <ol className="steps">
                <li className="step">
                  <span className="step-num">1</span>
                  <div><strong>Escolha seu combo</strong><p>Monte o pedido no cardápio com os combos oficiais da FUT BURGER.</p></div>
                </li>
                <li className="step">
                  <span className="step-num">2</span>
                  <div><strong>Finalize em poucos cliques</strong><p>Informe seus dados, endereço (se for entrega) e a forma de pagamento.</p></div>
                </li>
                <li className="step">
                  <span className="step-num">3</span>
                  <div><strong>Acompanhe em tempo real</strong><p>Veja quando o pedido foi recebido, confirmado, preparado e saiu para entrega.</p></div>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container">
          <div className="cta-band-inner">
            <div>
              <h2>Pronto para o <span className="gold">primeiro tempo?</span></h2>
              <p>Seu combo campeão está a poucos cliques de distância.</p>
            </div>
            <div className="cta-band-actions">
              <a href="#cardapio" className="btn btn-primary">Ver cardápio</a>
              {wa && <a href={`https://wa.me/55${wa}`} target="_blank" rel="noreferrer" className="btn btn-green">Chamar no WhatsApp</a>}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

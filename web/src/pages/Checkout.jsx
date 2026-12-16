import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, formatBRL, paymentLabel } from '../lib/api';
import { useCart } from '../lib/cart.jsx';

export default function Checkout({ settings }) {
  const cart = useCart();
  const nav = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    fulfillment: 'delivery',
    street: '',
    number: '',
    neighborhood: '',
    complement: '',
    reference: '',
    payment_method: 'pix',
    change_for: '',
    notes: '',
  });

  useEffect(() => {
    if (!settings) return;
    const methods = (settings.payment_methods || []).filter(m => m.enabled);
    if (methods.length && !methods.find(m => m.id === form.payment_method)) {
      setForm(f => ({ ...f, payment_method: methods[0].id }));
    }
    if (settings.delivery_enabled === false && form.fulfillment === 'delivery') {
      setForm(f => ({ ...f, fulfillment: 'pickup' }));
    }
  }, [settings]); // eslint-disable-line

  const deliveryFee = form.fulfillment === 'delivery' ? Number(settings?.delivery_fee_cents || 0) : 0;
  const total = cart.subtotal + deliveryFee;
  const enabledMethods = (settings?.payment_methods || []).filter(m => m.enabled);
  const canDeliver = settings?.delivery_enabled !== false;
  const canPickup = settings?.pickup_enabled !== false;

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (cart.items.length === 0) { setError('Seu carrinho está vazio.'); return; }
    if (form.customer_name.trim().length < 2) { setError('Informe seu nome.'); return; }
    const phoneDigits = form.customer_phone.replace(/\D/g, '');
    if (phoneDigits.length < 8) { setError('Informe um telefone válido (com DDD).'); return; }
    if (form.fulfillment === 'delivery') {
      if (!form.street.trim() || !form.number.trim() || !form.neighborhood.trim()) { setError('Informe rua, número e bairro para entrega.'); return; }
    }
    if (!form.payment_method) { setError('Selecione a forma de pagamento.'); return; }
    let change_for_cents = null;
    if (form.payment_method === 'cash' && form.change_for.trim() !== '') {
      const raw = form.change_for.replace(/\./g,'').replace(',','.');
      const val = Math.round(Number(raw) * 100);
      if (!Number.isFinite(val) || val < total) { setError('O valor para troco deve ser maior ou igual ao total.'); return; }
      change_for_cents = val;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_name: form.customer_name.trim(),
        customer_phone: phoneDigits,
        fulfillment: form.fulfillment,
        address: {
          street: form.street.trim(),
          number: form.number.trim(),
          neighborhood: form.neighborhood.trim(),
          complement: form.complement.trim(),
          reference: form.reference.trim(),
        },
        payment_method: form.payment_method,
        change_for_cents,
        notes: form.notes.trim(),
        items: cart.items.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
      };
      const res = await api('/api/public/orders', { method: 'POST', body: payload });
      cart.clear();
      const tail = phoneDigits.slice(-4);
      nav(`/acompanhar?code=${encodeURIComponent(res.order.code)}&phone=${encodeURIComponent(tail)}&new=1`);
    } catch (err) {
      setError(err.message || 'Não foi possível enviar o pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-wrap">
      <div className="container">
        <div className="page-hero-sm">
          <span className="section-kicker">Finalizar pedido</span>
          <h1 className="section-title" style={{ marginBottom: 8 }}>Quase em <span className="gold">campo</span></h1>
          <p className="section-sub" style={{ marginBottom: 0 }}>Confira seus dados e envie o pedido direto para a FUT BURGER.</p>
        </div>

        {cart.items.length === 0 ? (
          <div className="panel" style={{ maxWidth: 720 }}>
            <h2 className="panel-title">Seu carrinho está vazio</h2>
            <p className="panel-sub">Adicione um combo para finalizar o pedido.</p>
            <a className="btn btn-primary" href="/#cardapio">Ver cardápio</a>
          </div>
        ) : (
          <form className="checkout-layout" onSubmit={submit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="panel">
                <h2 className="panel-title">Seus dados</h2>
                <p className="panel-sub">Usamos essas informações para confirmar e entregar seu pedido.</p>
                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="name">Nome *</label>
                    <input id="name" value={form.customer_name} onChange={e => set('customer_name', e.target.value)} placeholder="Seu nome" required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="phone">Telefone / WhatsApp *</label>
                    <input id="phone" value={form.customer_phone} onChange={e => set('customer_phone', e.target.value)} placeholder="(00) 00000-0000" required />
                  </div>
                </div>
              </section>

              <section className="panel">
                <h2 className="panel-title">Entrega ou retirada</h2>
                <p className="panel-sub">Escolha como você quer receber seu pedido.</p>
                <div className="option-cards">
                  <label className={`radio-option ${form.fulfillment === 'delivery' ? 'selected' : ''}`}>
                    <input type="radio" name="fulfillment" checked={form.fulfillment === 'delivery'} onChange={() => set('fulfillment','delivery')} disabled={!canDeliver} />
                    <div>
                      <strong>Entrega</strong>
                      <span>{canDeliver ? (deliveryFee > 0 ? `Taxa: ${formatBRL(deliveryFee)}` : 'Taxa definida pela loja') : 'Indisponível no momento'}</span>
                    </div>
                  </label>
                  <label className={`radio-option ${form.fulfillment === 'pickup' ? 'selected' : ''}`}>
                    <input type="radio" name="fulfillment" checked={form.fulfillment === 'pickup'} onChange={() => set('fulfillment','pickup')} disabled={!canPickup} />
                    <div>
                      <strong>Retirar no local</strong>
                      <span>{canPickup ? 'Sem taxa de entrega' : 'Indisponível no momento'}</span>
                    </div>
                  </label>
                </div>

                {form.fulfillment === 'delivery' && (
                  <div className="form-grid mt-16">
                    <div className="form-group full">
                      <label htmlFor="street">Rua / Avenida *</label>
                      <input id="street" value={form.street} onChange={e => set('street', e.target.value)} placeholder="Nome da rua" />
                    </div>
                    <div className="form-group">
                      <label htmlFor="number">Número *</label>
                      <input id="number" value={form.number} onChange={e => set('number', e.target.value)} placeholder="123" />
                    </div>
                    <div className="form-group">
                      <label htmlFor="neighborhood">Bairro *</label>
                      <input id="neighborhood" value={form.neighborhood} onChange={e => set('neighborhood', e.target.value)} placeholder="Seu bairro" />
                    </div>
                    <div className="form-group">
                      <label htmlFor="complement">Complemento</label>
                      <input id="complement" value={form.complement} onChange={e => set('complement', e.target.value)} placeholder="Apto, bloco, casa..." />
                    </div>
                    <div className="form-group">
                      <label htmlFor="reference">Referência</label>
                      <input id="reference" value={form.reference} onChange={e => set('reference', e.target.value)} placeholder="Ponto de referência" />
                    </div>
                  </div>
                )}
              </section>

              <section className="panel">
                <h2 className="panel-title">Pagamento</h2>
                <p className="panel-sub">O pagamento é combinado/realizado no atendimento conforme a forma escolhida.</p>
                <div className="radio-group">
                  {enabledMethods.map(m => (
                    <label key={m.id} className={`radio-option ${form.payment_method === m.id ? 'selected' : ''}`}>
                      <input type="radio" name="payment" checked={form.payment_method === m.id} onChange={() => set('payment_method', m.id)} />
                      <div><strong>{m.name || paymentLabel(m.id)}</strong></div>
                    </label>
                  ))}
                  {enabledMethods.length === 0 && <p className="muted">Nenhuma forma de pagamento habilitada. Configure no painel.</p>}
                </div>
                {form.payment_method === 'cash' && (
                  <div className="form-group mt-16" style={{ maxWidth: 280 }}>
                    <label htmlFor="change">Troco para (opcional)</label>
                    <input id="change" value={form.change_for} onChange={e => set('change_for', e.target.value)} placeholder="Ex.: 100,00" />
                    <p className="form-hint">Informe se precisar de troco.</p>
                  </div>
                )}
              </section>

              <section className="panel">
                <h2 className="panel-title">Observações</h2>
                <p className="panel-sub">Algum detalhe importante para a cozinha ou entrega?</p>
                <textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Ex.: tirar cebola, tocar campainha, etc." maxLength={500} />
              </section>
            </div>

            <div style={{ position: 'sticky', top: 98 }}>
              <section className="panel">
                <h2 className="panel-title">Resumo do pedido</h2>
                <p className="panel-sub">Confira os itens antes de enviar.</p>
                <div className="summary-lines">
                  {cart.items.map(item => (
                    <div className="summary-line" key={item.product_id}>
                      <span>{item.quantity}x {item.name}</span>
                      <span style={{ whiteSpace: 'nowrap' }}>{formatBRL(item.quantity * item.price_cents)}</span>
                    </div>
                  ))}
                </div>
                <div className="summary-divider" />
                <div className="summary-lines">
                  <div className="summary-line muted"><span>Subtotal</span><span>{formatBRL(cart.subtotal)}</span></div>
                  <div className="summary-line muted"><span>Entrega</span><span>{deliveryFee > 0 ? formatBRL(deliveryFee) : (form.fulfillment === 'delivery' ? 'A combinar/Grátis' : 'Retirada')}</span></div>
                </div>
                <div className="summary-divider" />
                <div className="summary-total">
                  <span>Total</span>
                  <span className="value">{formatBRL(total)}</span>
                </div>

                {settings?.is_open_now === false && (
                  <div className="form-error mt-16" role="alert">A FUT BURGER está fechada no momento. Você pode montar o pedido, mas só poderá enviá-lo no horário de funcionamento.</div>
                )}
                {error && <div className="form-error mt-16" role="alert">{error}</div>}

                <button type="submit" className="btn btn-primary btn-block mt-16" disabled={submitting || enabledMethods.length === 0 || settings?.is_open_now === false}>
                  {submitting ? 'Enviando pedido...' : 'Confirmar pedido'}
                </button>
                <p className="form-hint" style={{ marginBottom: 0, marginTop: 14, textAlign: 'center' }}>
                  Ao confirmar, o pedido é enviado para a equipe da FUT BURGER.
                </p>
              </section>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

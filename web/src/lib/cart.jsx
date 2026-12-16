import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartCtx = createContext(null);
const CART_KEY = 'fb_cart';

function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [open, setOpen] = useState(false);

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(items)); }, [items]);

  const api = useMemo(() => ({
    items,
    open,
    openCart: () => setOpen(true),
    closeCart: () => setOpen(false),
    toggleCart: () => setOpen(v => !v),
    addItem(product, qty = 1) {
      setItems(prev => {
        const found = prev.find(i => i.product_id === product.id);
        if (found) return prev.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + qty } : i);
        return [...prev, {
          product_id: product.id,
          name: product.name,
          price_cents: product.price_cents,
          image_url: product.image_url,
          quantity: qty,
        }];
      });
      setOpen(true);
    },
    setQty(productId, qty) {
      setItems(prev => prev.map(i => i.product_id === productId ? { ...i, quantity: Math.max(1, qty) } : i));
    },
    inc(productId) { setItems(prev => prev.map(i => i.product_id === productId ? { ...i, quantity: i.quantity + 1 } : i)); },
    dec(productId) { setItems(prev => prev.map(i => i.product_id === productId ? { ...i, quantity: Math.max(1, i.quantity - 1) } : i)); },
    remove(productId) { setItems(prev => prev.filter(i => i.product_id !== productId)); },
    clear() { setItems([]); },
    count: items.reduce((a, i) => a + i.quantity, 0),
    subtotal: items.reduce((a, i) => a + i.quantity * i.price_cents, 0),
  }), [items, open]);

  return <CartCtx.Provider value={api}>{children}</CartCtx.Provider>;
}

export function useCart() { return useContext(CartCtx); }

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
import type { CartItem } from '@contexts/CartContext';
import { useAuth } from '@hooks/auth';
import { formatCurrency } from '@utils/formatters';
import { getColorDisplayName } from '@lib/colors';
import { ROUTES } from '@constants/routes';
import useMelhorEnvio from '@hooks/shipment/use-melhor-envio';
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
import { FreeShippingProgressBar } from '@components/recommendations/FreeShippingProgressBar/FreeShippingProgressBar';
import { RecentlyViewedEmpty } from '@components/recommendations/RecentlyViewedEmpty/RecentlyViewedEmpty';
import { useRecentlyViewed } from '@hooks/product/use-recently-viewed';
import { ProductRecommendationStrip } from '@components/recommendations/ProductRecommendationStrip/ProductRecommendationStrip';
import s from './CartDrawer.module.css';

function groupCartBySeller(items: CartItem[]): { sellerName: string; sellerId: string; items: CartItem[] }[] {
  const map = new Map<string, CartItem[]>();
  for (const item of items) {
    const name = item.sellerName || 'Loja';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(item);
  }
  return Array.from(map.entries()).map(([sellerName, items]) => ({
    sellerName,
    sellerId: items[0].sellerId,
    items,
  }));
}

export const CartDrawer: React.FC = () => {
  const {
    cartItems,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    updateQuantity,
    setCheckoutScope,
    totalPrice,
    totalItems
  } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const sellerGroups = useMemo(() => groupCartBySeller(cartItems), [cartItems]);
  const { recentlyViewed, isLoading: isRecentlyViewedLoading, hasViewed } = useRecentlyViewed({ limit: 6 });

  const [editingQuantityId, setEditingQuantityId] = useState<string | null>(null);
  const [editingQuantityValue, setEditingQuantityValue] = useState<string>('');

  const [shippingCep, setShippingCep] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  /** Resultado por loja: a API do Melhor Envio exige um vendedor por cotação, então calculamos por grupo de seller. */
  const [shippingResultBySeller, setShippingResultBySeller] = useState<
    { sellerName: string; sellerId: string; cheapest: { id: string; name: string; price: number; delivery_time: number; company?: string }; fastest?: { id: string; name: string; price: number; delivery_time: number; company?: string } }[]
  >([]);
  const { getShippingQuotes } = useMelhorEnvio();
  const { getSelection, selectShipping: saveShippingSelection } = useShippingSelection();
  const [selectedShippingBySeller, setSelectedShippingBySeller] = useState<Record<string, string>>({});

  const handleQuantityFocus = (itemId: string, currentQty: number) => {
    setEditingQuantityId(itemId);
    setEditingQuantityValue(String(currentQty));
  };

  const handleQuantityBlur = (itemId: string) => {
    if (editingQuantityId !== itemId) return;
    const num = parseInt(editingQuantityValue, 10);
    const qty = Number.isNaN(num) || num < 1 ? 1 : Math.min(num, 999);
    updateQuantity(itemId, qty);
    setEditingQuantityId(null);
  };

  const handleQuantityKeyDown = (e: React.KeyboardEvent, _: string) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleCheckoutSeller = (itemIds: string[]) => {
    if (!user) {
      navigate(ROUTES.LOGIN, { state: { from: ROUTES.CHECKOUT } });
      setIsCartOpen(false);
      return;
    }
    setCheckoutScope(itemIds);
    navigate(ROUTES.CHECKOUT);
    setIsCartOpen(false);
  };

  const handleCalculateShipping = async () => {
    const cepDigits = shippingCep.replace(/\D/g, '');
    if (cepDigits.length !== 8) {
      setShippingError('Digite um CEP válido (8 dígitos).');
      setShippingResultBySeller([]);
      return;
    }
    setShippingError(null);
    setShippingLoading(true);
    setShippingResultBySeller([]);
    try {
      // A API do Melhor Envio exige que todos os produtos sejam do mesmo vendedor. Calculamos uma cotação por loja.
      const results: typeof shippingResultBySeller = [];
      for (const { sellerName, sellerId, items } of sellerGroups) {
        const itemsForQuote = items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        }));
        const result = await getShippingQuotes(cepDigits, itemsForQuote);
        if (!result.success) {
          const msg = typeof result.data === 'string' ? result.data : 'Não foi possível calcular o frete. Tente novamente.';
          setShippingError(`${sellerName}: ${msg}`);
          setShippingResultBySeller([]);
          return;
        }
        const d = result.data as {
          cheapest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
          fastest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
        } | null;
        if (!d?.cheapest) {
          setShippingError(`${sellerName}: Nenhuma opção de frete disponível para este CEP.`);
          setShippingResultBySeller([]);
          return;
        }
        const cheapest = {
          id: String(d.cheapest.id ?? ''),
          name: d.cheapest.name ?? 'Entrega econômica',
          price: Number(d.cheapest.price ?? 0),
          delivery_time: Number(d.cheapest.delivery_time ?? 0),
          company: typeof d.cheapest.company === 'string' ? d.cheapest.company : (d.cheapest.company as unknown as { name?: string })?.name,
        };
        const fastestData = d.fastest && (
          Number(d.fastest.price ?? 0) !== cheapest.price ||
          Number(d.fastest.delivery_time ?? 0) !== cheapest.delivery_time
        ) ? {
          id: String(d.fastest.id ?? ''),
          name: d.fastest.name ?? 'Entrega rápida',
          price: Number(d.fastest.price ?? 0),
          delivery_time: Number(d.fastest.delivery_time ?? 0),
          company: typeof d.fastest.company === 'string' ? d.fastest.company : (d.fastest.company as unknown as { name?: string })?.name,
        } : undefined;
        results.push({ sellerName, sellerId, cheapest, fastest: fastestData });
      }
      setShippingResultBySeller(results);
      // Auto-select from saved selections
      const autoSelected: Record<string, string> = {};
      for (const r of results) {
        const saved = getSelection(r.sellerId);
        if (saved && saved.cep.replace(/\D/g, '') === cepDigits) {
          if (saved.shippingId === r.cheapest.id) autoSelected[r.sellerId] = r.cheapest.id;
          else if (r.fastest?.id === saved.shippingId) autoSelected[r.sellerId] = r.fastest.id;
        }
      }
      setSelectedShippingBySeller(autoSelected);
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Erro ao calcular frete.');
    } finally {
      setShippingLoading(false);
    }
  };

  const handleSelectCartShipping = (
    sellerId: string,
    option: { id: string; name: string; price: number; delivery_time: number; company?: string },
  ) => {
    setSelectedShippingBySeller(prev => ({ ...prev, [sellerId]: option.id }));
    if (sellerId) {
      saveShippingSelection({
        sellerId,
        source: 'cart',
        shippingId: option.id,
        cost: option.price,
        name: option.name,
        company: option.company ?? '',
        estimatedDays: option.delivery_time,
        cep: shippingCep.replace(/\D/g, ''),
      });
    }
  };

  useEffect(() => {
    if (isCartOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  return (
    <div className={s['cart-drawer-overlay']} onMouseDown={(e) => { if (e.target === e.currentTarget) setIsCartOpen(false); }}>
      <div className={s['cart-drawer']} onMouseDown={(e) => e.stopPropagation()}>
        <div className={s['cart-header']}>
          <h2>Seu Carrinho ({totalItems})</h2>
          <button className={s['close-btn']} onClick={() => setIsCartOpen(false)}>×</button>
        </div>

        <div className={s['cart-body']}>
          {cartItems.length === 0 ? (
            <>
              <RecentlyViewedEmpty onClose={() => setIsCartOpen(false)} />
              {hasViewed && (
                <div className={s['cart-recently-viewed']}>
                  <ProductRecommendationStrip
                    title="Vistos Recentemente"
                    products={recentlyViewed}
                    isLoading={isRecentlyViewedLoading}
                    skeletonCount={4}
                  />
                </div>
              )}
            </>
          ) : (
            <div className={s['cart-items-list']}>
              {sellerGroups.map(({ sellerName, items }) => {
                const sectionTotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
                const itemIds = items.map((i) => i.id);
                return (
                  <div key={sellerName} className={s['cart-drawer-seller-section']}>
                    <div className={s['cart-drawer-seller-header']}>
                      <span className={s['cart-drawer-seller-name']}>{sellerName}</span>
                      <span className={s['cart-drawer-seller-subtotal']}>{formatCurrency(sectionTotal)}</span>
                    </div>
                    {items.map((item) => (
                      <div key={item.id} className={s['cart-item']}>
                        <div className={s['item-image']}>
                          <img src={item.image} alt={item.name} />
                        </div>
                        <div className={s['item-details']}>
                          <div className={s['item-header']}>
                            <h3 className={s['item-name']}>{item.name}</h3>
                            <button
                              className={s['remove-btn']}
                              onClick={() => removeFromCart(item.id)}
                              aria-label="Remover item"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                              </svg>
                            </button>
                          </div>
                          <p className={s['item-variant']}>
                            {getColorDisplayName(item.color.name)} / {item.size}
                          </p>
                          <div className={s['item-footer']}>
                            <div className={s['quantity-controls']}>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                                aria-label="Diminuir quantidade"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={999}
                                className={s['quantity-input']}
                                value={editingQuantityId === item.id ? editingQuantityValue : item.quantity}
                                onChange={(e) => {
                                  if (editingQuantityId === item.id) {
                                    setEditingQuantityValue(e.target.value);
                                  }
                                }}
                                onFocus={() => handleQuantityFocus(item.id, item.quantity)}
                                onBlur={() => handleQuantityBlur(item.id)}
                                onKeyDown={(e) => handleQuantityKeyDown(e, item.id)}
                                aria-label={`Quantidade: ${item.quantity}`}
                              />
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                aria-label="Aumentar quantidade"
                              >
                                +
                              </button>
                            </div>
                            <span className={s['item-price']}>
                              {formatCurrency(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                    <FreeShippingProgressBar totalPrice={sectionTotal} />
                    <button
                      type="button"
                      className={s['btn-checkout-seller']}
                      onClick={() => handleCheckoutSeller(itemIds)}
                      aria-label={`Comprar itens de ${sellerName}`}
                    >
                      Comprar desta loja
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className={s['cart-footer']}>
            <div className={s['cart-drawer-shipping']}>
              <label className={s['cart-drawer-shipping-label']}>Calcular frete</label>
              <div className={s['cart-drawer-shipping-row']}>
                <input
                  type="text"
                  className={s['cart-drawer-shipping-cep']}
                  placeholder="00000-000"
                  value={shippingCep.length === 8 ? shippingCep.replace(/(\d{5})(\d{3})/, '$1-$2') : shippingCep}
                  onChange={(e) => setShippingCep(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  onKeyDown={(e) => e.key === 'Enter' && handleCalculateShipping()}
                  maxLength={9}
                  aria-label="CEP para cálculo de frete"
                />
                <button
                  type="button"
                  className={s['cart-drawer-shipping-btn']}
                  onClick={handleCalculateShipping}
                  disabled={shippingLoading}
                  aria-label="Calcular frete"
                >
                  {shippingLoading ? '...' : 'Calcular'}
                </button>
              </div>
              <span className={s['cart-drawer-shipping-hint']}>Digite seu CEP e clique em Calcular.</span>
              {shippingError && (
                <p className={s['cart-drawer-shipping-error']} role="alert">{shippingError}</p>
              )}
              {shippingResultBySeller.length > 0 && (
                <div className={s['cart-drawer-shipping-results']}>
                  {shippingResultBySeller.map(({ sellerName, sellerId, cheapest, fastest }) => (
                    <div key={sellerName} className={s['cart-drawer-shipping-result']}>
                      <p className={s['cart-drawer-shipping-seller']}>{sellerName}</p>
                      {[cheapest, ...(fastest ? [fastest] : [])].map((option, idx) => (
                        <label
                          key={option.id || idx}
                          className={`${s['cart-drawer-shipping-option']}${selectedShippingBySeller[sellerId] === option.id ? ` ${s['cart-drawer-shipping-option--selected']}` : ''}`}
                          onClick={() => handleSelectCartShipping(sellerId, option)}
                        >
                          <input
                            type="radio"
                            name={`cart-shipping-${sellerId}`}
                            checked={selectedShippingBySeller[sellerId] === option.id}
                            onChange={() => handleSelectCartShipping(sellerId, option)}
                          />
                          <span>
                            <strong>{idx === 0 ? 'Econômico' : 'Rápido'}:</strong>{' '}
                            {formatCurrency(option.price)} — até {option.delivery_time}{' '}
                            {option.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                          </span>
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className={s['cart-drawer-multi-note']}>
              Cada loja é finalizada separadamente. Use o botão &quot;Comprar desta loja&quot; na seção desejada.
            </p>
            <div className={s['total-row']}>
              <span>Subtotal (todos os itens)</span>
              <span className={s['total-amount']}>{formatCurrency(totalPrice)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

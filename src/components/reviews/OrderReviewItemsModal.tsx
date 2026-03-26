import React, { useMemo, useState } from 'react';
import { FiX, FiStar } from 'react-icons/fi';
import { useOrderReviewsStatus } from '@hooks/user/use-order-reviews-status';
import { ReviewFormModal } from './ReviewFormModal';
import type { OrderItem } from '@hooks/user/use-user-orders';
import s from './OrderReviewItemsModal.module.css';

export interface OrderReviewItemsModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  orderNumber: string | null;
  sellerId: string;
  items: OrderItem[];
}

export const OrderReviewItemsModal: React.FC<OrderReviewItemsModalProps> = ({
  isOpen,
  onClose,
  orderId,
  orderNumber,
  sellerId,
  items,
}) => {
  const [itemToReview, setItemToReview] = useState<OrderItem | null>(null);
  const { isReviewed } = useOrderReviewsStatus(isOpen ? orderId : null);

  const uniqueItemsByProduct = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((item) => {
      if (seen.has(item.product_id)) return false;
      seen.add(item.product_id);
      return true;
    });
  }, [items]);

  const orderDisplay = orderNumber || orderId.substring(0, 8).toUpperCase();

  if (!isOpen) return null;

  return (
    <>
      <div
        className={s['order-review-items-modal-overlay']}
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <div className={s['order-review-items-modal-content']} onMouseDown={(e) => e.stopPropagation()}>
          <div className={s['order-review-items-modal-header']}>
            <h2 className={s['order-review-items-modal-title']}>
              Avaliar itens do pedido #{orderDisplay}
            </h2>
            <button
              type="button"
              className={s['order-review-items-modal-close']}
              onClick={onClose}
              aria-label="Fechar"
            >
              <FiX size={24} />
            </button>
          </div>
          <div className={s['order-review-items-modal-body']}>
            {uniqueItemsByProduct.length === 0 ? (
              <p className={s['order-review-items-empty']}>Nenhum item neste pedido.</p>
            ) : (
              <ul className={s['order-review-items-list']}>
                {uniqueItemsByProduct.map((item) => {
                  const productImage =
                    item.product?.images?.find((img: { is_primary: boolean }) => img.is_primary)
                      ?.image || item.product?.images?.[0]?.image;
                  const productName = item.product?.name || 'Produto';
                  const reviewed = isReviewed(item.product_id);
                  return (
                    <li key={item.id} className={s['order-review-item-row']}>
                      {productImage && (
                        <img
                          src={productImage}
                          alt={productName}
                          className={s['order-review-item-image']}
                        />
                      )}
                      <div className={s['order-review-item-info']}>
                        <span className={s['order-review-item-name']}>{productName}</span>
                        {reviewed ? (
                          <span className={`${s['order-review-item-badge']} ${s['order-review-item-badge-done']}`}>
                            <FiStar size={14} /> Você já avaliou
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={s['order-review-item-btn']}
                            onClick={() => setItemToReview(item)}
                          >
                            <FiStar size={14} /> Avaliar este produto
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {itemToReview && (
        <ReviewFormModal
          isOpen={!!itemToReview}
          onClose={() => setItemToReview(null)}
          onSuccess={() => setItemToReview(null)}
          orderId={orderId}
          productId={itemToReview.product_id}
          sellerId={sellerId}
          productName={itemToReview.product?.name || 'Produto'}
        />
      )}
    </>
  );
};

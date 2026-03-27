import React, { useEffect, useCallback } from 'react';
import { FiX } from 'react-icons/fi';
import { CouponCard } from './CouponCard';
import type { PublicCoupon } from '@hooks/coupons/use-public-coupons';
import s from './StoreCouponsModal.module.css';

interface StoreCouponsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sellerCoupons: PublicCoupon[];
  platformCoupons: PublicCoupon[];
  storeName: string;
  onApply?: (code: string) => void;
}

export const StoreCouponsModal: React.FC<StoreCouponsModalProps> = ({
  isOpen,
  onClose,
  sellerCoupons,
  platformCoupons,
  storeName,
  onApply,
}) => {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const totalCoupons = sellerCoupons.length + platformCoupons.length;

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Cupons de ${storeName}`}>
        <div className={s.header}>
          <h2 className={s.title}>Cupons disponíveis</h2>
          <button className={s.closeBtn} onClick={onClose} aria-label="Fechar">
            <FiX size={20} />
          </button>
        </div>
        <div className={s.body}>
          {totalCoupons === 0 ? (
            <p className={s.empty}>Nenhum cupom disponível no momento.</p>
          ) : (
            <>
              {sellerCoupons.length > 0 && (
                <div className={s.section}>
                  <h3 className={s.sectionTitle}>Cupons de {storeName}</h3>
                  <div className={s.list}>
                    {sellerCoupons.map(coupon => (
                      <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} />
                    ))}
                  </div>
                </div>
              )}
              {platformCoupons.length > 0 && (
                <div className={s.section}>
                  <h3 className={s.sectionTitle}>Cupons Modify</h3>
                  <div className={s.list}>
                    {platformCoupons.map(coupon => (
                      <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {totalCoupons > 0 && (
            <p className={s.disclaimer}>Os cupons não são cumulativos. Apenas um cupom pode ser utilizado por pedido.</p>
          )}
        </div>
      </div>
    </div>
  );
};

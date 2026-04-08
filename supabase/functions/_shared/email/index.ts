export { escapeHtml, sanitizeUrl } from './escape-html.ts';
export { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from './layout.ts';
export type { EmailTemplate, EmailLayoutOptions } from './layout.ts';

// Templates
export { sellerNewSaleTemplate } from './templates/seller-new-sale.ts';
export type { SellerNewSaleEmailData } from './templates/seller-new-sale.ts';

export { buyerOrderConfirmationTemplate } from './templates/buyer-order-confirmation.ts';
export type { BuyerOrderConfirmationEmailData, BuyerOrderConfirmationItem } from './templates/buyer-order-confirmation.ts';

export { buyerOrderShippedTemplate } from './templates/buyer-order-shipped.ts';
export type { BuyerOrderShippedEmailData } from './templates/buyer-order-shipped.ts';

export { buyerOrderDeliveredTemplate } from './templates/buyer-order-delivered.ts';
export type { BuyerOrderDeliveredEmailData } from './templates/buyer-order-delivered.ts';

export { sellerShipmentConfirmedTemplate } from './templates/seller-shipment-confirmed.ts';
export type { SellerShipmentConfirmedData } from './templates/seller-shipment-confirmed.ts';

export { sellerOrderDeliveredTemplate } from './templates/seller-order-delivered.ts';
export type { SellerOrderDeliveredData } from './templates/seller-order-delivered.ts';

export { sellerOrderCancellationTemplate } from './templates/seller-order-cancellation.ts';
export type { SellerOrderCancellationData } from './templates/seller-order-cancellation.ts';

export { buyerOrderUpdateCancellationTemplate } from './templates/buyer-order-update-cancellation.ts';
export type { BuyerOrderUpdateCancellationData } from './templates/buyer-order-update-cancellation.ts';

export { sellerShippingLabelReminderTemplate } from './templates/seller-shipping-label-reminder.ts';
export type { SellerShippingLabelReminderData } from './templates/seller-shipping-label-reminder.ts';

export { sellerPostReminderTemplate } from './templates/seller-post-reminder.ts';
export type { SellerPostReminderData } from './templates/seller-post-reminder.ts';

export { sellerPostReminderUrgentTemplate } from './templates/seller-post-reminder-urgent.ts';
export type { SellerPostReminderUrgentData } from './templates/seller-post-reminder-urgent.ts';

export { buyerReviewReminderTemplate } from './templates/buyer-review-reminder.ts';
export type { BuyerReviewReminderData } from './templates/buyer-review-reminder.ts';

export { sellerWelcomeTemplate } from './templates/seller-welcome.ts';
export type { SellerWelcomeEmailData } from './templates/seller-welcome.ts';

export { sellerFirstProductTemplate } from './templates/seller-first-product.ts';
export type { SellerFirstProductData } from './templates/seller-first-product.ts';

export { sellerActivationNudgeTemplate } from './templates/seller-activation-nudge.ts';
export type { SellerActivationNudgeData } from './templates/seller-activation-nudge.ts';

export { sellerReengagementTemplate } from './templates/seller-reengagement.ts';
export type { SellerReengagementData } from './templates/seller-reengagement.ts';

export { buyerReengagementTemplate } from './templates/buyer-reengagement.ts';
export type { BuyerReengagementData } from './templates/buyer-reengagement.ts';

export { sellerTicketResolvedTemplate } from './templates/seller-ticket-resolved.ts';
export type { SellerTicketResolvedData } from './templates/seller-ticket-resolved.ts';

export { buyerTicketResolvedTemplate } from './templates/buyer-ticket-resolved.ts';
export type { BuyerTicketResolvedData } from './templates/buyer-ticket-resolved.ts';

export { buyerPixPendingTemplate } from './templates/buyer-pix-pending.ts';
export type { BuyerPixPendingEmailData } from './templates/buyer-pix-pending.ts';

export { buyerPixExpiredTemplate } from './templates/buyer-pix-expired.ts';
export type { BuyerPixExpiredEmailData } from './templates/buyer-pix-expired.ts';

export { buyerAbandonedCartTemplate } from './templates/buyer-abandoned-cart.ts';
export type { BuyerAbandonedCartEmailData, AbandonedCartItem, AbandonedCartCoupon } from './templates/buyer-abandoned-cart.ts';

export { buyerSegmentCouponTemplate } from './templates/buyer-segment-coupon.ts';
export type { BuyerSegmentCouponData } from './templates/buyer-segment-coupon.ts';

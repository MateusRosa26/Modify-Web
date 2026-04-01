// src/utils/email/templates.ts
/**
 * Mapa central de templates de email — apenas imports e re-exports.
 * Cada template vive em seu próprio arquivo em ./templates/
 */

export type { EmailTemplate } from './layout';

import { verificationTemplate } from './templates/verification';
import { passwordResetTemplate } from './templates/password-reset';
import { welcomeTemplate } from './templates/welcome';
import { supportTicketTemplate } from './templates/support-ticket';
import { sellerNewSaleTemplate } from './templates/seller-new-sale';
import { orderInvoiceTemplate } from './templates/order-invoice';
import { sellerWelcomeTemplate } from './templates/seller-welcome';
import { buyerOrderConfirmationTemplate } from './templates/buyer-order-confirmation';
import { buyerOrderShippedTemplate } from './templates/buyer-order-shipped';
import { buyerOrderDeliveredTemplate } from './templates/buyer-order-delivered';
import { sellerShippingLabelReminderTemplate } from './templates/seller-shipping-label-reminder';
import { sellerPostReminderTemplate } from './templates/seller-post-reminder';
import { sellerPostReminderUrgentTemplate } from './templates/seller-post-reminder-urgent';
import { sellerShipmentConfirmedTemplate } from './templates/seller-shipment-confirmed';
import { sellerOrderDeliveredTemplate } from './templates/seller-order-delivered';
import { sellerOrderCancellationTemplate } from './templates/seller-order-cancellation';
import { buyerOrderUpdateCancellationTemplate } from './templates/buyer-order-update-cancellation';
import { buyerReviewReminderTemplate } from './templates/buyer-review-reminder';
import { sellerActivationNudgeTemplate } from './templates/seller-activation-nudge';
import { sellerFirstProductTemplate } from './templates/seller-first-product';
import { sellerReengagementTemplate } from './templates/seller-reengagement';
import { sellerTicketResolvedTemplate } from './templates/seller-ticket-resolved';
import { buyerTicketResolvedTemplate } from './templates/buyer-ticket-resolved';
import { buyerReengagementTemplate } from './templates/buyer-reengagement';
import { buyerPixPendingTemplate } from './templates/buyer-pix-pending';
import { buyerPixExpiredTemplate } from './templates/buyer-pix-expired';
import { buyerAbandonedCartTemplate } from './templates/buyer-abandoned-cart';
import { buyerSegmentCouponTemplate } from './templates/buyer-segment-coupon';

export const templates = {
  verification: verificationTemplate,
  password_reset: passwordResetTemplate,
  welcome: welcomeTemplate,
  support_ticket: supportTicketTemplate,
  seller_new_sale: sellerNewSaleTemplate,
  order_invoice: orderInvoiceTemplate,
  seller_welcome: sellerWelcomeTemplate,
  buyer_order_confirmation: buyerOrderConfirmationTemplate,
  buyer_order_shipped: buyerOrderShippedTemplate,
  buyer_order_delivered: buyerOrderDeliveredTemplate,
  seller_shipping_label_reminder: sellerShippingLabelReminderTemplate,
  seller_post_reminder: sellerPostReminderTemplate,
  seller_post_reminder_urgent: sellerPostReminderUrgentTemplate,
  seller_shipment_confirmed: sellerShipmentConfirmedTemplate,
  seller_order_delivered: sellerOrderDeliveredTemplate,
  seller_order_cancellation: sellerOrderCancellationTemplate,
  buyer_order_update_cancellation: buyerOrderUpdateCancellationTemplate,
  buyer_review_reminder: buyerReviewReminderTemplate,
  seller_activation_nudge: sellerActivationNudgeTemplate,
  seller_first_product: sellerFirstProductTemplate,
  seller_reengagement: sellerReengagementTemplate,
  seller_ticket_resolved: sellerTicketResolvedTemplate,
  buyer_ticket_resolved: buyerTicketResolvedTemplate,
  buyer_reengagement: buyerReengagementTemplate,
  buyer_pix_pending: buyerPixPendingTemplate,
  buyer_pix_expired: buyerPixExpiredTemplate,
  buyer_abandoned_cart: buyerAbandonedCartTemplate,
  buyer_segment_coupon: buyerSegmentCouponTemplate,
};

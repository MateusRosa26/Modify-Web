/**
 * Constantes de rotas da aplicação
 */

  // Rotas públicas
export const ROUTES = {
  HOME: '/',
  SOBRE: '/sobre',
  MARKETPLACE: '/marketplace',
  EXPLORE_PRODUCTS: '/explore/products',
  EXPLORE_PRODUCTS_TRENDING: '/explore/products/trending',
  EXPLORE_PRODUCTS_NEW: '/explore/products/new',
  EXPLORE_PRODUCTS_PROMOTIONS: '/explore/products/promotions',
  EXPLORE_STORES: '/explore/stores',
  SEARCH: '/search',
  STORE: '/store/:id',
  USER_SIGNUP: '/user/signup',
  USER_VERIFY_EMAIL: '/user/verify-email',
  USER_LOGIN: '/login',
  BLOG: '/blog',
  BLOG_POST: '/blog/:slug',
  FAQ: '/faq',
  EXCHANGE_POLICY: '/politica-de-trocas',
  CONTACT: '/contato',

  // Rotas de autenticação do seller
  SELLER_SIGNUP: '/seller/signup',
  SELLER_SIGNUP_CALLBACK: '/seller/signup/callback',
  SELLER_VERIFY_EMAIL: '/seller/verify-email',

  // Rotas protegidas do seller
  SELLER_DASHBOARD: '/area-do-vendedor',
  SELLER_ORDERS: '/seller/orders',
  SELLER_PRODUCTS: '/seller/products',
  SELLER_PRODUCTS_NEW: '/seller/products/new',
  SELLER_STORE_SETTINGS: '/seller/store-settings',
  SELLER_STORE_SECTIONS: '/seller/store-sections',
  SELLER_SIZE_TABLES: '/seller/size-tables',
  SELLER_PERSONAL_DATA: '/seller/personal-data',
  SELLER_ANALYTICS_PRO: '/seller/analytics-pro',
  SELLER_SUPPORT: '/seller/support',
  SELLER_GUIDE: '/seller/guide',
  SELLER_COUPONS: '/seller/cupons',
  SELLER_SHIPPING_SETTINGS: '/seller/shipping-settings',

  // Rotas protegidas do usuário
  USER_ORDERS: '/user/orders',
  /** Callback após pagamento MP: base deve terminar com / para back_urls ficarem /user/orders/:id/status */
  USER_ORDER_STATUS_CALLBACK_BASE: '/user/orders/',
  USER_ADDRESSES: '/user/addresses',
  USER_ADDRESS_NEW: '/user/addresses/new',
  USER_ADDRESS_EDIT: '/user/addresses/edit/:id',
  USER_PERSONAL_DATA: '/user/personal-data',
  USER_SUPPORT: '/user/support',
  USER_SUPPORT_TICKETS: '/user/support/tickets',
  USER_SUPPORT_NEW: '/user/support/new',
  USER_GUIDE: '/user/guide',
  CHECKOUT: '/checkout',

  // Rotas protegidas do admin
  ADMIN_DASHBOARD: '/admin',
  ADMIN_PRODUCTS: '/admin/products',
  ADMIN_SALES: '/admin/sales',
  ADMIN_SELLERS: '/admin/sellers',
  ADMIN_USERS: '/admin/users',
  ADMIN_COUPONS: '/admin/coupons',
  ADMIN_AFFILIATES: '/admin/affiliates',
  ADMIN_AFFILIATES_WITHDRAWALS: '/admin/affiliates/withdrawals',
  ADMIN_AFFILIATES_TIERS: '/admin/affiliates/tiers',
} as const;

/**
 * Constantes de rotas da aplicação
 */

  // Rotas públicas
/**
 * MIGRATION MAP (remover após migração completa):
 * MARKETPLACE → HOME
 * PRODUCT_DETAILS → PRODUCT
 * EXPLORE_PRODUCTS → GENDER / CATEGORY / SUBCATEGORY
 * EXPLORE_STORES → STORES
 * STORE → STORE (path mudou)
 * SEARCH → SEARCH (path mudou)
 * LOGIN → LOGIN (path mudou)
 * USER_* → ACCOUNT_*
 * SELLER_* → SELLER_* (paths mudaram)
 * CHECKOUT → CHECKOUT (path mudou)
 * WISHLIST → ACCOUNT_WISHLIST
 */
export const ROUTES = {
  // Públicas
  HOME: '/',
  ABOUT: '/sobre',
  FAQ: '/faq',
  CONTACT: '/contato',
  EXCHANGE_POLICY: '/politica-de-trocas',
  PRIVACY_POLICY: '/politica-de-privacidade',
  USER_TERMS: '/termos-de-uso',
  SELLER_TERMS: '/termos-de-uso-vendedor',
  BLOG: '/blog',
  BLOG_POST: '/blog/:slug',
  SEARCH: '/busca',
  NEWS: '/novidades',
  TRENDS: '/tendencias',
  PROMOTIONS: '/promocoes',

  // Catálogo
  ALL_PRODUCTS: '/moda',
  GENDER: '/:gender',
  CATEGORY: '/:gender/:category',
  SUBCATEGORY: '/:gender/:category/:subcategory',
  PRODUCT: '/:gender/:category/:subcategory/:productSlug',

  // Lojas
  STORES: '/lojas',
  STORES_BY_STYLE: '/lojas/:style',
  STORE: '/loja/:slug',
  STORE_CATEGORY: '/loja/:slug/:category',
  STORE_SUBCATEGORY: '/loja/:slug/:category/:subcategory',

  // Auth
  LOGIN: '/entrar',
  SIGNUP: '/cadastro',
  SIGNUP_VERIFY: '/cadastro/verificar-email',
  SELL: '/vender',
  SELL_VERIFY: '/vender/verificar-email',
  SELL_CALLBACK: '/vender/callback',

  // Cliente
  ACCOUNT: '/minha-conta',
  ACCOUNT_PERSONAL: '/minha-conta/dados-pessoais',
  ACCOUNT_ORDERS: '/minha-conta/pedidos',
  ACCOUNT_ORDER: '/minha-conta/pedidos/:id',
  ACCOUNT_ORDER_STATUS: '/minha-conta/pedidos/:id/status',
  ACCOUNT_ADDRESSES: '/minha-conta/enderecos',
  ACCOUNT_ADDRESS_NEW: '/minha-conta/enderecos/novo',
  ACCOUNT_ADDRESS_EDIT: '/minha-conta/enderecos/editar/:id',
  ACCOUNT_WISHLIST: '/minha-conta/favoritos',
  ACCOUNT_SUPPORT: '/minha-conta/suporte',
  ACCOUNT_TICKETS: '/minha-conta/suporte/tickets',
  ACCOUNT_NEW_TICKET: '/minha-conta/suporte/novo',
  ACCOUNT_GUIDE: '/minha-conta/guia',

  // Vendedor
  SELLER: '/vendedor',
  SELLER_ORDERS: '/vendedor/pedidos',
  SELLER_PRODUCTS: '/vendedor/produtos',
  SELLER_PRODUCT_NEW: '/vendedor/produtos/novo',
  SELLER_PRODUCT_EDIT: '/vendedor/produtos/editar/:id',
  SELLER_REVIEWS: '/vendedor/avaliacoes',
  SELLER_INVENTORY: '/vendedor/estoque',
  SELLER_COUPONS: '/vendedor/cupons',
  SELLER_STORE_SETTINGS: '/vendedor/configuracoes-da-loja',
  SELLER_SHIPPING: '/vendedor/configuracoes-de-envio',
  SELLER_INTEGRATIONS: '/vendedor/integracoes',
  SELLER_SECTIONS: '/vendedor/secoes-da-loja',
  SELLER_SIZE_TABLES: '/vendedor/tabelas-de-medidas',
  SELLER_PERSONAL: '/vendedor/dados-pessoais',
  SELLER_ANALYTICS: '/vendedor/analises',
  SELLER_SUPPORT: '/vendedor/suporte',
  SELLER_TICKETS: '/vendedor/suporte/tickets',
  SELLER_GUIDE: '/vendedor/guia',

  // Checkout
  CHECKOUT: '/finalizar-compra',
  PIX_PAYMENT: '/pedido/:id/pix',

  // Admin
  ADMIN: '/admin',
  ADMIN_DASHBOARD: '/admin',
  ADMIN_PRODUCTS: '/admin/produtos',
  ADMIN_SALES: '/admin/vendas',
  ADMIN_SELLERS: '/admin/vendedores',
  ADMIN_USERS: '/admin/usuarios',
  ADMIN_COUPONS: '/admin/cupons',
  ADMIN_AFFILIATES: '/admin/affiliates',
  ADMIN_AFFILIATES_WITHDRAWALS: '/admin/affiliates/withdrawals',
  ADMIN_AFFILIATES_TIERS: '/admin/affiliates/tiers',
  ADMIN_ANALYTICS: '/admin/analytics',
  ADMIN_ANALYTICS_ACQUISITION: '/admin/analytics/acquisition',
  ADMIN_ANALYTICS_BEHAVIOR: '/admin/analytics/behavior',
  ADMIN_ANALYTICS_REALTIME: '/admin/analytics/realtime',
  ADMIN_ANALYTICS_SESSIONS: '/admin/analytics/sessions',
  ADMIN_ANALYTICS_VISITORS: '/admin/analytics/visitors',
  ADMIN_ANALYTICS_VISITOR_DETAIL: '/admin/analytics/visitors/:visitorId',
  ADMIN_NOTIFICATIONS: '/admin/notificacoes',
} as const;

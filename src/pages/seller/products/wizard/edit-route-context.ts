// =====================================================
// Detecção de contexto de rota de edição de produto
// Usado pelo ProductFormSinglePage para distinguir entre
// edição via /vendedor/produtos/editar/:id (seller normal)
// e /admin/produtos/editar/:id (admin editando produto de qualquer vendedor).
// =====================================================

const ADMIN_PREFIX = '/admin/produtos/editar/';
const SELLER_PREFIX = '/vendedor/produtos/editar/';

export interface EditRouteContext {
  isAdminEditRoute: boolean;
  isSellerEditRoute: boolean;
  isEditRoute: boolean;
  productIdFromUrl: string | null;
}

function extractIdFromPath(pathname: string, prefix: string): string | null {
  const tail = pathname.slice(prefix.length);
  const id = tail.split('/')[0]?.trim();
  return id || null;
}

export function getEditRouteContext(
  pathname: string,
  productIdFromParams: string | undefined,
): EditRouteContext {
  const isAdminEditRoute = pathname.startsWith(ADMIN_PREFIX);
  const isSellerEditRoute = pathname.startsWith(SELLER_PREFIX);
  const isEditRoute = isAdminEditRoute || isSellerEditRoute;

  let productIdFromUrl: string | null = null;
  if (productIdFromParams) {
    productIdFromUrl = productIdFromParams;
  } else if (isAdminEditRoute) {
    productIdFromUrl = extractIdFromPath(pathname, ADMIN_PREFIX);
  } else if (isSellerEditRoute) {
    productIdFromUrl = extractIdFromPath(pathname, SELLER_PREFIX);
  }

  return { isAdminEditRoute, isSellerEditRoute, isEditRoute, productIdFromUrl };
}

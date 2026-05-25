import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { buildProductUrl, genderToSlug } from '@utils/url';
import { useAdminAllProducts } from '@hooks/admin/use-admin-all-products';
import type { AdminProduct } from '@hooks/admin/use-admin-all-products';
import { AlertModal } from '@components/common/AlertModal';
import s from './AdminProductsPage.module.css';

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Ativo',
  DRAFT: 'Rascunho',
  DISCONTINUED: 'Descontinuado',
  ARCHIVED: 'Arquivado',
  SOLD_OUT: 'Esgotado',
};

const PAGE_SIZE_OPTIONS = [20, 50, 100];

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

export const AdminProductsPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sellerFilter, setSellerFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [productToToggle, setProductToToggle] = useState<AdminProduct | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filters = {
    status: statusFilter || undefined,
    search: searchApplied || undefined,
    seller_id: sellerFilter || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  };

  const {
    products,
    totalCount,
    totalPages,
    isLoading,
    error,
    refetch,
    updateStatus,
    isUpdatingStatus,
    sellers,
  } = useAdminAllProducts(filters, { page, pageSize });

  const handleApplySearch = useCallback(() => {
    setSearchApplied(search.trim() || '');
    setPage(1);
  }, [search]);

  const handleStatusFilterChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleSellerFilterChange = useCallback((value: string) => {
    setSellerFilter(value);
    setPage(1);
  }, []);

  const handleDateFromChange = useCallback((value: string) => {
    setDateFrom(value);
    setPage(1);
  }, []);

  const handleDateToChange = useCallback((value: string) => {
    setDateTo(value);
    setPage(1);
  }, []);

  const hasActiveFilters = !!(statusFilter || sellerFilter || dateFrom || dateTo || searchApplied);

  const handleClearFilters = useCallback(() => {
    setStatusFilter('');
    setSellerFilter('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setSearchApplied('');
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleToggleStatus = useCallback(
    async (product: AdminProduct) => {
      if (!product) return;
      setProductToToggle(null);
      const newStatus = product.status === 'ACTIVE' ? 'DISCONTINUED' : 'ACTIVE';
      try {
        await updateStatus({ productId: product.id, status: newStatus });
      } catch (e) {
        console.error('Erro ao alterar status:', e);
      }
    },
    [updateStatus]
  );

  return (
    <div className={s['admin-products']}>
      <Helmet>
        <title>Produtos — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Produtos</span>
      </nav>
      <div className={s['admin-products-header']}>
        <h1>Gestão de produtos</h1>
        <button type="button" className={s['admin-products-refresh']} onClick={() => refetch()}>
          Atualizar
        </button>
      </div>

      <div className={s['admin-products-filters']}>
        <div className={s['admin-products-filter-group']}>
          <label htmlFor="admin-products-status">Status</label>
          <select
            id="admin-products-status"
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
            className={s['admin-products-select']}
          >
            <option value="">Todos</option>
            <option value="ACTIVE">Ativo</option>
            <option value="DRAFT">Rascunho</option>
            <option value="DISCONTINUED">Descontinuado</option>
            <option value="ARCHIVED">Arquivado</option>
            <option value="SOLD_OUT">Esgotado</option>
          </select>
        </div>
        <div className={s['admin-products-filter-group']}>
          <label htmlFor="admin-products-seller">Vendedor</label>
          <select
            id="admin-products-seller"
            value={sellerFilter}
            onChange={(e) => handleSellerFilterChange(e.target.value)}
            className={s['admin-products-select']}
          >
            <option value="">Todos</option>
            {sellers.map(s => (
              <option key={s.id} value={s.id}>{s.brand_name}</option>
            ))}
          </select>
        </div>
        <div className={s['admin-products-filter-group']}>
          <label htmlFor="admin-products-date-from">De</label>
          <input
            id="admin-products-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => handleDateFromChange(e.target.value)}
            className={s['admin-products-input']}
          />
        </div>
        <div className={s['admin-products-filter-group']}>
          <label htmlFor="admin-products-date-to">Até</label>
          <input
            id="admin-products-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => handleDateToChange(e.target.value)}
            className={s['admin-products-input']}
          />
        </div>
        <div className={s['admin-products-filter-group']}>
          <label htmlFor="admin-products-search">Buscar por nome</label>
          <div className={s['admin-products-search-row']}>
            <input
              id="admin-products-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplySearch()}
              placeholder="Nome do produto"
              className={s['admin-products-input']}
            />
            <button type="button" className={s['admin-products-btn']} onClick={handleApplySearch}>
              Buscar
            </button>
          </div>
        </div>
      </div>
      {hasActiveFilters && (
        <button type="button" className={s['admin-products-clear-filters']} onClick={handleClearFilters}>
          Limpar filtros
        </button>
      )}

      <div className={s['admin-products-stats']}>
        <div className={s['admin-products-stat']}>
          <span className={s['admin-products-stat-value']}>{totalCount}</span>
          <span className={s['admin-products-stat-label']}>Produtos</span>
        </div>
      </div>

      {isLoading && <p className={s['admin-products-loading']}>Carregando produtos...</p>}

      {error && (
        <p className={s['admin-products-error']}>
          Erro ao carregar: {String(error)}
          <button type="button" className={s['admin-products-refresh']} onClick={() => refetch()} style={{ marginLeft: 8 }}>
            Tentar novamente
          </button>
        </p>
      )}

      {!isLoading && !error && (
        <>
          <div className={s['admin-products-table-wrap']}>
            <table className={s['admin-products-table']}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Preço</th>
                  <th>Loja</th>
                  <th>Status</th>
                  <th>Criado em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={s['admin-products-empty']}>
                      Nenhum produto encontrado.
                    </td>
                  </tr>
                ) : (
                  products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <Link
                          to={buildProductUrl(
                              product.primary_gender ? genderToSlug(product.primary_gender as any) : 'moda-feminina',
                              product.categories?.slug || 'categoria',
                              product.subcategories?.slug || 'subcategoria',
                              product.slug || product.id,
                              product.short_id || product.id.slice(0, 8)
                            )}
                          className={s['admin-products-link']}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {product.name}
                        </Link>
                      </td>
                      <td className={s['admin-products-cell-money']}>
                        {formatMoney(Number(product.price))}
                        {product.sale_price != null && (
                          <span className={s['admin-products-sale']}>
                            {' '}
                            (promo: {formatMoney(Number(product.sale_price))})
                          </span>
                        )}
                      </td>
                      <td title={product.seller_id ?? undefined}>
                        {product.seller_store?.brand_name ?? product.seller_id ?? '—'}
                      </td>
                      <td>
                        <span className={`${s['admin-products-badge']} ${s['admin-products-badge--status']}`}>
                          {STATUS_LABELS[product.status] ?? product.status}
                        </span>
                      </td>
                      <td>{formatDate(product.created_at)}</td>
                      <td>
                        <div className={s['admin-products-actions']}>
                          <Link
                            to={buildProductUrl(
                              product.primary_gender ? genderToSlug(product.primary_gender as any) : 'moda-feminina',
                              product.categories?.slug || 'categoria',
                              product.subcategories?.slug || 'subcategoria',
                              product.slug || product.id,
                              product.short_id || product.id.slice(0, 8)
                            )}
                            className={`${s['admin-products-btn']} ${s['admin-products-btn--small']}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Ver
                          </Link>
                          <Link
                            to={`/admin/produtos/editar/${product.id}`}
                            className={`${s['admin-products-btn']} ${s['admin-products-btn--small']} ${s['admin-products-btn--edit']}`}
                            aria-label={`Editar produto ${product.name}`}
                          >
                            Editar
                          </Link>
                          <button
                            type="button"
                            className={
                              product.status === 'ACTIVE'
                                ? 'admin-products-btn admin-products-btn--danger admin-products-btn--small'
                                : 'admin-products-btn admin-products-btn--success admin-products-btn--small'
                            }
                            onClick={() => setProductToToggle(product)}
                            disabled={isUpdatingStatus}
                            title={
                              product.status === 'ACTIVE'
                                ? 'Desativar produto (status: Descontinuado)'
                                : 'Reativar produto (status: Ativo)'
                            }
                          >
                            {product.status === 'ACTIVE' ? 'Desativar' : 'Reativar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}
          <div className={s['admin-pagination']}>
            <div className={s['admin-pagination-info']}>
              Página {page} de {totalPages} ({totalCount} produtos)
            </div>
            <div className={s['admin-pagination-controls']}>
              <button
                type="button"
                className={s['admin-pagination-btn']}
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                ← Anterior
              </button>
              <button
                type="button"
                className={s['admin-pagination-btn']}
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Próxima →
              </button>
            </div>
            <div className={s['admin-pagination-size']}>
              <label htmlFor="products-page-size">Por página:</label>
              <select
                id="products-page-size"
                value={pageSize}
                onChange={e => handlePageSizeChange(Number(e.target.value))}
                className={s['admin-pagination-select']}
              >
                {PAGE_SIZE_OPTIONS.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      <AlertModal
        isOpen={!!productToToggle}
        type="warning"
        title={productToToggle?.status === 'ACTIVE' ? 'Desativar produto' : 'Reativar produto'}
        message={
          productToToggle
            ? productToToggle.status === 'ACTIVE'
              ? `Desativar "${productToToggle.name}"? O produto ficará com status "Descontinuado" e não aparecerá na loja.`
              : `Reativar "${productToToggle.name}"? O produto voltará a aparecer na loja.`
            : ''
        }
        onClose={() => setProductToToggle(null)}
        buttonText={productToToggle?.status === 'ACTIVE' ? 'Desativar' : 'Reativar'}
        onAction={() => productToToggle && handleToggleStatus(productToToggle)}
        secondaryButtonText="Cancelar"
        onSecondaryAction={() => setProductToToggle(null)}
      />
    </div>
  );
};

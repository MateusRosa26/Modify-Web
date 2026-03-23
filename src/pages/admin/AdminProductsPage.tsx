import React, { useState, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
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
  const [search, setSearch] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [productToToggle, setProductToToggle] = useState<AdminProduct | null>(null);

  const filters = {
    status: statusFilter || undefined,
    search: searchApplied || undefined,
  };

  const {
    products,
    isLoading,
    error,
    refetch,
    updateStatus,
    isUpdatingStatus,
  } = useAdminAllProducts(filters);

  const handleApplySearch = useCallback(() => {
    setSearchApplied(search.trim() || '');
  }, [search]);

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

  if (isLoading) {
    return (
      <div className={s['admin-products']}>
        <Helmet>
          <title>Produtos — Admin | Modify</title>
        </Helmet>
        <nav className="admin-breadcrumb" aria-label="Navegação">
          <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
          <span className="admin-breadcrumb-sep">/</span>
          <span>Produtos</span>
        </nav>
        <div className={s['admin-products-header']}>
          <h1>Gestão de produtos</h1>
        </div>
        <p className={s['admin-products-loading']}>Carregando produtos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['admin-products']}>
        <Helmet>
          <title>Produtos — Admin | Modify</title>
        </Helmet>
        <nav className="admin-breadcrumb" aria-label="Navegação">
          <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
          <span className="admin-breadcrumb-sep">/</span>
          <span>Produtos</span>
        </nav>
        <div className={s['admin-products-header']}>
          <h1>Gestão de produtos</h1>
        </div>
        <p className={s['admin-products-error']}>Erro ao carregar: {String(error)}</p>
        <button type="button" className={s['admin-products-refresh']} onClick={() => refetch()}>
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className={s['admin-products']}>
      <Helmet>
        <title>Produtos — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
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
            onChange={(e) => setStatusFilter(e.target.value)}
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

      <div className={s['admin-products-stats']}>
        <div className={s['admin-products-stat']}>
          <span className={s['admin-products-stat-value']}>{products.length}</span>
          <span className={s['admin-products-stat-label']}>Produtos</span>
        </div>
      </div>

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
                      to={`/product/${product.slug || product.id}`}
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
                        to={`/product/${product.slug || product.id}`}
                        className={`${s['admin-products-btn']} ${s['admin-products-btn--small']}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Ver
                      </Link>
                      <button
                        type="button"
                        className={
                          product.status === 'ACTIVE'
                            ? `${s['admin-products-btn']} ${s['admin-products-btn--danger']} ${s['admin-products-btn--small']}`
                            : `${s['admin-products-btn']} ${s['admin-products-btn--success']} ${s['admin-products-btn--small']}`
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

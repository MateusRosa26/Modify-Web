import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerDashboardReviews, type SellerDashboardReview } from '@hooks/seller/use-seller-dashboard-reviews';
import { FiStar, FiSearch, FiChevronRight, FiArrowLeft } from 'react-icons/fi';
import s from './ProductReviews.module.css';

const ratingOptions = [
  { value: 'all', label: 'Todas as Avaliações' },
  { value: '5', label: '5 Estrelas' },
  { value: '4', label: '4 Estrelas' },
  { value: '3', label: '3 Estrelas' },
  { value: '2', label: '2 Estrelas' },
  { value: '1', label: '1 Estrela' },
];

export const ProductReviews: React.FC = () => {
  const navigate = useNavigate();
  const { reviews, isLoading, error } = useSellerDashboardReviews();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [selectedReview, setSelectedReview] = useState<SellerDashboardReview | null>(null);
  const [showReviewDetails, setShowReviewDetails] = useState(false);

  const toYMD = (d: Date) => d.toISOString().slice(0, 10);
  const datePresetOptions = [
    { value: 'all', label: 'Todos os períodos' },
    { value: '7', label: 'Últimos 7 dias' },
    { value: '30', label: 'Últimos 30 dias' },
    { value: 'month', label: 'Este mês' },
    { value: 'lastMonth', label: 'Mês anterior' }
  ];
  const handleDatePresetChange = (value: string) => {
    setDatePreset(value);
    if (value === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    const today = new Date();
    const to = new Date(today);
    const from = new Date(today);
    if (value === '7') from.setDate(from.getDate() - 6);
    else if (value === '30') from.setDate(from.getDate() - 29);
    else if (value === 'month') from.setDate(1);
    else if (value === 'lastMonth') {
      from.setMonth(from.getMonth() - 1);
      from.setDate(1);
      to.setDate(0);
    }
    setDateFrom(toYMD(from));
    setDateTo(toYMD(to));
  };

  // Obter lista única de produtos para o filtro
  const uniqueProducts = useMemo(() => {
    if (!reviews) return [];
    const products = new Map<string, { id: string; name: string }>();
    reviews.forEach(review => {
      if (!products.has(review.product_id)) {
        products.set(review.product_id, {
          id: review.product_id,
          name: review.product_name
        });
      }
    });
    return Array.from(products.values());
  }, [reviews]);

  // Calcular estatísticas
  const stats = useMemo(() => {
    if (!reviews || reviews.length === 0) {
      return {
        total: 0,
        average: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
      };
    }

    const total = reviews.length;
    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    const average = sum / total;

    const distribution = reviews.reduce((acc, review) => {
      const rating = review.rating as 1 | 2 | 3 | 4 | 5;
      acc[rating] = (acc[rating] || 0) + 1;
      return acc;
    }, { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } as Record<number, number>);

    return { total, average, distribution };
  }, [reviews]);

  // Filtrar por intervalo de datas (created_at da avaliação)
  const reviewMatchesDateRange = (review: SellerDashboardReview): boolean => {
    if (!dateFrom && !dateTo) return true;
    const reviewDate = new Date(review.created_at || 0);
    reviewDate.setHours(0, 0, 0, 0);
    const reviewTime = reviewDate.getTime();
    if (dateFrom) {
      const from = new Date(dateFrom + 'T00:00:00').getTime();
      if (reviewTime < from) return false;
    }
    if (dateTo) {
      const to = new Date(dateTo + 'T23:59:59.999').getTime();
      if (reviewTime > to) return false;
    }
    return true;
  };

  // Filtrar avaliações
  const filteredReviews = useMemo(() => {
    if (!reviews) return [];
    
    return reviews.filter(review => {
      const matchesSearch = 
        review.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        review.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        review.content.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesRating = ratingFilter === 'all' || review.rating.toString() === ratingFilter;
      const matchesProduct = productFilter === 'all' || review.product_id === productFilter;
      const matchesDate = reviewMatchesDateRange(review);
      
      return matchesSearch && matchesRating && matchesProduct && matchesDate;
    });
  }, [reviews, searchTerm, ratingFilter, productFilter, dateFrom, dateTo]);

  // Função para renderizar estrelas
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <FiStar
        key={i}
        className={`${s.star} ${i < rating ? s.filled : ''}`}
        size={16}
      />
    ));
  };

  // Função para formatar data
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className={s['reviews-loading']}>
        <div className="loading-spinner"></div>
        <h2>Carregando avaliações...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['reviews-error']}>
        <h2>Erro ao carregar avaliações</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div className={s['product-reviews']}>
      {/* Header */}
      <div className={s['reviews-header']}>
        <button 
          className="btn-back"
          onClick={() => navigate('/vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Minhas Avaliações</h1>
          </div>
        </div>
        <div className={s['reviews-stats']}>
          <span>Total: {stats.total}</span>
          <span>Média: {stats.average.toFixed(1)} ⭐</span>
        </div>
      </div>

      {/* Estatísticas */}
      <div className={s['reviews-stats-section']}>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Avaliação Média</div>
          <div className={s['stat-value']}>{stats.average.toFixed(1)}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Total de Avaliações</div>
          <div className={s['stat-value']}>{stats.total}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>5 Estrelas</div>
          <div className={s['stat-value']}>{stats.distribution[5]}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>4 Estrelas</div>
          <div className={s['stat-value']}>{stats.distribution[4]}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>3 Estrelas</div>
          <div className={s['stat-value']}>{stats.distribution[3]}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>1-2 Estrelas</div>
          <div className={s['stat-value']}>{stats.distribution[2] + stats.distribution[1]}</div>
        </div>
      </div>

      {/* Filtros */}
      <div className={s['reviews-filters']}>
        <div className={s['search-box']}>
          <FiSearch className={s['search-icon']} />
          <input
            type="text"
            placeholder="Buscar por produto, cliente ou comentário..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={s['search-input']}
          />
        </div>

        <div className={s['date-filter']}>
          <div className={s['date-range']}>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className={s['date-input']}
              aria-label="Data inicial"
              title="Data inicial"
            />
            <span className={s['date-filter-sep']}>até</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className={s['date-input']}
              aria-label="Data final"
              title="Data final"
            />
          </div>
          <div className={s['date-presets']}>
            <select
              value={datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value)}
              className={s['date-preset-select']}
              aria-label="Período predefinido"
            >
              {datePresetOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className={s['filter-group']}>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className={s['filter-select']}
          >
            {ratingOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {uniqueProducts.length > 0 && (
          <div className={s['filter-group']}>
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className={s['filter-select']}
            >
              <option value="all">Todos os Produtos</option>
              {uniqueProducts.map(product => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Lista de Avaliações */}
      <div className={s['reviews-list']}>
        {filteredReviews.length > 0 ? (
          filteredReviews.map(review => (
            <div key={review.id} className={s['review-card']}>
              <div className={s['review-main']}>
                <div className={s['review-product-info']}>
                  {review.product_image && (
                    <img 
                      src={review.product_image} 
                      alt={review.product_name}
                      className={s['product-image']}
                    />
                  )}
                  <div className={s['product-details']}>
                    <h3 className={s['product-name']}>{review.product_name}</h3>
                    <div className={s['review-rating']}>
                      {renderStars(review.rating)}
                      <span className={s['rating-value']}>{review.rating}.0</span>
                    </div>
                  </div>
                </div>

                <div className={s['review-content']}>
                  <div className={s['review-header']}>
                    <div className={s['reviewer-info']}>
                      <span className={s['reviewer-name']}>{review.user_name}</span>
                      {review.is_verified_purchase && (
                        <span className={s['verified-badge']} title="Compra Verificada">
                          ✓ Verificado
                        </span>
                      )}
                    </div>
                    <span className={s['review-date']}>{formatDate(review.created_at)}</span>
                  </div>
                  
                  {review.content && (
                    <p className={s['review-text']}>{review.content}</p>
                  )}

                  {/* Ratings detalhados */}
                  <div className={s['detailed-ratings']}>
                    {review.quality_rating > 0 && (
                      <div className={s['rating-item']}>
                        <span className={s['rating-label']}>Qualidade:</span>
                        <div className={s['rating-stars-small']}>
                          {renderStars(review.quality_rating)}
                        </div>
                      </div>
                    )}
                    {review.fit_rating > 0 && (
                      <div className={s['rating-item']}>
                        <span className={s['rating-label']}>Ajuste:</span>
                        <div className={s['rating-stars-small']}>
                          {renderStars(review.fit_rating)}
                        </div>
                      </div>
                    )}
                    {review.satisfaction_rating > 0 && (
                      <div className={s['rating-item']}>
                        <span className={s['rating-label']}>Satisfação:</span>
                        <div className={s['rating-stars-small']}>
                          {renderStars(review.satisfaction_rating)}
                        </div>
                      </div>
                    )}
                  </div>

                  {review.review_image && (
                    <div className={s['review-image']}>
                      <img src={review.review_image} alt="Imagem da avaliação" />
                    </div>
                  )}
                </div>
              </div>

              <div className={s['review-actions']}>
                <button
                  onClick={() => {
                    setSelectedReview(review);
                    setShowReviewDetails(true);
                  }}
                  className={s['btn-view-details']}
                >
                  Ver Detalhes
                  <FiChevronRight />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className={s['reviews-empty']}>
            <div className={s['reviews-empty-icon']} aria-hidden>
              <FiStar />
            </div>
            {reviews.length === 0 ? (
              <>
                <h3 className={s['reviews-empty-title']}>Nenhuma avaliação ainda</h3>
                <p className={s['reviews-empty-desc']}>
                  As avaliações dos seus clientes aparecerão aqui após a entrega dos pedidos.
                </p>
              </>
            ) : (
              <>
                <h3 className={s['reviews-empty-title']}>Nenhuma avaliação encontrada</h3>
                <p className={s['reviews-empty-desc']}>
                  Nenhuma avaliação corresponde aos filtros selecionados. Tente ajustar a busca.
                </p>
                <button
                  className={s['reviews-empty-btn']}
                  onClick={() => { setSearchTerm(''); setRatingFilter('all'); setProductFilter('all'); setDateFrom(''); setDateTo(''); }}
                  type="button"
                >
                  <FiSearch /> Limpar filtros
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Modal de Detalhes da Avaliação */}
      {showReviewDetails && selectedReview && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowReviewDetails(false); }}>
          <div className="modal-content" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Detalhes da Avaliação</h2>
              <button
                className="modal-close"
                onClick={() => setShowReviewDetails(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <div className={s['review-detail-section']}>
                <h3>Produto</h3>
                <div className={s['detail-product']}>
                  {selectedReview.product_image && (
                    <img 
                      src={selectedReview.product_image} 
                      alt={selectedReview.product_name}
                      className={s['detail-product-image']}
                    />
                  )}
                  <div>
                    <p className={s['detail-product-name']}>{selectedReview.product_name}</p>
                    <p className={s['detail-product-id']}>ID: {selectedReview.product_id}</p>
                  </div>
                </div>
              </div>

              <div className={s['review-detail-section']}>
                <h3>Avaliação Geral</h3>
                <div className={s['detail-rating']}>
                  {renderStars(selectedReview.rating)}
                  <span className={s['detail-rating-value']}>{selectedReview.rating}.0</span>
                </div>
              </div>

              {selectedReview.content && (
                <div className={s['review-detail-section']}>
                  <h3>Comentário</h3>
                  <p className={s['detail-content']}>{selectedReview.content}</p>
                </div>
              )}

              <div className={s['review-detail-section']}>
                <h3>Avaliações Detalhadas</h3>
                <div className={s['detail-ratings-grid']}>
                  {selectedReview.quality_rating > 0 && (
                    <div className={s['detail-rating-item']}>
                      <span className={s['detail-rating-label']}>Qualidade</span>
                      <div className={s['detail-rating-stars']}>
                        {renderStars(selectedReview.quality_rating)}
                        <span>{selectedReview.quality_rating}.0</span>
                      </div>
                    </div>
                  )}
                  {selectedReview.fit_rating > 0 && (
                    <div className={s['detail-rating-item']}>
                      <span className={s['detail-rating-label']}>Ajuste</span>
                      <div className={s['detail-rating-stars']}>
                        {renderStars(selectedReview.fit_rating)}
                        <span>{selectedReview.fit_rating}.0</span>
                      </div>
                    </div>
                  )}
                  {selectedReview.satisfaction_rating > 0 && (
                    <div className={s['detail-rating-item']}>
                      <span className={s['detail-rating-label']}>Satisfação</span>
                      <div className={s['detail-rating-stars']}>
                        {renderStars(selectedReview.satisfaction_rating)}
                        <span>{selectedReview.satisfaction_rating}.0</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className={s['review-detail-section']}>
                <h3>Informações</h3>
                <div className={s['detail-grid']}>
                  <div className={s['detail-item']}>
                    <label>Avaliador:</label>
                    <span>{selectedReview.user_name}</span>
                  </div>
                  <div className={s['detail-item']}>
                    <label>Data:</label>
                    <span>{formatDate(selectedReview.created_at)}</span>
                  </div>
                  <div className={s['detail-item']}>
                    <label>Compra Verificada:</label>
                    <span>{selectedReview.is_verified_purchase ? 'Sim' : 'Não'}</span>
                  </div>
                  {selectedReview.order_id && (
                    <div className={s['detail-item']}>
                      <label>Pedido:</label>
                      <span>#{selectedReview.order_id}</span>
                    </div>
                  )}
                </div>
              </div>

              {selectedReview.review_image && (
                <div className={s['review-detail-section']}>
                  <h3>Imagem da Avaliação</h3>
                  <div className={s['detail-review-image']}>
                    <img src={selectedReview.review_image} alt="Imagem da avaliação" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


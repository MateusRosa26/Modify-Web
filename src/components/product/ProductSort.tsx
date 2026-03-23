import React from 'react';
import { FiArrowDown, FiArrowUp, FiStar, FiTrendingUp, FiTag, FiClock, FiZap } from 'react-icons/fi';
import type { SortOrder } from './ProductFilters';
import s from './ProductSort.module.css';

interface ProductSortProps {
  sortOrder?: SortOrder;
  onSortChange: (sortOrder: SortOrder) => void;
}

const SORT_OPTIONS: Array<{ value: SortOrder; label: string; icon: React.ReactNode }> = [
  {
    value: 'trending',
    label: 'Recomendados',
    icon: <FiZap />,
  },
  {
    value: 'newest',
    label: 'Novidades',
    icon: <FiClock />,
  },
  {
    value: 'discount_desc',
    label: 'Maiores descontos',
    icon: <FiTag />,
  },
  {
    value: 'price_asc',
    label: 'Preço: Menor para o maior',
    icon: <FiArrowUp />,
  },
  {
    value: 'price_desc',
    label: 'Preço: Maior para o menor',
    icon: <FiArrowDown />,
  },
  {
    value: 'rating_desc',
    label: 'Mais bem avaliados',
    icon: <FiStar />,
  },
  {
    value: 'sales_desc',
    label: 'Mais vendidos',
    icon: <FiTrendingUp />,
  },
];

export const ProductSort: React.FC<ProductSortProps> = ({ sortOrder, onSortChange }) => {
  return (
    <div className={s['product-sort']}>
      <label htmlFor="sort-select" className={s['product-sort-label']}>
        Ordenar por:
      </label>
      <div className={s['product-sort-select-wrapper']}>
        <select
          id="sort-select"
          className={s['product-sort-select']}
          value={sortOrder || 'trending'}
          onChange={(e) => onSortChange(e.target.value as SortOrder)}
          aria-label="Ordenar produtos"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className={s['product-sort-icon']}>
          {SORT_OPTIONS.find(opt => opt.value === (sortOrder || 'trending'))?.icon}
        </div>
      </div>
    </div>
  );
};

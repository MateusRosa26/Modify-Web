import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FiSearch, FiChevronDown } from 'react-icons/fi';
import { useStoreTagsFilter } from '@hooks/store/use-store-tags-filter';
import { useDebounce } from '@hooks/utils/useDebounce';
import s from './StoreTagFilters.module.css';

export type StoreSortOption = 'recommended' | 'rating' | 'az';

export interface StoreTagFiltersData {
  tags?: string[];
  search?: string;
  sort?: StoreSortOption;
}

interface StoreTagFiltersProps {
  filters: StoreTagFiltersData;
  onFiltersChange: (filters: StoreTagFiltersData) => void;
}

const SORT_OPTIONS: { value: StoreSortOption; label: string }[] = [
  { value: 'recommended', label: 'Recomendados' },
  { value: 'rating', label: 'Avaliação' },
  { value: 'az', label: 'A–Z' },
];

export const StoreTagFilters: React.FC<StoreTagFiltersProps> = ({ filters, onFiltersChange }) => {
  const [localFilters, setLocalFilters] = useState<StoreTagFiltersData>(filters);
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const [estiloOpen, setEstiloOpen] = useState(false);
  const estiloRef = useRef<HTMLDivElement>(null);
  const debouncedSearch = useDebounce(searchInput.trim(), 400);
  const { tags, isLoading } = useStoreTagsFilter();

  useEffect(() => {
    setLocalFilters(filters);
    setSearchInput(filters.search ?? '');
  }, [filters]);

  useEffect(() => {
    const next = { ...localFilters, search: debouncedSearch || undefined };
    setLocalFilters(next);
    onFiltersChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when debouncedSearch changes
  }, [debouncedSearch]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (estiloRef.current && !estiloRef.current.contains(e.target as Node)) {
        setEstiloOpen(false);
      }
    };
    if (estiloOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [estiloOpen]);

  const handleTagToggle = (tagValue: string) => {
    const currentTags = localFilters.tags || [];
    const newTags = currentTags.includes(tagValue)
      ? currentTags.filter(t => t !== tagValue)
      : [...currentTags, tagValue];
    const newFilters = { ...localFilters, tags: newTags.length > 0 ? newTags : undefined };
    setLocalFilters(newFilters);
    onFiltersChange(newFilters);
  };

  const handleSortChange = useCallback(
    (value: StoreSortOption) => {
      const newFilters = { ...localFilters, sort: value };
      setLocalFilters(newFilters);
      onFiltersChange(newFilters);
    },
    [localFilters, onFiltersChange]
  );

  const handleClearFilters = () => {
    setLocalFilters({});
    setSearchInput('');
    setEstiloOpen(false);
    onFiltersChange({});
  };

  const activeTagCount = localFilters.tags?.length ?? 0;
  const hasSearch = Boolean(localFilters.search?.trim());
  const hasNonDefaultSort = localFilters.sort && localFilters.sort !== 'recommended';
  const hasActiveFilters = activeTagCount > 0 || hasSearch || !!hasNonDefaultSort;

  const estiloLabel = activeTagCount > 0 ? `Estilos (${activeTagCount})` : 'Estilos';

  return (
    <div className={`${s['store-filters']} ${s['store-filters-inline']}`}>
      <div className={s['store-filters-search-wrap']}>
        <span className={s['store-filters-search-icon']} aria-hidden>
          <FiSearch size={18} />
        </span>
        <input
          type="search"
          className={s['store-filters-search']}
          placeholder="Buscar loja por nome..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Buscar loja por nome"
        />
      </div>

      <div className={s['store-filters-right']}>
      <div className={s['store-filters-sort']}>
        {SORT_OPTIONS.map((opt) => {
          const isSelected = (localFilters.sort ?? 'recommended') === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`${s['store-filters-sort-pill']} ${isSelected ? s.active : ''}`}
              onClick={() => handleSortChange(opt.value)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {!isLoading && tags.length > 0 && (
        <div className={s['store-filters-estilo-wrap']} ref={estiloRef}>
          <button
            type="button"
            className={`${s['store-filters-estilo-trigger']} ${estiloOpen ? s.open : ''} ${activeTagCount > 0 ? s['has-selection'] : ''}`}
            onClick={() => setEstiloOpen((v) => !v)}
            aria-expanded={estiloOpen}
            aria-haspopup="true"
          >
            <span>{estiloLabel}</span>
            <FiChevronDown size={16} className={s['store-filters-estilo-chevron']} />
          </button>
          {estiloOpen && (
            <div className={s['store-filters-estilo-panel']} role="group" aria-label="Filtrar por estilo">
              {tags.map((tag) => {
                const isSelected = localFilters.tags?.includes(tag.value) ?? false;
                return (
                  <label key={tag.id} className={s['store-filters-estilo-option']}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleTagToggle(tag.value)}
                    />
                    <span>{tag.label}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {hasActiveFilters && (
        <button type="button" className={s['store-filters-clear']} onClick={handleClearFilters}>
          Limpar filtros
        </button>
      )}
      </div>
    </div>
  );
};

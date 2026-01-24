import React, { useState, useEffect, useCallback } from 'react';
import { FiSearch } from 'react-icons/fi';
import { useStoreTagsFilter } from '@hooks/store/use-store-tags-filter';
import { useDebounce } from '@hooks/utils/useDebounce';
import './StoreTagFilters.css';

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
    onFiltersChange({});
  };

  const activeTagCount = localFilters.tags?.length ?? 0;
  const hasSearch = Boolean(localFilters.search?.trim());
  const hasNonDefaultSort = localFilters.sort && localFilters.sort !== 'recommended';
  const hasActiveFilters = activeTagCount > 0 || hasSearch || !!hasNonDefaultSort;

  return (
    <div className="store-filters">
      <div className="store-filters-search-wrap">
        <span className="store-filters-search-icon" aria-hidden>
          <FiSearch size={18} />
        </span>
        <input
          type="search"
          className="store-filters-search"
          placeholder="Buscar loja por nome..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Buscar loja por nome"
        />
      </div>

      <div className="store-filters-row">
        <div className="store-filters-sort">
          <span className="store-filters-sort-label">Ordenar:</span>
          <div className="store-filters-sort-pills">
            {SORT_OPTIONS.map((opt) => {
              const isSelected = (localFilters.sort ?? 'recommended') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`store-filters-sort-pill ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSortChange(opt.value)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        {hasActiveFilters && (
          <button type="button" className="store-filters-clear" onClick={handleClearFilters}>
            Limpar filtros
          </button>
        )}
      </div>

      {!isLoading && tags.length > 0 && (
        <div className="store-filters-tags-wrap">
          <span className="store-filters-tags-label">Estilo:</span>
          <div className="store-filters-tags">
            {tags.map((tag) => {
              const isSelected = localFilters.tags?.includes(tag.value) ?? false;
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`store-filters-tag ${isSelected ? 'active' : ''}`}
                  onClick={() => handleTagToggle(tag.value)}
                  style={
                    isSelected
                      ? {
                          backgroundColor: tag.background_color || '#e6a57e',
                          color: tag.color || '#fff',
                          borderColor: tag.background_color || '#e6a57e',
                        }
                      : { borderColor: tag.background_color || '#e2e8f0' }
                  }
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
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
  const [isOpen, setIsOpen] = useState(false);
  const [localFilters, setLocalFilters] = useState<StoreTagFiltersData>(filters);
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const debouncedSearch = useDebounce(searchInput.trim(), 400);
  const { tags, isLoading } = useStoreTagsFilter();

  // Sincronizar filtros locais com props
  useEffect(() => {
    setLocalFilters(filters);
    setSearchInput(filters.search ?? '');
  }, [filters]);

  // Enviar busca com debounce (localFilters em closure é proposital para preservar tags/sort)
  useEffect(() => {
    const next = { ...localFilters, search: debouncedSearch || undefined };
    setLocalFilters(next);
    onFiltersChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only run when debouncedSearch changes
  }, [debouncedSearch]);

  const handleTagToggle = (tagValue: string) => {
    const currentTags = localFilters.tags || [];
    const newTags = currentTags.includes(tagValue)
      ? currentTags.filter(t => t !== tagValue)
      : [...currentTags, tagValue];

    const newFilters = {
      ...localFilters,
      tags: newTags.length > 0 ? newTags : undefined,
    };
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
    const clearedFilters: StoreTagFiltersData = {};
    setLocalFilters(clearedFilters);
    setSearchInput('');
    onFiltersChange(clearedFilters);
  };

  const activeTagCount = localFilters.tags?.length ?? 0;
  const hasSearch = Boolean(localFilters.search?.trim());
  const hasNonDefaultSort = localFilters.sort && localFilters.sort !== 'recommended';
  const hasActiveFilters = activeTagCount > 0 || hasSearch || !!hasNonDefaultSort;
  const activeFiltersCount = activeTagCount + (hasSearch ? 1 : 0) + (hasNonDefaultSort ? 1 : 0);

  const renderFiltersContent = () => (
    <>
      <div className="filter-section">
        <h3 className="filter-title">Busca por nome</h3>
        <input
          type="search"
          className="filter-search-input"
          placeholder="Nome da loja..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Buscar loja por nome"
        />
      </div>

      <div className="filter-section">
        <h3 className="filter-title">Ordenação</h3>
        <div className="filter-sort-options">
          {SORT_OPTIONS.map((opt) => {
            const isSelected = (localFilters.sort ?? 'recommended') === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`filter-sort-btn ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSortChange(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="filters-loading">
          <p>Carregando tags...</p>
        </div>
      ) : tags.length > 0 ? (
        <div className="filter-section">
          <h3 className="filter-title">Tags</h3>
          <div className="filter-tags-grid">
            {tags.map((tag) => {
              const isSelected = localFilters.tags?.includes(tag.value) || false;
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`filter-tag ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleTagToggle(tag.value)}
                  style={{
                    backgroundColor: isSelected ? (tag.background_color || '#e6a57e') : 'transparent',
                    color: isSelected ? (tag.color || '#fff') : '#1a202c',
                    borderColor: tag.background_color || '#e6a57e',
                  }}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </>
  );

  return (
    <div className="store-tag-filters">
      <div className="filters-header">
        <button
          type="button"
          className={`filters-toggle ${isOpen ? 'open' : ''} ${hasActiveFilters ? 'has-filters' : ''}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>Filtros</span>
          {hasActiveFilters && (
            <span className="filters-count">{activeFiltersCount}</span>
          )}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`filters-icon ${isOpen ? 'rotated' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        {hasActiveFilters && (
          <button type="button" className="clear-filters-btn" onClick={handleClearFilters}>
            Limpar filtros
          </button>
        )}
      </div>

      {isOpen && <div className="filters-content">{renderFiltersContent()}</div>}
    </div>
  );
};


import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FiSearch, FiChevronDown } from 'react-icons/fi';
import { useStoreTagsFilter } from '@hooks/store/use-store-tags-filter';
import { useDebounce } from '@hooks/utils/useDebounce';
import './StoreTagFilters.css';

export type StoreSortOption = 'recommended' | 'rating' | 'rating-asc' | 'az' | 'za';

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
  { value: 'rating', label: 'Melhor avaliados' },
  { value: 'rating-asc', label: 'Menor avaliação' },
  { value: 'az', label: 'A–Z' },
  { value: 'za', label: 'Z–A' },
];

export const StoreTagFilters: React.FC<StoreTagFiltersProps> = ({ filters, onFiltersChange }) => {
  const [localFilters, setLocalFilters] = useState<StoreTagFiltersData>(filters);
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const [estiloOpen, setEstiloOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const estiloRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    if (sortOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [sortOpen]);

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
  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === (localFilters.sort ?? 'recommended'))?.label ?? 'Ordenar';

  return (
    <div className="store-filters store-filters-inline">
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

      <div className="store-filters-right">
      {/* Desktop: pills de ordenação */}
      <div className="store-filters-sort store-filters-sort--desktop">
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

      {/* Mobile: dropdown de ordenação */}
      <div className="store-filters-sort-mobile" ref={sortRef}>
        <button
          type="button"
          className={`store-filters-sort-trigger${sortOpen ? ' open' : ''}${hasNonDefaultSort ? ' has-selection' : ''}`}
          onClick={() => { setSortOpen((v) => !v); setEstiloOpen(false); }}
          aria-expanded={sortOpen}
          aria-haspopup="true"
        >
          <span>{currentSortLabel}</span>
          <FiChevronDown size={14} className="store-filters-sort-chevron" />
        </button>
        {sortOpen && (
          <div className="store-filters-sort-panel" role="listbox" aria-label="Ordenar por">
            {SORT_OPTIONS.map((opt) => {
              const isSelected = (localFilters.sort ?? 'recommended') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`store-filters-sort-option${isSelected ? ' active' : ''}`}
                  onClick={() => { handleSortChange(opt.value); setSortOpen(false); }}
                >
                  {opt.label}
                  {isSelected && <span className="store-filters-sort-check" aria-hidden>&#10003;</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!isLoading && tags.length > 0 && (
        <div className="store-filters-estilo-wrap" ref={estiloRef}>
          <button
            type="button"
            className={`store-filters-estilo-trigger ${estiloOpen ? 'open' : ''} ${activeTagCount > 0 ? 'has-selection' : ''}`}
            onClick={() => { setEstiloOpen((v) => !v); setSortOpen(false); }}
            aria-expanded={estiloOpen}
            aria-haspopup="true"
          >
            <span>{estiloLabel}</span>
            <FiChevronDown size={16} className="store-filters-estilo-chevron" />
          </button>
          {estiloOpen && (
            <div className="store-filters-estilo-panel" role="group" aria-label="Filtrar por estilo">
              {tags.map((tag) => {
                const isSelected = localFilters.tags?.includes(tag.value) ?? false;
                return (
                  <label key={tag.id} className="store-filters-estilo-option">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleTagToggle(tag.value)}
                    />
                    <span>{tag.label.split(' - ')[0]}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {hasActiveFilters && (
        <button type="button" className="store-filters-clear" onClick={handleClearFilters}>
          Limpar filtros
        </button>
      )}
      </div>
    </div>
  );
};

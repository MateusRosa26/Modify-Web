import React, { useState, useEffect } from 'react';
import { useStoreTagsFilter } from '@hooks/store/use-store-tags-filter';
import './StoreTagFilters.css';

export interface StoreTagFiltersData {
  tags?: string[];
}

interface StoreTagFiltersProps {
  filters: StoreTagFiltersData;
  onFiltersChange: (filters: StoreTagFiltersData) => void;
}

export const StoreTagFilters: React.FC<StoreTagFiltersProps> = ({ filters, onFiltersChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localFilters, setLocalFilters] = useState<StoreTagFiltersData>(filters);
  const { tags, isLoading } = useStoreTagsFilter();

  // Sincronizar filtros locais com props
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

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

  const handleClearFilters = () => {
    const clearedFilters: StoreTagFiltersData = {};
    setLocalFilters(clearedFilters);
    onFiltersChange(clearedFilters);
  };

  const hasActiveFilters = (localFilters.tags && localFilters.tags.length > 0);

  return (
    <div className="store-tag-filters">
      <div className="filters-header">
        <button
          className={`filters-toggle ${isOpen ? 'open' : ''} ${hasActiveFilters ? 'has-filters' : ''}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>Filtros</span>
          {hasActiveFilters && (
            <span className="filters-count">{localFilters.tags?.length || 0}</span>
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
          <button className="clear-filters-btn" onClick={handleClearFilters}>
            Limpar filtros
          </button>
        )}
      </div>

      {isOpen && (
        <div className="filters-content">
          {isLoading ? (
            <div className="filters-loading">
              <p>Carregando filtros...</p>
            </div>
          ) : tags.length === 0 ? (
            <div className="filters-empty">
              <p>Nenhuma tag disponível no momento.</p>
            </div>
          ) : (
            <div className="filter-section">
              <h3 className="filter-title">Tags</h3>
              <div className="filter-tags-grid">
                {tags.map((tag) => {
                  const isSelected = localFilters.tags?.includes(tag.value) || false;
                  return (
                    <button
                      key={tag.id}
                      className={`filter-tag ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleTagToggle(tag.value)}
                      style={{
                        backgroundColor: isSelected 
                          ? (tag.background_color || '#e6a57e') 
                          : 'transparent',
                        color: isSelected 
                          ? (tag.color || '#fff') 
                          : '#1a202c',
                        borderColor: tag.background_color || '#e6a57e',
                      }}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useStoreSections } from '../hooks/use-store-sections';
import { useSectionProducts } from '../hooks/use-section-products';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../utils/formatters';
import { FiEye, FiEyeOff, FiTrash2, FiEdit2, FiPlus, FiX, FiMove } from 'react-icons/fi';
import VoltarIcon from '../assets/Icons/Icones Principais/Voltar.svg?url';
import './StoreSections.css';

// Componente para card de seção ordenável
interface SortableSectionCardProps {
  section: {
    id: string;
    name: string;
    section_type: 'AUTO' | 'MANUAL' | 'FILTER';
    description: string | null;
    product_count?: number;
    is_active: boolean;
  };
  onToggleVisibility: (id: string, currentStatus: boolean) => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

const SortableSectionCard: React.FC<SortableSectionCardProps> = ({
  section,
  onToggleVisibility,
  onSelect,
  onDelete,
  isDeleting,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`section-card ${isDragging ? 'dragging' : ''}`}
    >
      <div className="section-card-header">
        <div className="section-title-row">
          <button
            className="drag-handle"
            {...attributes}
            {...listeners}
            aria-label="Arrastar para reordenar"
            title="Arrastar para reordenar"
          >
            <FiMove />
          </button>
          <h3>{section.name}</h3>
          <span className={`section-badge ${section.section_type.toLowerCase()}`}>
            {section.section_type === 'AUTO' ? 'Automática' : 'Manual'}
          </span>
        </div>
        <div className="section-actions">
          <button
            className="btn-icon"
            onClick={() => onToggleVisibility(section.id, section.is_active)}
            title={section.is_active ? 'Ocultar' : 'Mostrar'}
          >
            {section.is_active ? <FiEye /> : <FiEyeOff />}
          </button>
          <button
            className="btn-icon"
            onClick={() => onSelect(section.id)}
            title="Ver detalhes"
          >
            <FiEdit2 />
          </button>
          <button
            className="btn-icon btn-danger"
            onClick={() => onDelete(section.id)}
            disabled={isDeleting || (section.product_count && section.product_count > 0)}
            title={
              section.product_count && section.product_count > 0
                ? `Não é possível excluir: seção contém ${section.product_count} ${section.product_count === 1 ? 'produto' : 'produtos'}`
                : 'Excluir'
            }
          >
            <FiTrash2 />
          </button>
        </div>
      </div>
      {section.section_type === 'AUTO' && !section.description ? (
        <p className="section-description">
          Seção automática para produtos da categoria {section.name}
        </p>
      ) : section.description ? (
        <p className="section-description">{section.description}</p>
      ) : null}
      <div className="section-footer">
        <span className="product-count">
          {section.product_count || 0} {section.product_count === 1 ? 'produto' : 'produtos'}
        </span>
      </div>
    </div>
  );
};

// Componente para item de produto ordenável
interface SortableProductItemProps {
  product: {
    id: string;
    product_id: string;
    product?: {
      id: string;
      name: string;
      price: number;
      sale_price: number | null;
      product_images?: Array<{
        id: string;
        image: string;
        is_primary: boolean;
      }>;
    };
  };
  sectionType: 'AUTO' | 'MANUAL' | 'FILTER';
  onRemove: (productId: string) => void;
  onMove: (productId: string, productName: string) => void;
}

const SortableProductItem: React.FC<SortableProductItemProps> = ({
  product,
  sectionType,
  onRemove,
  onMove,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.product_id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`product-item ${isDragging ? 'dragging' : ''}`}
    >
      <button
        className="drag-handle product-drag-handle"
        {...attributes}
        {...listeners}
        aria-label="Arrastar para reordenar"
        title="Arrastar para reordenar"
      >
        <FiMove />
      </button>
      <div className="product-image">
        {product.product?.product_images?.find((img) => img.is_primary)?.image ? (
          <img
            src={product.product.product_images.find((img) => img.is_primary)?.image}
            alt={product.product.name}
          />
        ) : (
          <div className="no-image">Sem imagem</div>
        )}
      </div>
      <div className="product-info">
        <h4>{product.product?.name || 'Produto'}</h4>
        <div className="product-price-container">
          {product.product?.sale_price && product.product.sale_price < product.product.price ? (
            <>
              <span className="product-price-original">
                {formatCurrency(product.product.price)}
              </span>
              <span className="product-price-sale">
                {formatCurrency(product.product.sale_price)}
              </span>
              <span className="product-badge-promo">Promoção</span>
            </>
          ) : (
            <span className="product-price">
              {formatCurrency(product.product?.price || 0)}
            </span>
          )}
        </div>
      </div>
      {sectionType !== 'AUTO' && (
        <div className="product-actions">
          <button
            className="btn-icon"
            onClick={() => onMove(product.product_id, product.product?.name || 'Produto')}
            title="Mover para outra seção"
          >
            <FiMove />
          </button>
          <button
            className="btn-icon btn-danger"
            onClick={() => onRemove(product.product_id)}
            title="Remover"
          >
            <FiTrash2 />
          </button>
        </div>
      )}
    </div>
  );
};

export const StoreSections: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    sections,
    isLoading,
    error,
    createSection,
    updateSection,
    deleteSection,
    toggleSectionVisibility,
    updateSectionsOrder,
    isCreating,
    isUpdating,
    isDeleting,
    isReordering,
  } = useStoreSections();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [sellerId, setSellerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });

  const { products: sectionProducts, isLoading: isLoadingProducts, addProduct, removeProduct, updateProductOrder, moveProductToSection, getAvailableProducts, isReordering: isReorderingProducts, isMoving: isMovingProduct } = useSectionProducts(selectedSection);
  const [showAddProducts, setShowAddProducts] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<any[]>([]);
  const [isLoadingAvailable, setIsLoadingAvailable] = useState(false);
  const [productToMove, setProductToMove] = useState<{ productId: string; productName: string } | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });

  // Configurar sensors para drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Requer 8px de movimento antes de ativar o drag
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Buscar seller_id
  useEffect(() => {
    const fetchSellerId = async () => {
      if (!user) return;

      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (sellerProfile) {
        setSellerId(sellerProfile.id);
      }
    };

    fetchSellerId();
  }, [user]);

  // Buscar produtos disponíveis quando abrir modal
  useEffect(() => {
    if (showAddProducts && sellerId && selectedSection) {
      setIsLoadingAvailable(true);
      getAvailableProducts(sellerId)
        .then(setAvailableProducts)
        .catch(console.error)
        .finally(() => setIsLoadingAvailable(false));
    }
  }, [showAddProducts, sellerId, selectedSection, getAvailableProducts]);

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSection({
        name: formData.name,
        description: formData.description || undefined,
        section_type: 'MANUAL',
      });
      setFormData({ name: '', description: '' });
      setShowCreateForm(false);
    } catch (error: any) {
      alert(`Erro ao criar seção: ${error.message}`);
    }
  };

  const handleUpdateSection = async (id: string, updates: any) => {
    try {
      await updateSection({ id, data: updates });
      setEditingSection(null);
    } catch (error: any) {
      alert(`Erro ao atualizar seção: ${error.message}`);
    }
  };

  const handleDeleteSection = async (id: string) => {
    const section = sections.find((s) => s.id === id);
    
    // Verificar se seção tem produtos
    if (section && section.product_count && section.product_count > 0) {
      alert(
        `Não é possível excluir esta seção pois ela contém ${section.product_count} ${section.product_count === 1 ? 'produto' : 'produtos'}. Remova todos os produtos antes de excluir a seção.`
      );
      return;
    }

    if (!confirm('Tem certeza que deseja excluir esta seção? Esta ação não pode ser desfeita.')) {
      return;
    }

    try {
      await deleteSection(id);
      if (selectedSection === id) {
        setSelectedSection(null);
      }
    } catch (error: any) {
      alert(`Erro ao deletar seção: ${error.message}`);
    }
  };

  const handleToggleVisibility = async (id: string, currentStatus: boolean) => {
    try {
      await toggleSectionVisibility({ id, isActive: !currentStatus });
    } catch (error: any) {
      alert(`Erro ao alterar visibilidade: ${error.message}`);
    }
  };

  // Handler para quando o drag termina (seções)
  const handleDragEnd = async (event: any) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return; // Não houve mudança de posição
    }

    const oldIndex = sections.findIndex((section) => section.id === active.id);
    const newIndex = sections.findIndex((section) => section.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return; // Índices inválidos
    }

    // Criar nova ordem
    const newOrder = arrayMove(sections, oldIndex, newIndex);
    const sectionIds = newOrder.map((section) => section.id);

    try {
      await updateSectionsOrder(sectionIds);
      setSaveStatus({ type: 'success', message: 'Ordem das seções atualizada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar ordem: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
      // A query será atualizada automaticamente pelo React Query
    }
  };

  // Handler para quando o drag termina (produtos)
  const handleProductDragEnd = async (event: any) => {
    const { active, over } = event;

    if (!over || active.id === over.id || !selectedSection) {
      return; // Não houve mudança de posição ou seção não selecionada
    }

    const oldIndex = sectionProducts.findIndex((product) => product.product_id === active.id);
    const newIndex = sectionProducts.findIndex((product) => product.product_id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return; // Índices inválidos
    }

    // Criar nova ordem
    const newOrder = arrayMove(sectionProducts, oldIndex, newIndex);
    const productIds = newOrder.map((sp) => sp.product_id);

    try {
      await updateProductOrder(productIds);
      setSaveStatus({ type: 'success', message: 'Ordem dos produtos atualizada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar ordem dos produtos: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
      // A query será atualizada automaticamente pelo React Query
    }
  };

  const handleAddProduct = async (productId: string) => {
    if (!selectedSection) return;

    try {
      await addProduct({ productId });
      // Atualizar lista de produtos disponíveis
      if (sellerId) {
        const updated = await getAvailableProducts(sellerId);
        setAvailableProducts(updated);
      }
      setSaveStatus({ type: 'success', message: 'Produto adicionado com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao adicionar produto: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleRemoveProduct = async (productId: string) => {
    if (!selectedSection) return;

    try {
      await removeProduct(productId);
      // Atualizar lista de produtos disponíveis
      if (sellerId) {
        const updated = await getAvailableProducts(sellerId);
        setAvailableProducts(updated);
      }
      setSaveStatus({ type: 'success', message: 'Produto removido com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao remover produto: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleMoveProduct = async (toSectionId: string) => {
    if (!productToMove || !selectedSection) return;

    try {
      await moveProductToSection({
        productId: productToMove.productId,
        fromSectionId: selectedSection,
        toSectionId,
      });
      setProductToMove(null);
      setSaveStatus({ type: 'success', message: 'Produto movido com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
      // A query será atualizada automaticamente pelo React Query
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao mover produto: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  if (isLoading) {
    return (
      <div className="store-sections-loading">
        <div className="loading-spinner"></div>
        <p>Carregando seções...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="store-sections-error">
        <h2>Erro ao carregar seções</h2>
        <p>{error.message}</p>
        <button onClick={() => navigate('/area-do-vendedor')}>Voltar ao Dashboard</button>
      </div>
    );
  }

  const selectedSectionData = sections.find((s) => s.id === selectedSection);

  return (
    <div className="store-sections">
      <div className="store-sections-container">
        {/* Status Notification */}
        {saveStatus.type && (
          <div className={`status-notification ${saveStatus.type}`}>
            <span>{saveStatus.message}</span>
            <button onClick={() => setSaveStatus({ type: null, message: '' })}>
              <FiX />
            </button>
          </div>
        )}

        {/* Loading Overlay durante reordenação */}
        {(isReordering || isReorderingProducts) && (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p>Salvando ordem...</p>
          </div>
        )}

        {/* Header */}
        <div className="store-sections-header">
          <button className="back-button" onClick={() => navigate('/area-do-vendedor')}>
            <img src={VoltarIcon} alt="Voltar" />
          </button>
          <h1>Seções da Loja</h1>
          <div className="header-spacer"></div>
        </div>

      {/* Create Section Form */}
      {showCreateForm && (
        <div className="create-section-card">
          <div className="card-header">
            <h2>Criar Nova Seção</h2>
            <button className="btn-close" onClick={() => setShowCreateForm(false)}>
              <FiX />
            </button>
          </div>
          <form onSubmit={handleCreateSection} className="create-section-form">
            <div className="form-group">
              <label htmlFor="section-name">Nome da seção *</label>
              <input
                id="section-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex: Promoções, Novidades"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="section-description">Descrição (opcional)</label>
              <textarea
                id="section-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descreva esta seção"
                rows={3}
              />
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowCreateForm(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={isCreating}>
                {isCreating ? 'Criando...' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sections List */}
      <div className="sections-container">
        <div className="sections-header-row">
          <h2 className="sections-title">Suas Seções ({sections.length})</h2>
          <button
            className="btn-primary btn-new-section"
            onClick={() => setShowCreateForm(true)}
            disabled={isCreating}
          >
            <FiPlus /> Nova Seção
          </button>
        </div>

        {sections.length === 0 ? (
          <div className="empty-state">
            <p>Você ainda não tem seções criadas.</p>
            <button className="btn-primary" onClick={() => setShowCreateForm(true)}>
              <FiPlus /> Criar Primeira Seção
            </button>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sections.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="sections-grid">
                {sections.map((section) => (
                  <SortableSectionCard
                    key={section.id}
                    section={section}
                    onToggleVisibility={handleToggleVisibility}
                    onSelect={setSelectedSection}
                    onDelete={handleDeleteSection}
                    isDeleting={isDeleting}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Section Detail Modal */}
      {selectedSection && selectedSectionData && (
        <div className="section-detail-modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{selectedSectionData.name}</h2>
              <button className="btn-close" onClick={() => setSelectedSection(null)}>
                <FiX />
              </button>
            </div>

            <div className="modal-body">
              {/* Section Info */}
              <div className="section-info-card">
                <div className="info-header">
                  <h3>Informações</h3>
                  <button
                    className="btn-secondary btn-sm"
                    onClick={() => setEditingSection(selectedSection)}
                  >
                    <FiEdit2 /> Editar
                  </button>
                </div>
                {editingSection === selectedSection ? (
                  <div className="edit-form">
                    <div className="form-group">
                      <label>Nome</label>
                      <input
                        type="text"
                        defaultValue={selectedSectionData.name}
                        onBlur={(e) => {
                          if (e.target.value !== selectedSectionData.name) {
                            handleUpdateSection(selectedSection, { name: e.target.value });
                          }
                        }}
                      />
                    </div>
                    <div className="form-group">
                      <label>Descrição</label>
                      <textarea
                        defaultValue={selectedSectionData.description || ''}
                        onBlur={(e) => {
                          if (e.target.value !== (selectedSectionData.description || '')) {
                            handleUpdateSection(selectedSection, { description: e.target.value });
                          }
                        }}
                        rows={3}
                      />
                    </div>
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setEditingSection(null)}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="info-content">
                    <p className="info-item">
                      <strong>Tipo:</strong> {selectedSectionData.section_type === 'AUTO' ? 'Automática' : 'Manual'}
                    </p>
                    <p className="info-item">
                      <strong>Produtos:</strong> {selectedSectionData.product_count || 0} produtos nesta seção
                    </p>
                    {selectedSectionData.description && (
                      <p className="info-item">
                        <strong>Descrição:</strong> {selectedSectionData.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Products List */}
              <div className="products-section">
                <div className="products-header">
                  <h3>Produtos</h3>
                  {selectedSectionData.section_type !== 'AUTO' && (
                    <button
                      className="btn-primary btn-sm"
                      onClick={() => setShowAddProducts(true)}
                    >
                      <FiPlus /> Adicionar
                    </button>
                  )}
                </div>
                {selectedSectionData.section_type === 'AUTO' && (
                  <p className="auto-section-notice">
                    Esta é uma seção automática. Os produtos são adicionados automaticamente com base na categoria. 
                    Você pode reordenar os produtos arrastando-os para personalizar a ordem de exibição.
                  </p>
                )}

                {isLoadingProducts ? (
                  <p>Carregando produtos...</p>
                ) : sectionProducts.length === 0 ? (
                  <p className="empty-state">Nenhum produto nesta seção</p>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleProductDragEnd}
                  >
                    <SortableContext
                      items={sectionProducts.map((sp) => sp.product_id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="products-list">
                        {sectionProducts.map((sp) => (
                          <SortableProductItem
                            key={sp.id}
                            product={sp}
                            sectionType={selectedSectionData.section_type}
                            onRemove={handleRemoveProduct}
                            onMove={(productId, productName) => setProductToMove({ productId, productName })}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>

              {/* Delete Section Button */}
              <div className="delete-section">
                {selectedSectionData.product_count && selectedSectionData.product_count > 0 ? (
                  <div className="delete-section-warning">
                    <p className="warning-message">
                      ⚠️ Esta seção contém {selectedSectionData.product_count} {selectedSectionData.product_count === 1 ? 'produto' : 'produtos'}. 
                      Remova todos os produtos antes de excluir a seção.
                    </p>
                    <button
                      className="btn-danger btn-full"
                      disabled={true}
                      title="Não é possível excluir seção com produtos"
                    >
                      <FiTrash2 /> Excluir Seção
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn-danger btn-full"
                    onClick={() => handleDeleteSection(selectedSection)}
                    disabled={isDeleting}
                  >
                    <FiTrash2 /> Excluir Seção
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Products Modal */}
      {showAddProducts && sellerId && (
        <div className="add-products-modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Adicionar Produtos</h2>
              <button className="btn-close" onClick={() => setShowAddProducts(false)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              {isLoadingAvailable ? (
                <p>Carregando produtos...</p>
              ) : availableProducts.length === 0 ? (
                <p className="empty-state">Todos os produtos já estão nesta seção</p>
              ) : (
                <div className="available-products-list">
                  {availableProducts.map((product) => (
                    <div key={product.id} className="product-item">
                      <div className="product-image">
                        {product.product_images?.find((img: any) => img.is_primary)?.image ? (
                          <img
                            src={product.product_images.find((img: any) => img.is_primary)?.image}
                            alt={product.name}
                          />
                        ) : (
                          <div className="no-image">Sem imagem</div>
                        )}
                      </div>
                      <div className="product-info">
                        <h4>{product.name}</h4>
                        <div className="product-price-container">
                          {product.sale_price && product.sale_price < product.price ? (
                            <>
                              <span className="product-price-original">
                                {formatCurrency(product.price)}
                              </span>
                              <span className="product-price-sale">
                                {formatCurrency(product.sale_price)}
                              </span>
                              <span className="product-badge-promo">Promoção</span>
                            </>
                          ) : (
                            <span className="product-price">
                              {formatCurrency(product.price || 0)}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        className="btn-primary btn-sm"
                        onClick={() => handleAddProduct(product.id)}
                      >
                        <FiPlus /> Adicionar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Move Product Modal */}
      {productToMove && (
        <div className="move-product-modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Mover Produto</h2>
              <button className="btn-close" onClick={() => setProductToMove(null)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <p className="move-product-info">
                Mover <strong>{productToMove.productName}</strong> para qual seção?
              </p>
              <div className="sections-select-list">
                {sections
                  .filter((section) => section.id !== selectedSection)
                  .map((section) => (
                    <button
                      key={section.id}
                      className="section-select-item"
                      onClick={() => handleMoveProduct(section.id)}
                      disabled={isMovingProduct}
                    >
                      <div className="section-select-info">
                        <h4>{section.name}</h4>
                        <span className={`section-badge ${section.section_type.toLowerCase()}`}>
                          {section.section_type === 'AUTO' ? 'Automática' : 'Manual'}
                        </span>
                      </div>
                      <span className="section-product-count">
                        {section.product_count || 0} {section.product_count === 1 ? 'produto' : 'produtos'}
                      </span>
                    </button>
                  ))}
                {sections.filter((section) => section.id !== selectedSection).length === 0 && (
                  <p className="empty-state">Não há outras seções disponíveis</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};


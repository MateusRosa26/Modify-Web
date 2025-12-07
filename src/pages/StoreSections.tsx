import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStoreSections } from '../hooks/use-store-sections';
import { useSectionProducts } from '../hooks/use-section-products';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../utils/formatters';
import { FiEye, FiEyeOff, FiTrash2, FiEdit2, FiPlus, FiX } from 'react-icons/fi';
import VoltarIcon from '../assets/Icons/Icones Principais/Voltar.svg?url';
import './StoreSections.css';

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
    isCreating,
    isUpdating,
    isDeleting,
  } = useStoreSections();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [sellerId, setSellerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });

  const { products: sectionProducts, isLoading: isLoadingProducts, addProduct, removeProduct, getAvailableProducts } = useSectionProducts(selectedSection);
  const [showAddProducts, setShowAddProducts] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<any[]>([]);
  const [isLoadingAvailable, setIsLoadingAvailable] = useState(false);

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
  }, [showAddProducts, sellerId, selectedSection]);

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

  const handleAddProduct = async (productId: string) => {
    if (!selectedSection) return;

    try {
      await addProduct({ productId });
      // Atualizar lista de produtos disponíveis
      if (sellerId) {
        const updated = await getAvailableProducts(sellerId);
        setAvailableProducts(updated);
      }
    } catch (error: any) {
      alert(`Erro ao adicionar produto: ${error.message}`);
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
    } catch (error: any) {
      alert(`Erro ao remover produto: ${error.message}`);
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
          <div className="sections-grid">
            {sections.map((section) => (
              <div key={section.id} className="section-card">
                <div className="section-card-header">
                  <div className="section-title-row">
                    <h3>{section.name}</h3>
                    <span className={`section-badge ${section.section_type.toLowerCase()}`}>
                      {section.section_type === 'AUTO' ? 'Automática' : 'Manual'}
                    </span>
                  </div>
                  <div className="section-actions">
                    <button
                      className="btn-icon"
                      onClick={() => handleToggleVisibility(section.id, section.is_active)}
                      title={section.is_active ? 'Ocultar' : 'Mostrar'}
                    >
                      {section.is_active ? <FiEye /> : <FiEyeOff />}
                    </button>
                    <button
                      className="btn-icon"
                      onClick={() => setSelectedSection(section.id)}
                      title="Ver detalhes"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      className="btn-icon btn-danger"
                      onClick={() => handleDeleteSection(section.id)}
                      disabled={isDeleting}
                      title="Excluir"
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
            ))}
          </div>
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
                  </p>
                )}

                {isLoadingProducts ? (
                  <p>Carregando produtos...</p>
                ) : sectionProducts.length === 0 ? (
                  <p className="empty-state">Nenhum produto nesta seção</p>
                ) : (
                  <div className="products-list">
                    {sectionProducts.map((sp) => (
                      <div key={sp.id} className="product-item">
                        <div className="product-image">
                          {sp.product?.product_images?.find((img) => img.is_primary)?.image ? (
                            <img
                              src={sp.product.product_images.find((img) => img.is_primary)?.image}
                              alt={sp.product.name}
                            />
                          ) : (
                            <div className="no-image">Sem imagem</div>
                          )}
                        </div>
                        <div className="product-info">
                          <h4>{sp.product?.name || 'Produto'}</h4>
                          <p className="product-price">
                            {formatCurrency(sp.product?.sale_price || sp.product?.price || 0)}
                          </p>
                        </div>
                        {selectedSectionData.section_type !== 'AUTO' && (
                          <button
                            className="btn-icon btn-danger"
                            onClick={() => handleRemoveProduct(sp.product_id)}
                            title="Remover"
                          >
                            <FiTrash2 />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Delete Section Button */}
              <div className="delete-section">
                <button
                  className="btn-danger btn-full"
                  onClick={() => handleDeleteSection(selectedSection)}
                  disabled={isDeleting}
                >
                  <FiTrash2 /> Excluir Seção
                </button>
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
                        <p className="product-price">
                          {formatCurrency(product.sale_price || product.price)}
                        </p>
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
      </div>
    </div>
  );
};


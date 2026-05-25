// =====================================================
// PASSO 2: SELEÇÃO DE CATEGORIA
// =====================================================

import React from 'react';
import { useProductCategories } from '@hooks/product/use-product-categories';

// Imports dos ícones de categorias
import ModaPetIcon from '@assets/Icons/Categorias/moda pet.svg?url';
import MacacoesIcon from '@assets/Icons/Categorias/Macacoes.svg?url';
import CamisetasETopsIcon from '@assets/Icons/Categorias/Camisetas e Tops.svg?url';
import BlusasECamisasIcon from '@assets/Icons/Categorias/Blusas e Camisas.svg?url';
import CalcasIcon from '@assets/Icons/Categorias/Calcas.svg?url';
import ShortsEBermudasIcon from '@assets/Icons/Categorias/Shorts e Bermudas.svg?url';
import CasacosEJaquetasIcon from '@assets/Icons/Categorias/Casacos e Jaquetas.svg?url';
import CalcadosIcon from '@assets/Icons/Categorias/Calcados.svg?url';
import BolsasEAcessoriosIcon from '@assets/Icons/Categorias/Bolsas e Acessorios.svg?url';
import IntimaEHomewearIcon from '@assets/Icons/Categorias/Intima e Homewear.svg?url';
import PraiaIcon from '@assets/Icons/Categorias/Praia.svg?url';
import InfantilIcon from '@assets/Icons/Categorias/infantil.svg?url';
import VestidosIcon from '@assets/Icons/Categorias/Vestidos.svg?url';
import SaiasIcon from '@assets/Icons/Categorias/Saias.svg?url';


// Import do ícone de dica
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';

interface StepProps {
  data: any;
  onUpdate: (updates: any) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  errors: any;
  isLoading?: boolean;
}

// Ordem customizada das categorias para gênero MASCULINO (de cima para baixo, da esquerda para direita)
const CATEGORY_ORDER_MASCULINO = [
  'Camisetas e Tops',
  'Blusas e Camisas',
  'Casacos e Jaquetas',
  'Calças',
  'Shorts e Bermudas',
  'Calçados',
  'Macacões',
  'Praia',
  'Bolsas e Acessórios',
  'Bolsas e Acessorios',
  'Íntima e Homewear',
  'Intima e Homewear'
];

// Ordem customizada das categorias para gênero FEMININO (de cima para baixo, da esquerda para direita)
const CATEGORY_ORDER_FEMININO = [
  'Camisetas e Tops',
  'Blusas e Camisas',
  'Casacos e Jaquetas',
  'Calças',
  'Shorts e Bermudas',
  'Calçados',
  'Saias',
  'Vestidos',
  'Macacões',
  'Praia',
  'Bolsas e Acessórios',
  'Bolsas e Acessorios',
  'Íntima e Homewear',
  'Intima e Homewear'
];

// Categorias que devem ser ocultadas
const HIDDEN_CATEGORIES = ['Infantil', 'Moda Pet', 'moda pet'];

// Função para ordenar categorias conforme a ordem customizada baseada no gênero
const sortCategoriesByCustomOrder = (categories: any[], gender?: string) => {
  if (!categories) return [];
  
  // Seleciona a ordem baseada no gênero
  const order = gender === 'FEMININO' ? CATEGORY_ORDER_FEMININO : CATEGORY_ORDER_MASCULINO;
  
  return [...categories].sort((a, b) => {
    const indexA = order.findIndex(
      name => name.toLowerCase() === a.name.toLowerCase()
    );
    const indexB = order.findIndex(
      name => name.toLowerCase() === b.name.toLowerCase()
    );
    
    // Se ambas estão na lista de ordem, ordena pela posição
    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }
    
    // Se apenas A está na lista, vem primeiro
    if (indexA !== -1) return -1;
    
    // Se apenas B está na lista, vem primeiro
    if (indexB !== -1) return 1;
    
    // Se nenhuma está na lista, mantém ordem original
    return 0;
  });
};

// Função para mapear o nome da categoria para o ícone SVG correspondente
const getCategoryIcon = (categoryName: string): string => {
  const iconMap: { [key: string]: string } = {
    'Moda Pet': ModaPetIcon,
    'Macacões': MacacoesIcon,
    'Macacoes': MacacoesIcon,
    'Camisetas e Tops': CamisetasETopsIcon,
    'Blusas e Camisas': BlusasECamisasIcon,
    'Calças': CalcasIcon,
    'Calcas': CalcasIcon,
    'Shorts e Bermudas': ShortsEBermudasIcon,
    'Casacos e Jaquetas': CasacosEJaquetasIcon,
    'Calçados': CalcadosIcon,
    'Calcados': CalcadosIcon,
    'Bolsas e Acessórios': BolsasEAcessoriosIcon,
    'Bolsas e Acessorios': BolsasEAcessoriosIcon,
    'Íntima e Homewear': IntimaEHomewearIcon,
    'Intima e Homewear': IntimaEHomewearIcon,
    'Praia': PraiaIcon,
    'Infantil': InfantilIcon,
    'Vestidos': VestidosIcon,
    'Saias': SaiasIcon,
  };

  // Tenta encontrar o mapeamento exato
  if (iconMap[categoryName]) {
    return iconMap[categoryName];
  }

  // Tenta encontrar por correspondência parcial (case-insensitive)
  const normalizedName = categoryName.trim();
  for (const [key, value] of Object.entries(iconMap)) {
    if (key.toLowerCase().trim() === normalizedName.toLowerCase()) {
      return value;
    }
  }

  // Fallback: retorna o primeiro ícone disponível ou um placeholder
  return ModaPetIcon;
};

const CategoryStepComponent: React.FC<StepProps> = ({
  data,
  onUpdate,
  errors
}) => {
  // Hooks devem ser chamados sempre no topo (antes de qualquer return) - Regras do React
  const { data: categories, isLoading: categoriesLoading, error: categoriesError } = useProductCategories(data.primaryGender ?? '');

  const handleCategorySelect = React.useCallback((categoryId: string, categoryName: string) => {
    try {
      console.log('🔍 CategoryStep - Selecionando categoria:', {
        categoryId,
        categoryName,
        currentGender: data.primaryGender,
        currentCategoryId: data.categoryId
      });
      
      // Verificar se os dados são válidos antes de atualizar
      if (!categoryId || !categoryName) {
        console.error('❌ CategoryStep - Dados inválidos:', { categoryId, categoryName });
        return;
      }

      if (!data.primaryGender) {
        console.error('❌ CategoryStep - Gênero não está definido!', data.primaryGender);
        alert('Por favor, selecione um gênero primeiro.');
        return;
      }

      console.log('🔍 CategoryStep - Chamando onUpdate com:', { categoryId, categoryName });
      
      onUpdate({
        categoryId,
        categoryName,
        // Limpar subcategoria ao trocar de categoria para evitar subcategoria inválida
        subcategoryId: null,
        subcategoryName: null,
      });
      
      console.log('✅ CategoryStep - Categoria selecionada com sucesso');
    } catch (error) {
      console.error('❌ CategoryStep - Erro ao selecionar categoria:', error);
      // Não propagar o erro, apenas logar para evitar quebrar a aplicação
    }
  }, [onUpdate, data.primaryGender, data.categoryId]);

  // Exibir mensagem quando gênero não foi selecionado (após hooks, conforme regras do React)
  if (!data.primaryGender) {
    return (
      <div className="category-step">
        <div className="step-header">
          <h3>Categoria</h3>
          <p>Por favor, selecione um gênero primeiro</p>
        </div>
        <div className="error-message">
          <p>Nenhum gênero foi selecionado. Por favor, volte e selecione um gênero.</p>
        </div>
      </div>
    );
  }

  if (categoriesLoading) {
    return (
      <div className="category-step">
        <div className="step-header">
          <p>Carregando categorias...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (categoriesError) {
    return (
      <div className="category-step">
        <div className="step-header">
          <p>Erro ao carregar categorias</p>
        </div>
        <div className="error-message">
          <p>Erro: {categoriesError.message}</p>
        </div>
      </div>
    );
  }


  // Verificar se categories está definido
  if (!categories || categories.length === 0) {
    return (
      <div className="category-step">
        <div className="step-header">
          <h3>Categoria</h3>
          <p>Nenhuma categoria disponível</p>
        </div>
        <div className="error-message">
          <p>Não foi possível carregar as categorias. Por favor, tente novamente.</p>
        </div>
      </div>
    );
  }

  // Filtrar categorias ocultas (Infantil e Moda Pet)
  const filteredCategories = (categories || []).filter(category => {
    const categoryName = category.name?.toLowerCase().trim() || '';
    return !HIDDEN_CATEGORIES.some(hidden => 
      categoryName === hidden.toLowerCase().trim()
    );
  });

  // Ordenar categorias conforme a ordem customizada baseada no gênero
  const sortedCategories = sortCategoriesByCustomOrder(filteredCategories, data.primaryGender);

  // Verificar se há categorias após filtro e ordenação
  if (!sortedCategories || sortedCategories.length === 0) {
    return (
      <div className="category-step">
        <div className="step-header">
          <h3>Categoria</h3>
          <p>Nenhuma categoria disponível para este gênero</p>
        </div>
        <div className="error-message">
          <p>Não há categorias disponíveis para o gênero selecionado.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="category-step">
      <div className="step-header">
        <h3>Categoria</h3>
        <p>Qual categoria melhor descreve seu produto?</p>
        <p className="step-description">
          Baseado no gênero <strong>{data.primaryGender}</strong>, aqui estão as categorias disponíveis
        </p>
      </div>

      <div className="category-options">
        {sortedCategories.map((category) => {
          const iconPath = getCategoryIcon(category.name);
          return (
            <div 
              key={category.id}
              className={`category-option ${data.categoryId === category.id ? 'selected' : ''}`}
              onClick={() => handleCategorySelect(category.id, category.name)}
            >
              <div className="category-icon" style={{ width: '76px', height: '76px', minWidth: '76px', minHeight: '76px' }}>
                <img 
                  src={iconPath} 
                  alt={category.name}
                  style={{ 
                    width: category.name.toLowerCase().includes('praia') ? '50px' : '48px',
                    height: category.name.toLowerCase().includes('praia') ? '50px' : '48px',
                    minWidth: category.name.toLowerCase().includes('praia') ? '50px' : '48px',
                    minHeight: category.name.toLowerCase().includes('praia') ? '50px' : '48px',
                    maxWidth: category.name.toLowerCase().includes('praia') ? '50px' : '48px',
                    maxHeight: category.name.toLowerCase().includes('praia') ? '50px' : '48px'
                  }}
                  onError={(e) => {
                    // Fallback caso o ícone não seja encontrado
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const fallback = document.createElement('span');
                    fallback.textContent = '📦';
                    target.parentElement?.appendChild(fallback);
                  }}
                />
              </div>
              <div className="category-info">
                <h4>{category.name}</h4>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Escolha a categoria que melhor representa seu produto. 
          Isso ajuda os clientes a encontrar exatamente o que procuram.
        </div>
      </div>

      {/* Erros */}
      {errors.categoryId && (
        <div className="error-message">
          {errors.categoryId.map((error: string, index: number) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      )}
    </div>
  );
};

// Exportar com React.memo para evitar re-renders desnecessários
export const CategoryStep = React.memo(CategoryStepComponent);

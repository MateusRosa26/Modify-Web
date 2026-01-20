import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { 
  createCategorySizeTable, 
  createSubcategorySizeTable,
  updateCategorySizeTable,
  updateSubcategorySizeTable
} from '@lib/size-tables';
import { useProductCategories } from '@hooks/product/use-product-categories';
import { supabase } from '@lib/supabase';
import { SizeTableEditor, GenderConflictModal } from '../../size-tables';
import type { SizeTableEditorState, MeasurementValue, Gender } from '../../../lib/size-tables/types';
import { generateId } from '../../../lib/size-tables/utils/helpers';
import { useSizeTableDefaults } from '../../../hooks/size-tables/useSizeTableDefaults';

// Tipo SizeData (mesma estrutura de src/lib/size-tables.ts)
interface SizeData {
  size: string;
  measurements: string;
  bust_min?: number;
  bust_max?: number;
  waist_min?: number;
  waist_max?: number;
  hips_min?: number;
  hips_max?: number;
  length_min?: number;
  length_max?: number;
  sleeve_min?: number;
  sleeve_max?: number;
}

interface CreateSizeTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTableCreated: (tableId: string, tableType: 'category' | 'subcategory') => void;
  sellerId: string;
  categoryId: string;
  subcategoryId: string | null;
  gender: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  templateTable?: {
    id: string;
    name: string;
    description?: string;
    sizes: any[];
  } | null;
  editingTableId?: string | null;
  editingTableType?: 'category' | 'subcategory' | null;
}

// ============================================
// FUNÇÕES DE CONVERSÃO
// ============================================

// Converter template/SizeData para o formato do editor
function convertToEditorState(sizes: any[]): SizeTableEditorState {
  if (!sizes || sizes.length === 0) {
    return {
      columns: [{ id: generateId(), name: 'Medida 1' }],
      rows: [{ id: generateId(), name: '', measurements: {} }],
    };
  }

  // Detectar todas as medidas usadas
  const allMeasurements = new Set<string>();
  
  sizes.forEach((size: any) => {
    // Campos estruturados
    if (size.bust_min !== undefined || size.bust_max !== undefined) allMeasurements.add('Busto');
    if (size.waist_min !== undefined || size.waist_max !== undefined) allMeasurements.add('Cintura');
    if (size.hips_min !== undefined || size.hips_max !== undefined) allMeasurements.add('Quadril');
    if (size.length_min !== undefined || size.length_max !== undefined) allMeasurements.add('Comprimento');
    if (size.sleeve_min !== undefined || size.sleeve_max !== undefined) allMeasurements.add('Manga');
    
    // Parsear string de measurements para detectar medidas customizadas
    if (size.measurements && typeof size.measurements === 'string') {
      const rangePattern = /(\w+(?:\s+\w+)*)\s+\d+(?:[.,]\d+)?\s*-?\s*\d*(?:[.,]\d+)?\s*cm/gi;
      let match;
      while ((match = rangePattern.exec(size.measurements)) !== null) {
        const measureName = match[1].trim();
        // Normalizar nomes conhecidos
        const normalized = measureName.toLowerCase();
        if (normalized === 'busto' || normalized === 'peito' || normalized === 'torax') {
          allMeasurements.add('Busto');
        } else if (normalized === 'cintura') {
          allMeasurements.add('Cintura');
        } else if (normalized === 'quadril') {
          allMeasurements.add('Quadril');
        } else if (normalized === 'comprimento') {
          allMeasurements.add('Comprimento');
        } else if (normalized === 'manga') {
          allMeasurements.add('Manga');
        } else {
          allMeasurements.add(measureName);
        }
      }
    }
  });

  // Se não detectou nenhuma medida, criar uma coluna padrão
  if (allMeasurements.size === 0) {
    allMeasurements.add('Medida 1');
  }

  // Criar colunas
  const measurementArray = Array.from(allMeasurements);
  const columns = measurementArray.map(name => ({
    id: generateId(),
    name,
  }));

  // Criar mapeamento de nome para coluna ID
  const nameToColumnId: Record<string, string> = {};
  columns.forEach(col => {
    nameToColumnId[col.name.toLowerCase()] = col.id;
    // Adicionar aliases
    if (col.name.toLowerCase() === 'busto') {
      nameToColumnId['peito'] = col.id;
      nameToColumnId['torax'] = col.id;
    }
  });

  // Criar linhas
  const rows = sizes.map((size: any) => {
    const measurements: Record<string, MeasurementValue> = {};

    // Campos estruturados
    if (nameToColumnId['busto']) {
      if (size.bust_min !== undefined || size.bust_max !== undefined) {
        measurements[nameToColumnId['busto']] = { min: size.bust_min, max: size.bust_max };
      }
    }
    if (nameToColumnId['cintura']) {
      if (size.waist_min !== undefined || size.waist_max !== undefined) {
        measurements[nameToColumnId['cintura']] = { min: size.waist_min, max: size.waist_max };
      }
    }
    if (nameToColumnId['quadril']) {
      if (size.hips_min !== undefined || size.hips_max !== undefined) {
        measurements[nameToColumnId['quadril']] = { min: size.hips_min, max: size.hips_max };
      }
    }
    if (nameToColumnId['comprimento']) {
      if (size.length_min !== undefined || size.length_max !== undefined) {
        measurements[nameToColumnId['comprimento']] = { min: size.length_min, max: size.length_max };
      }
    }
    if (nameToColumnId['manga']) {
      if (size.sleeve_min !== undefined || size.sleeve_max !== undefined) {
        measurements[nameToColumnId['manga']] = { min: size.sleeve_min, max: size.sleeve_max };
      }
    }

    // Parsear medidas customizadas da string
    if (size.measurements && typeof size.measurements === 'string') {
      const rangePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*cm/gi;
      const singlePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*cm/gi;
      
      let match;
      const processed = new Set<string>();
      
      // Ranges primeiro
      while ((match = rangePattern.exec(size.measurements)) !== null) {
        const measureName = match[1].trim().toLowerCase();
        const colId = nameToColumnId[measureName];
        if (colId && !measurements[colId]) {
          measurements[colId] = {
            min: parseFloat(match[2].replace(',', '.')),
            max: parseFloat(match[3].replace(',', '.')),
          };
          processed.add(measureName);
        }
      }
      
      // Valores únicos
      while ((match = singlePattern.exec(size.measurements)) !== null) {
        const measureName = match[1].trim().toLowerCase();
        if (!processed.has(measureName)) {
          const colId = nameToColumnId[measureName];
          if (colId && !measurements[colId]) {
            const value = parseFloat(match[2].replace(',', '.'));
            measurements[colId] = { min: value, max: value };
          }
        }
      }
    }

    return {
      id: generateId(),
      name: size.size || size.name || '',
      measurements,
    };
  });

  return { columns, rows };
}

// Converter estado do editor de volta para SizeData[]
function convertFromEditorState(state: SizeTableEditorState): SizeData[] {
  // Mapear nomes de colunas para campos legado
  const columnNameToField: Record<string, string> = {};
  
  state.columns.forEach(column => {
    const normalizedName = column.name.toLowerCase().trim();
    
    if (normalizedName === 'busto' || normalizedName === 'peito' || normalizedName === 'torax') {
      columnNameToField[column.id] = 'bust';
    } else if (normalizedName === 'cintura') {
      columnNameToField[column.id] = 'waist';
    } else if (normalizedName === 'quadril') {
      columnNameToField[column.id] = 'hips';
    } else if (normalizedName === 'comprimento') {
      columnNameToField[column.id] = 'length';
    } else if (normalizedName === 'manga') {
      columnNameToField[column.id] = 'sleeve';
    }
  });

  return state.rows.map(row => {
    const sizeData: SizeData = {
      size: row.name,
      measurements: '',
    };

    const measurementsParts: string[] = [];

    // Converter medidas
    state.columns.forEach(column => {
      const value = row.measurements[column.id];
      if (!value) return;
      
      const hasMin = value.min !== undefined;
      const hasMax = value.max !== undefined;
      
      if (!hasMin && !hasMax) return;

      // Campos legado
      const field = columnNameToField[column.id];
      if (field === 'bust') {
        sizeData.bust_min = value.min;
        sizeData.bust_max = value.max;
      } else if (field === 'waist') {
        sizeData.waist_min = value.min;
        sizeData.waist_max = value.max;
      } else if (field === 'hips') {
        sizeData.hips_min = value.min;
        sizeData.hips_max = value.max;
      } else if (field === 'length') {
        sizeData.length_min = value.min;
        sizeData.length_max = value.max;
      } else if (field === 'sleeve') {
        sizeData.sleeve_min = value.min;
        sizeData.sleeve_max = value.max;
      }

      // String de measurements
      if (hasMin && hasMax && value.min === value.max) {
        measurementsParts.push(`${column.name} ${value.min}cm`);
      } else if (hasMin && hasMax) {
        measurementsParts.push(`${column.name} ${value.min}-${value.max}cm`);
      } else if (hasMin) {
        measurementsParts.push(`${column.name} ${value.min}cm`);
      } else if (hasMax) {
        measurementsParts.push(`${column.name} ${value.max}cm`);
      }
    });

    sizeData.measurements = measurementsParts.join(', ');

    return sizeData;
  });
}

// ============================================
// COMPONENTE PRINCIPAL
// ============================================

const CreateSizeTableModal: React.FC<CreateSizeTableModalProps> = ({
  isOpen,
  onClose,
  onTableCreated,
  sellerId,
  categoryId,
  subcategoryId,
  gender,
  templateTable,
  editingTableId,
  editingTableType
}) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editorState, setEditorState] = useState<SizeTableEditorState>({
    columns: [{ id: generateId(), name: 'Busto' }, { id: generateId(), name: 'Cintura' }],
    rows: [{ id: generateId(), name: '', measurements: {} }],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Estados para seleção de categoria/subcategoria
  const [selectedTableType, setSelectedTableType] = useState<'category' | 'subcategory'>(
    editingTableType || (subcategoryId ? 'subcategory' : 'category')
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(categoryId || '');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(subcategoryId || null);
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState<string[]>(subcategoryId ? [subcategoryId] : []);
  const [selectedGenders, setSelectedGenders] = useState<('FEMININO' | 'MASCULINO' | 'UNISEX')[]>([gender]);
  
  // Buscar categorias
  const primaryGender = selectedGenders.length > 0 ? selectedGenders[0] : null;
  const { data: categoriesFromHook = [] } = useProductCategories(primaryGender);
  
  const { data: allCategories = [] } = useQuery({
    queryKey: ['all-product-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: selectedGenders.length === 0,
    staleTime: 5 * 60 * 1000,
  });
  
  const allCategoriesList = selectedGenders.length > 0 ? categoriesFromHook : allCategories;
  
  // Filtrar categorias ocultas
  const HIDDEN_CATEGORIES = ['Infantil', 'Moda Pet', 'moda pet'];
  const filteredCategoriesList = allCategoriesList.filter(category => {
    const categoryName = category.name?.toLowerCase().trim() || '';
    return !HIDDEN_CATEGORIES.some(hidden => 
      categoryName === hidden.toLowerCase().trim()
    );
  });
  
  // Ordem customizada das categorias
  const CATEGORY_ORDER = [
    'Camisetas e Tops', 'Blusas e Camisas', 'Calças', 'Calcas',
    'Shorts e Bermudas', 'Saias', 'Vestidos', 'Praia',
    'Casacos e Jaquetas', 'Macacões', 'Macacoes', 'Calçados', 'Calcados',
    'Bolsas e Acessórios', 'Bolsas e Acessorios', 'Íntima e Homewear', 'Intima e Homewear'
  ];
  
  const categories = [...filteredCategoriesList].sort((a, b) => {
    const indexA = CATEGORY_ORDER.findIndex(n => n.toLowerCase() === a.name.toLowerCase());
    const indexB = CATEGORY_ORDER.findIndex(n => n.toLowerCase() === b.name.toLowerCase());
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return 0;
  });
  
  // Buscar subcategorias
  const { data: subcategories = [] } = useQuery({
    queryKey: ['all-subcategories', selectedCategoryId],
    queryFn: async () => {
      if (!selectedCategoryId) return [];
      const { data, error } = await supabase
        .from('product_subcategories')
        .select('*')
        .eq('category_id', selectedCategoryId)
        .eq('is_active', true)
        .order('name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedCategoryId,
  });
  
  const filteredSubcategories = useMemo(() => {
    if (!selectedCategoryId) return [];
    const filtered = subcategories.filter(sub => sub.category_id === selectedCategoryId);
    const isOutros = (n: string): boolean => {
      const normalized = n.toLowerCase().trim();
      return normalized === 'outros' || normalized === 'outro' || normalized === 'outras' || normalized === 'outra';
    };
    return [...filtered].sort((a, b) => {
      const aIsOutros = isOutros(a.name || '');
      const bIsOutros = isOutros(b.name || '');
      if (aIsOutros && bIsOutros) return 0;
      if (aIsOutros) return 1;
      if (bIsOutros) return -1;
      return (a.name || '').localeCompare(b.name || '', 'pt-BR');
    });
  }, [subcategories, selectedCategoryId]);

  // Obter nome da categoria selecionada
  const selectedCategoryName = useMemo(() => {
    const cat = categories.find(c => c.id === selectedCategoryId);
    return cat?.name || '';
  }, [categories, selectedCategoryId]);

  // Obter nome da subcategoria selecionada (primeira se múltiplas)
  const selectedSubcategoryName = useMemo(() => {
    const subId = selectedSubcategoryIds[0] || selectedSubcategoryId;
    if (!subId) return undefined;
    const sub = filteredSubcategories.find(s => s.id === subId);
    return sub?.name;
  }, [filteredSubcategories, selectedSubcategoryIds, selectedSubcategoryId]);

  // Hook para carregar defaults baseados na categoria/subcategoria/gênero
  const {
    defaultEditorState,
    hasDefaults,
    genderConflict,
    needsGenderSelection,
    selectGenderForDefaults,
    resetGenderSelection,
  } = useSizeTableDefaults({
    categoryName: selectedCategoryName,
    subcategoryName: selectedSubcategoryName,
    genders: selectedGenders as Gender[],
  });

  // Estado para controlar o modal de conflito de gênero
  const [showGenderConflictModal, setShowGenderConflictModal] = useState(false);

  // Verificar se precisa mostrar modal de conflito quando gêneros mudam
  useEffect(() => {
    if (isOpen && !templateTable && !editingTableId && needsGenderSelection && selectedGenders.length > 1) {
      setShowGenderConflictModal(true);
    }
  }, [isOpen, templateTable, editingTableId, needsGenderSelection, selectedGenders.length]);

  // Handler para quando usuário seleciona gênero no modal de conflito
  const handleGenderConflictConfirm = useCallback((selectedGender: Gender) => {
    selectGenderForDefaults(selectedGender);
    setShowGenderConflictModal(false);
  }, [selectGenderForDefaults]);

  // Handler para fechar modal de conflito sem selecionar
  const handleGenderConflictClose = useCallback(() => {
    setShowGenderConflictModal(false);
  }, []);

  // Carregar dados da tabela quando estiver editando
  const tableLoadedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || !editingTableId || !editingTableType) {
      tableLoadedRef.current = null;
      return;
    }
    
    // Evitar carregar múltiplas vezes para o mesmo ID
    if (tableLoadedRef.current === editingTableId) return;
    
    const loadTableData = async () => {
      try {
        setIsLoading(true);
        let tableData;
        
        if (editingTableType === 'category') {
          const { data, error } = await supabase
            .from('category_size_tables')
            .select('*')
            .eq('id', editingTableId)
            .single();
          
          if (error) throw error;
          tableData = data;
        } else {
          const { data, error } = await supabase
            .from('subcategory_size_tables')
            .select('*')
            .eq('id', editingTableId)
            .single();
          
          if (error) throw error;
          tableData = data;
        }
        
        // Verificar se modal ainda está aberto antes de atualizar estado
        if (tableData && isOpen) {
          setName(tableData.name || '');
          setDescription(tableData.description || '');
          setEditorState(convertToEditorState(tableData.sizes || []));
          setSelectedGenders([tableData.gender]);
          
          // Atualizar categoria/subcategoria com os dados da tabela
          if (editingTableType === 'category' && tableData.category_id) {
            setSelectedCategoryId(tableData.category_id);
          } else if (editingTableType === 'subcategory' && tableData.subcategory_id) {
            setSelectedSubcategoryId(tableData.subcategory_id);
            setSelectedSubcategoryIds([tableData.subcategory_id]);
            // Também precisamos da categoria para o select funcionar
            if (tableData.subcategory_id) {
              // Buscar a categoria da subcategoria
              const { data: subData } = await supabase
                .from('product_subcategories')
                .select('category_id')
                .eq('id', tableData.subcategory_id)
                .single();
              
              if (subData?.category_id) {
                setSelectedCategoryId(subData.category_id);
              }
            }
          }
          
          tableLoadedRef.current = editingTableId;
        }
      } catch (err) {
        console.error('Erro ao carregar tabela:', err);
        if (isOpen) {
          setError('Erro ao carregar dados da tabela');
        }
      } finally {
        if (isOpen) {
          setIsLoading(false);
        }
      }
    };
    
    loadTableData();
  }, [isOpen, editingTableId, editingTableType]);

  // Carregar defaults quando categoria/subcategoria/gênero mudam (apenas para nova tabela, não template e não edição)
  const prevDefaultEditorState = useRef<SizeTableEditorState | null>(null);
  useEffect(() => {
    if (!isOpen || templateTable || editingTableId) return;
    
    // Comparar com estado anterior para evitar loops
    const defaultStateStr = JSON.stringify(defaultEditorState);
    const prevStateStr = JSON.stringify(prevDefaultEditorState.current);
    
    if (hasDefaults && defaultEditorState && defaultStateStr !== prevStateStr) {
      prevDefaultEditorState.current = defaultEditorState;
      setEditorState(defaultEditorState);
    }
  }, [isOpen, templateTable, editingTableId, hasDefaults, defaultEditorState]);

  // Inicializar valores quando modal abre (apenas uma vez quando abre)
  const hasInitialized = useRef(false);
  useEffect(() => {
    if (isOpen && !hasInitialized.current) {
      if (editingTableId && editingTableType) {
        setSelectedTableType(editingTableType);
        setSelectedCategoryId(categoryId || '');
        setSelectedSubcategoryId(subcategoryId || null);
        setSelectedSubcategoryIds(subcategoryId ? [subcategoryId] : []);
        setSelectedGenders([gender]);
      } else {
        setSelectedTableType(subcategoryId ? 'subcategory' : 'category');
        setSelectedCategoryId(categoryId || '');
        setSelectedSubcategoryId(subcategoryId || null);
        setSelectedSubcategoryIds(subcategoryId ? [subcategoryId] : []);
        setSelectedGenders([gender]);
      }
      hasInitialized.current = true;
    } else if (!isOpen) {
      hasInitialized.current = false;
    }
  }, [isOpen, editingTableId, editingTableType, categoryId, subcategoryId, gender]);
  
  // Resetar subcategorias quando categoria muda (apenas quando não está editando)
  const prevCategoryId = useRef<string>('');
  useEffect(() => {
    if (editingTableId || selectedTableType !== 'subcategory') return;
    
    if (selectedCategoryId !== prevCategoryId.current) {
      prevCategoryId.current = selectedCategoryId;
      if (selectedCategoryId) {
        setSelectedSubcategoryIds(prev => {
          const validIds = prev.filter(id => filteredSubcategories.some(sub => sub.id === id));
          return validIds.length !== prev.length ? validIds : prev;
        });
      } else {
        setSelectedSubcategoryIds([]);
      }
    }
  }, [selectedCategoryId, filteredSubcategories, editingTableId, selectedTableType]);
  
  // Inicializar com template se fornecido (apenas quando modal abre)
  const templateInitialized = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      templateInitialized.current = false;
      return;
    }
    
    if (templateInitialized.current) return;
    
    if (templateTable && !editingTableId) {
      setName(`${templateTable.name} (Editada)`);
      setDescription(templateTable.description || '');
      setEditorState(convertToEditorState(templateTable.sizes));
      templateInitialized.current = true;
    } else if (!templateTable && !editingTableId) {
      // Resetar nome e descrição, mas NÃO o editorState
      // O editorState será preenchido pelo efeito de defaults
      setName('');
      setDescription('');
      templateInitialized.current = true;
    }
  }, [isOpen, templateTable, editingTableId]);

  const handleEditorStateChange = useCallback((newState: SizeTableEditorState) => {
    setEditorState(newState);
  }, []);

  const validateForm = (): string | null => {
    if (!sellerId) return 'Dados incompletos. Recarregue a página.';
    if (!selectedCategoryId) return 'Selecione uma categoria';
    
    if (selectedTableType === 'subcategory') {
      if (editingTableId) {
        if (!selectedSubcategoryId) return 'Selecione uma subcategoria';
      } else {
        if (selectedSubcategoryIds.length === 0) return 'Selecione pelo menos uma subcategoria';
      }
    }

    if (selectedGenders.length === 0) return 'Selecione pelo menos um gênero';
    if (name.trim().length < 3) return 'Nome deve ter pelo menos 3 caracteres';
    
    // Validar editor state
    if (editorState.rows.length === 0) return 'Adicione pelo menos um tamanho';
    
    const sizeNames = editorState.rows.map(r => r.name.trim().toUpperCase()).filter(n => n.length > 0);
    const duplicates = sizeNames.filter((n, i) => sizeNames.indexOf(n) !== i);
    if (duplicates.length > 0) return 'Tamanhos duplicados não são permitidos';
    
    const emptySizes = editorState.rows.filter(r => !r.name.trim());
    if (emptySizes.length > 0) return 'Todos os tamanhos devem ter um nome';

    return null;
  };

  const handleSave = async () => {
    setError(null);
    
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);

    try {
      // Converter estado do editor para o formato esperado
      const validSizes = convertFromEditorState(editorState)
        .filter(s => s.size.trim().length > 0);

      let result;
      
      if (editingTableId && editingTableType) {
        console.log('📝 Atualizando tabela:', { editingTableId, editingTableType });
        
        // Preparar dados para atualização
        // Converter description vazio para null (não undefined) para evitar problemas com Supabase
        const descriptionValue = description.trim() || null;
        
        const tableData = {
          name: name.trim(),
          description: descriptionValue,
          sizes: validSizes,
          gender: selectedGenders[0],
        };
        
        console.log('📦 Dados para atualização:', {
          name: tableData.name,
          description: tableData.description,
          sizesCount: tableData.sizes.length,
          gender: tableData.gender
        });
        
        if (editingTableType === 'subcategory') {
          result = await updateSubcategorySizeTable(editingTableId, {
            name: tableData.name,
            description: tableData.description,
            sizes: tableData.sizes,
            gender: tableData.gender
          });
        } else {
          result = await updateCategorySizeTable(editingTableId, {
            name: tableData.name,
            description: tableData.description,
            sizes: tableData.sizes,
            gender: tableData.gender
          });
        }
        
        console.log('✅ Tabela atualizada com sucesso:', result);
      } else {
        if (selectedGenders.length === 0) {
          throw new Error('Selecione pelo menos um gênero');
        }
        
        const allResults: any[] = [];
        
        for (const genderToCreate of selectedGenders) {
          const tableData = {
            name: name.trim(),
            description: description.trim() || undefined,
            sizes: validSizes,
            gender: genderToCreate,
            created_by: sellerId
          };
          
          if (selectedTableType === 'subcategory') {
            if (selectedSubcategoryIds.length === 0) {
              throw new Error('Nenhuma subcategoria selecionada');
            }
            const createPromises = selectedSubcategoryIds.map(subId => 
              createSubcategorySizeTable(subId, tableData)
            );
            const results = await Promise.all(createPromises);
            allResults.push(...results);
          } else {
            const createdTable = await createCategorySizeTable(selectedCategoryId, tableData);
            allResults.push(createdTable);
          }
        }
        
        result = allResults[0];
      }

      // Invalidar queries
      if (selectedTableType === 'subcategory' && selectedSubcategoryIds.length > 0) {
        selectedSubcategoryIds.forEach(subId => {
          selectedGenders.forEach(g => {
            queryClient.invalidateQueries({ 
              queryKey: ['product-size-tables', subId, selectedCategoryId, g, sellerId] 
            });
          });
        });
      } else {
        selectedGenders.forEach(g => {
          queryClient.invalidateQueries({ 
            queryKey: ['product-size-tables', selectedSubcategoryId, selectedCategoryId, g, sellerId] 
          });
        });
      }
      queryClient.invalidateQueries({ queryKey: ['seller-size-tables'] });

      onTableCreated(result.id, editingTableType || selectedTableType);

      // Reset form
      setName('');
      setDescription('');
      setEditorState({
        columns: [{ id: generateId(), name: 'Busto' }, { id: generateId(), name: 'Cintura' }],
        rows: [{ id: generateId(), name: '', measurements: {} }],
      });
      setSelectedSubcategoryIds([]);
      setError(null);
    } catch (err) {
      console.error('Erro ao salvar tabela:', err);
      
      let errorMessage = 'Erro ao salvar tabela. Tente novamente.';
      
      if (err instanceof Error) {
        errorMessage = err.message;
        
        // Mensagens mais amigáveis para erros comuns
        if (err.message.includes('Já existe uma tabela')) {
          errorMessage = err.message; // Manter mensagem customizada
        } else if (err.message.includes('Nenhuma linha foi atualizada')) {
          errorMessage = 'Não foi possível encontrar a tabela para atualizar. Verifique se ela ainda existe.';
        } else if (err.message.includes('PGRST116')) {
          errorMessage = 'Erro ao salvar: nenhuma linha foi encontrada. Verifique se você tem permissão para editar esta tabela.';
        } else if (err.message.includes('406')) {
          errorMessage = 'Erro ao salvar: requisição não aceita. Verifique os dados e tente novamente.';
        } else if (err.message.includes('limitação no banco de dados')) {
          errorMessage = err.message; // Manter mensagem customizada sobre constraint
        } else if (err.message.includes('permission') || err.message.includes('permissão') || err.message.includes('RLS')) {
          errorMessage = 'Você não tem permissão para criar/editar esta tabela. Verifique as políticas de segurança.';
        } else if (err.message.includes('Nenhuma subcategoria selecionada')) {
          errorMessage = 'Selecione pelo menos uma subcategoria antes de criar a tabela.';
        } else if (err.message.includes('Selecione pelo menos um gênero')) {
          errorMessage = 'Selecione pelo menos um gênero antes de criar a tabela.';
        }
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setName('');
      setDescription('');
      setEditorState({
        columns: [{ id: generateId(), name: 'Busto' }, { id: generateId(), name: 'Cintura' }],
        rows: [{ id: generateId(), name: '', measurements: {} }],
      });
      setSelectedSubcategoryIds([]);
      setError(null);
      setShowGenderConflictModal(false);
      resetGenderSelection();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose} style={{ 
      position: 'fixed', 
      top: 0, 
      left: 0, 
      right: 0, 
      bottom: 0, 
      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      zIndex: 1000,
      padding: '1rem'
    }}>
      <div 
        className="modal-content" 
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '1200px', 
          width: '100%',
          maxHeight: '90vh',
          backgroundColor: '#fff',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div className="modal-header" style={{
          padding: '1.5rem',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0
        }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#1a1a1a' }}>
            {editingTableId ? 'Editar Tabela de Tamanhos' : 'Criar Nova Tabela de Tamanhos'}
          </h3>
          <button 
            className="modal-close" 
            onClick={handleClose}
            disabled={isLoading}
            aria-label="Fechar modal"
            style={{
              background: 'none',
              border: 'none',
              fontSize: '1.5rem',
              color: '#6b7280',
              cursor: 'pointer',
              padding: '0.25rem 0.5rem',
              borderRadius: '6px'
            }}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ 
          maxHeight: 'calc(90vh - 120px)', 
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '1.5rem',
          boxSizing: 'border-box'
        }}>
          {error && (
            <div className="error-message" style={{ 
              padding: '0.75rem', 
              marginBottom: '1rem', 
              backgroundColor: '#fee2e2', 
              color: '#dc2626', 
              borderRadius: '6px' 
            }}>
              {error}
            </div>
          )}

          {templateTable && (
            <div style={{ 
              padding: '0.75rem', 
              marginBottom: '1rem', 
              backgroundColor: '#dbeafe', 
              color: '#1e40af', 
              borderRadius: '6px',
              fontSize: '0.875rem'
            }}>
              Usando tabela "{templateTable.name}" como template. Você pode editar os valores abaixo.
            </div>
          )}

          {/* Tipo de Tabela */}
          {!editingTableId && (
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                Tipo de Tabela *
              </label>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <label style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  cursor: 'pointer',
                  padding: '0.75rem',
                  border: `2px solid ${selectedTableType === 'category' ? '#e6a57e' : '#d1d5db'}`,
                  borderRadius: '6px',
                  backgroundColor: selectedTableType === 'category' ? '#fef9f5' : 'transparent',
                  flex: 1
                }}>
                  <input
                    type="radio"
                    checked={selectedTableType === 'category'}
                    onChange={() => {
                      setSelectedTableType('category');
                      setSelectedSubcategoryId(null);
                      setSelectedSubcategoryIds([]);
                    }}
                    disabled={isLoading}
                  />
                  <span>Categoria</span>
                </label>
                <label style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  cursor: 'pointer',
                  padding: '0.75rem',
                  border: `2px solid ${selectedTableType === 'subcategory' ? '#e6a57e' : '#d1d5db'}`,
                  borderRadius: '6px',
                  backgroundColor: selectedTableType === 'subcategory' ? '#fef9f5' : 'transparent',
                  flex: 1
                }}>
                  <input
                    type="radio"
                    checked={selectedTableType === 'subcategory'}
                    onChange={() => setSelectedTableType('subcategory')}
                    disabled={isLoading}
                  />
                  <span>Subcategoria</span>
                </label>
              </div>
            </div>
          )}

          {/* Gênero */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Gênero * {!editingTableId && selectedGenders.length > 0 && `(${selectedGenders.length} selecionado${selectedGenders.length > 1 ? 's' : ''})`}
            </label>
            {editingTableId ? (
              <div style={{
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                backgroundColor: '#f3f4f6',
                color: '#6b7280'
              }}>
                {selectedGenders[0] === 'FEMININO' ? 'Feminino' : selectedGenders[0] === 'MASCULINO' ? 'Masculino' : 'Unissex'}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                {(['UNISEX', 'FEMININO', 'MASCULINO'] as const).map((genderOption) => (
                  <label
                    key={genderOption}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      padding: '0.75rem 1rem',
                      border: `2px solid ${selectedGenders.includes(genderOption) ? '#e6a57e' : '#d1d5db'}`,
                      borderRadius: '6px',
                      backgroundColor: selectedGenders.includes(genderOption) ? '#fef9f5' : 'transparent'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedGenders.includes(genderOption)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedGenders([...selectedGenders, genderOption]);
                        } else {
                          if (selectedGenders.length > 1) {
                            setSelectedGenders(selectedGenders.filter(g => g !== genderOption));
                          }
                        }
                      }}
                      disabled={isLoading}
                    />
                    <span style={{ fontWeight: selectedGenders.includes(genderOption) ? 600 : 400 }}>
                      {genderOption === 'FEMININO' ? 'Feminino' : genderOption === 'MASCULINO' ? 'Masculino' : 'Unissex'}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {!editingTableId && selectedGenders.length > 1 && (
              <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6b7280', fontStyle: 'italic' }}>
                Uma tabela será criada para cada gênero selecionado.
              </p>
            )}
          </div>

          {/* Categoria */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Categoria *
            </label>
            <select
              value={selectedCategoryId}
              onChange={(e) => {
                setSelectedCategoryId(e.target.value);
                setSelectedSubcategoryId(null);
                setSelectedSubcategoryIds([]);
              }}
              disabled={isLoading || !!editingTableId}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                backgroundColor: editingTableId ? '#f3f4f6' : '#fff'
              }}
            >
              <option value="">Selecione uma categoria</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Subcategoria */}
          {selectedTableType === 'subcategory' && (
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                {editingTableId ? 'Subcategoria *' : 'Subcategorias * (selecione uma ou mais)'}
              </label>
              {!selectedCategoryId ? (
                <p style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#6b7280', backgroundColor: '#f3f4f6', borderRadius: '6px' }}>
                  Selecione uma categoria primeiro
                </p>
              ) : filteredSubcategories.length === 0 ? (
                <p style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#6b7280', backgroundColor: '#f3f4f6', borderRadius: '6px' }}>
                  Nenhuma subcategoria disponível para esta categoria
                </p>
              ) : editingTableId ? (
                <select
                  value={selectedSubcategoryId || ''}
                  onChange={(e) => setSelectedSubcategoryId(e.target.value || null)}
                  disabled={isLoading || !!editingTableId || !selectedCategoryId}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '1rem',
                    backgroundColor: '#f3f4f6'
                  }}
                >
                  <option value="">Selecione uma subcategoria</option>
                  {filteredSubcategories.map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              ) : (
                <div style={{
                  maxHeight: '200px',
                  overflowY: 'auto',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  padding: '0.5rem',
                  backgroundColor: '#fff'
                }}>
                  {filteredSubcategories.map(sub => (
                    <label
                      key={sub.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.75rem',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        borderRadius: '4px'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedSubcategoryIds.includes(sub.id)}
                        onChange={(e) => {
                          if (isLoading) return;
                          if (e.target.checked) {
                            setSelectedSubcategoryIds([...selectedSubcategoryIds, sub.id]);
                          } else {
                            setSelectedSubcategoryIds(selectedSubcategoryIds.filter(id => id !== sub.id));
                          }
                        }}
                        disabled={isLoading || !selectedCategoryId}
                      />
                      <span style={{ fontSize: '0.875rem', color: '#374151' }}>{sub.name}</span>
                    </label>
                  ))}
                </div>
              )}
              {!editingTableId && selectedSubcategoryIds.length > 0 && (
                <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6b7280' }}>
                  {selectedSubcategoryIds.length} subcategoria(s) selecionada(s)
                </p>
              )}
            </div>
          )}

          {/* Nome da Tabela */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Nome da Tabela *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Tabela Padrão Feminino"
              disabled={isLoading}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem'
              }}
            />
          </div>

          {/* Descrição */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Descrição (opcional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição da tabela de tamanhos"
              disabled={isLoading}
              rows={2}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                resize: 'vertical'
              }}
            />
          </div>

          {/* ============================================ */}
          {/* NOVO: Editor de Tabela Estilo Planilha */}
          {/* ============================================ */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.75rem', fontWeight: 600 }}>
              Tamanhos e Medidas *
            </label>
            <SizeTableEditor
              initialState={editorState}
              onStateChange={handleEditorStateChange}
              disabled={isLoading}
              autoLoadDefaults={false}
            />
          </div>

          {/* Botões */}
          <div style={{ 
            display: 'flex', 
            gap: '1rem', 
            justifyContent: 'flex-end', 
            marginTop: '2rem', 
            paddingTop: '1.5rem', 
            borderTop: '1px solid #e5e7eb'
          }}>
            <button
              type="button"
              onClick={handleClose}
              disabled={isLoading}
              className="btn-outline"
              style={{ padding: '0.75rem 1.5rem' }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading}
              className="btn-primary"
              style={{ padding: '0.75rem 1.5rem' }}
            >
              {isLoading ? 'Salvando...' : 'Salvar Tabela'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Conflito de Gênero */}
      <GenderConflictModal
        isOpen={showGenderConflictModal}
        onClose={handleGenderConflictClose}
        onConfirm={handleGenderConflictConfirm}
        categoryName={selectedCategoryName}
        conflictingGenders={genderConflict.conflictingGenders}
        defaultsPerGender={genderConflict.defaultsPerGender}
      />
    </div>
  );
};

export default CreateSizeTableModal;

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

  console.log('🔄 [convertFromEditorState] Iniciando conversão. Estado do editor:', {
    columnsCount: state.columns.length,
    rowsCount: state.rows.length,
    columns: state.columns.map(c => ({ id: c.id, name: c.name })),
    rows: state.rows.map(r => ({
      name: r.name,
      measurementsKeys: Object.keys(r.measurements),
      measurements: r.measurements
    }))
  });

  return state.rows.map((row, rowIndex) => {
    console.log(`🔄 [convertFromEditorState] Processando linha ${rowIndex + 1}: "${row.name}"`, {
      measurements: row.measurements
    });
    
    const sizeData: SizeData = {
      size: row.name,
      measurements: '',
    };

    const measurementsParts: string[] = [];

    // Converter medidas
    state.columns.forEach(column => {
      const value = row.measurements[column.id];
      if (!value) return;
      
      // Tratar valores null/undefined corretamente
      const hasMin = value.min !== undefined && value.min !== null;
      const hasMax = value.max !== undefined && value.max !== null;
      
      if (!hasMin && !hasMax) return;
      
      // Log para debug
      console.log(`🔄 [convertFromEditorState] Coluna "${column.name}" (${column.id}):`, {
        value,
        hasMin,
        hasMax,
        min: value.min,
        max: value.max
      });

      // Campos legado
      const field = columnNameToField[column.id];
      if (field === 'bust') {
        sizeData.bust_min = hasMin ? value.min : undefined;
        sizeData.bust_max = hasMax ? value.max : undefined;
      } else if (field === 'waist') {
        sizeData.waist_min = hasMin ? value.min : undefined;
        sizeData.waist_max = hasMax ? value.max : undefined;
      } else if (field === 'hips') {
        sizeData.hips_min = hasMin ? value.min : undefined;
        sizeData.hips_max = hasMax ? value.max : undefined;
      } else if (field === 'length') {
        sizeData.length_min = hasMin ? value.min : undefined;
        sizeData.length_max = hasMax ? value.max : undefined;
      } else if (field === 'sleeve') {
        sizeData.sleeve_min = hasMin ? value.min : undefined;
        sizeData.sleeve_max = hasMax ? value.max : undefined;
      }
      
      console.log(`🔄 [convertFromEditorState] Campo mapeado "${field}" para coluna "${column.name}":`, {
        field,
        min: hasMin ? value.min : undefined,
        max: hasMax ? value.max : undefined
      });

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
    
    console.log(`🔄 [convertFromEditorState] SizeData final para linha "${row.name}":`, {
      size: sizeData.size,
      bust_min: sizeData.bust_min,
      bust_max: sizeData.bust_max,
      waist_min: sizeData.waist_min,
      waist_max: sizeData.waist_max,
      hips_min: sizeData.hips_min,
      hips_max: sizeData.hips_max,
      length_min: sizeData.length_min,
      length_max: sizeData.length_max,
      sleeve_min: sizeData.sleeve_min,
      sleeve_max: sizeData.sleeve_max,
      measurements: sizeData.measurements
    });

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
  // Determinar tipo automaticamente: se tem subcategoria, é subcategoria; senão, é categoria
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(categoryId || '');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(subcategoryId || null);
  // Tipo é determinado automaticamente: se tem subcategoria selecionada, é 'subcategory', senão é 'category'
  const selectedTableType: 'category' | 'subcategory' = selectedSubcategoryId ? 'subcategory' : 'category';
  const [selectedGender, setSelectedGender] = useState<'FEMININO' | 'MASCULINO' | 'UNISEX'>(gender);
  
  // Buscar categorias
  const { data: categoriesFromHook = [] } = useProductCategories(selectedGender);
  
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
    staleTime: 5 * 60 * 1000,
  });
  
  const allCategoriesList = categoriesFromHook.length > 0 ? categoriesFromHook : allCategories;
  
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
    const name = cat?.name || '';
    console.log('📋 [CreateSizeTableModal] Categoria selecionada:', {
      categoryId: selectedCategoryId,
      categoryName: name,
      found: !!cat
    });
    return name;
  }, [categories, selectedCategoryId]);

  // Obter nome da subcategoria selecionada
  const selectedSubcategoryName = useMemo(() => {
    if (!selectedSubcategoryId) return undefined;
    const sub = filteredSubcategories.find(s => s.id === selectedSubcategoryId);
    const name = sub?.name;
    console.log('📋 [CreateSizeTableModal] Subcategoria selecionada:', {
      subcategoryId: selectedSubcategoryId,
      subcategoryName: name,
      found: !!sub
    });
    return name;
  }, [filteredSubcategories, selectedSubcategoryId]);

  // Hook para carregar defaults baseados na categoria/subcategoria/gênero
  const {
    defaultEditorState,
    hasDefaults,
    genderConflict,
    // needsGenderSelection, // Not used currently
    selectGenderForDefaults,
    resetGenderSelection,
  } = useSizeTableDefaults({
    categoryName: selectedCategoryName,
    subcategoryName: selectedSubcategoryName,
    genders: [selectedGender] as Gender[],
  });
  
  // Log quando defaults mudam
  useEffect(() => {
    console.log('📋 [CreateSizeTableModal] Defaults atualizados:', {
      categoryName: selectedCategoryName,
      subcategoryName: selectedSubcategoryName,
      gender: selectedGender,
      hasDefaults,
      defaultEditorState: defaultEditorState ? {
        columnsCount: defaultEditorState.columns?.length || 0,
        rowsCount: defaultEditorState.rows?.length || 0
      } : null
    });
  }, [selectedCategoryName, selectedSubcategoryName, selectedGender, hasDefaults, defaultEditorState]);

  // Estado para controlar o modal de conflito de gênero
  const [showGenderConflictModal, setShowGenderConflictModal] = useState(false);

  // Modal de conflito de gênero não é mais necessário com apenas 1 gênero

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
    // Resetar quando modal fecha ou quando editingTableId muda
    if (!isOpen) {
      tableLoadedRef.current = null;
      return;
    }
    
    if (!editingTableId || !editingTableType) {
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
          setSelectedGender(tableData.gender);
          
          // Atualizar categoria/subcategoria com os dados da tabela
          if (editingTableType === 'category' && tableData.category_id) {
            setSelectedCategoryId(tableData.category_id);
          } else if (editingTableType === 'subcategory' && tableData.subcategory_id) {
            setSelectedSubcategoryId(tableData.subcategory_id);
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
  const prevCategoryName = useRef<string>('');
  const prevSubcategoryName = useRef<string | undefined>(undefined);
  const prevGender = useRef<Gender | null>(null);
  const userHasEdited = useRef<boolean>(false); // Flag para rastrear se o usuário já editou
  
  // Resetar flag quando modal abre
  useEffect(() => {
    if (isOpen && !editingTableId && !templateTable) {
      userHasEdited.current = false;
    }
  }, [isOpen, editingTableId, templateTable]);
  
  useEffect(() => {
    if (!isOpen || templateTable || editingTableId) return;
    
    // Verificar se categoria/subcategoria/gênero mudaram
    const categoryChanged = selectedCategoryName !== prevCategoryName.current;
    const subcategoryChanged = selectedSubcategoryName !== prevSubcategoryName.current;
    const genderChanged = selectedGender !== prevGender.current;
    
    // Se categoria/subcategoria/gênero mudaram, resetar flag de edição
    if (categoryChanged || subcategoryChanged || genderChanged) {
      console.log('🔄 [CreateSizeTableModal] Categoria/Subcategoria/Gênero mudaram:', {
        categoryName: selectedCategoryName,
        subcategoryName: selectedSubcategoryName,
        gender: selectedGender,
        hasDefaults,
        defaultEditorState: defaultEditorState ? {
          columnsCount: defaultEditorState.columns?.length || 0,
          rowsCount: defaultEditorState.rows?.length || 0
        } : null
      });
      
      prevCategoryName.current = selectedCategoryName;
      prevSubcategoryName.current = selectedSubcategoryName;
      prevGender.current = selectedGender;
      userHasEdited.current = false; // Resetar flag quando categoria muda
    }
    
    // Só aplicar defaults se:
    // 1. Tem defaults disponíveis
    // 2. O estado padrão mudou (nova categoria/subcategoria/gênero)
    // 3. O usuário NÃO editou ainda (para não sobrescrever edições)
    const defaultStateStr = defaultEditorState ? JSON.stringify(defaultEditorState) : '';
    const prevStateStr = prevDefaultEditorState.current ? JSON.stringify(prevDefaultEditorState.current) : '';
    
    if (hasDefaults && defaultEditorState && defaultStateStr !== prevStateStr && !userHasEdited.current) {
      console.log('✅ [CreateSizeTableModal] Aplicando defaults (usuário não editou ainda):', {
        categoryName: selectedCategoryName,
        subcategoryName: selectedSubcategoryName,
        gender: selectedGender,
        columnsCount: defaultEditorState.columns?.length || 0,
        rowsCount: defaultEditorState.rows?.length || 0
      });
      prevDefaultEditorState.current = defaultEditorState;
      setEditorState(defaultEditorState);
    } else if (!hasDefaults && selectedCategoryName) {
      console.warn('⚠️ [CreateSizeTableModal] Categoria selecionada mas sem defaults:', {
        categoryName: selectedCategoryName,
        subcategoryName: selectedSubcategoryName,
        gender: selectedGender
      });
    }
  }, [isOpen, templateTable, editingTableId, hasDefaults, selectedCategoryName, selectedSubcategoryName, selectedGender]); // Removido defaultEditorState das dependências para evitar loop

  // Inicializar valores quando modal abre (apenas uma vez quando abre)
  const hasInitialized = useRef(false);
  useEffect(() => {
    if (isOpen && !hasInitialized.current) {
      // Inicializar valores básicos
      setSelectedCategoryId(categoryId || '');
      setSelectedSubcategoryId(subcategoryId || null);
      setSelectedGender(gender);
      hasInitialized.current = true;
    } else if (!isOpen) {
      hasInitialized.current = false;
      // Resetar estados quando modal fecha
      setName('');
      setDescription('');
      setSelectedCategoryId('');
      setSelectedSubcategoryId(null);
      setSelectedGender('UNISEX');
      setEditorState({
        columns: [{ id: generateId(), name: 'Busto' }, { id: generateId(), name: 'Cintura' }],
        rows: [{ id: generateId(), name: '', measurements: {} }],
      });
    }
  }, [isOpen, categoryId, subcategoryId, gender]);
  
  // Resetar subcategorias quando categoria muda (apenas quando não está editando)
  const prevCategoryId = useRef<string>('');
  useEffect(() => {
    if (editingTableId) return;
    
    if (selectedCategoryId !== prevCategoryId.current) {
      prevCategoryId.current = selectedCategoryId;
      // Quando categoria muda, limpar subcategoria selecionada
      if (selectedCategoryId) {
        setSelectedSubcategoryId(null);
      } else {
        setSelectedSubcategoryId(null);
      }
    }
  }, [selectedCategoryId, editingTableId]);
  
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
    console.log('🔄 [Modal] handleEditorStateChange chamado com novo estado:', {
      rowsCount: newState.rows.length,
      columnsCount: newState.columns.length,
      state: JSON.stringify(newState, null, 2)
    });
    
    // Marcar que o usuário editou (para evitar que defaults sobrescrevam edições)
    userHasEdited.current = true;
    
    setEditorState(newState);
  }, []);

  const validateForm = (): string | null => {
    if (!sellerId) return 'Dados incompletos. Recarregue a página.';
    if (!selectedCategoryId) return 'Selecione uma categoria';
    
    // Se tem subcategoria selecionada, validar subcategoria
    if (selectedSubcategoryId && !selectedSubcategoryId) {
      return 'Selecione uma subcategoria';
    }

    if (!selectedGender) return 'Selecione um gênero';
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
    // Proteção contra múltiplos cliques
    if (isLoading) {
      return;
    }
    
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

      console.log('🔄 [Modal] Estado do editor antes da conversão:', JSON.stringify(editorState, null, 2));
      console.log('🔄 [Modal] Tamanhos válidos após conversão:', JSON.stringify(validSizes, null, 2));
      validSizes.forEach((size, index) => {
        console.log(`🔄 [Modal] Tamanho ${index + 1} convertido:`, {
          size: size.size,
          bust_min: size.bust_min,
          bust_max: size.bust_max,
          waist_min: size.waist_min,
          waist_max: size.waist_max,
          hips_min: size.hips_min,
          hips_max: size.hips_max,
          length_min: size.length_min,
          length_max: size.length_max,
          sleeve_min: size.sleeve_min,
          sleeve_max: size.sleeve_max,
          measurements: size.measurements
        });
      });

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
          gender: selectedGender,
        };
        
        console.log('📦 Dados para atualização:', {
          name: tableData.name,
          description: tableData.description,
          sizesCount: tableData.sizes.length,
          gender: tableData.gender
        });
        console.log('📦 [Modal] Array de sizes completo:', JSON.stringify(tableData.sizes, null, 2));
        
        if (editingTableType === 'subcategory') {
          result = await updateSubcategorySizeTable(editingTableId, {
            name: tableData.name,
            description: tableData.description ?? undefined,
            sizes: tableData.sizes,
            gender: tableData.gender ?? undefined
          });
        } else {
          result = await updateCategorySizeTable(editingTableId, {
            name: tableData.name,
            description: tableData.description ?? undefined,
            sizes: tableData.sizes,
            gender: tableData.gender ?? undefined
          });
        }
        
        console.log('✅ Tabela atualizada com sucesso:', result);
      } else {
        if (!selectedGender) {
          throw new Error('Selecione um gênero');
        }
        
        const tableData = {
          name: name.trim(),
          description: description.trim() || undefined,
          sizes: validSizes,
          gender: selectedGender,
          created_by: sellerId
        };
        
        // Se tem subcategoria selecionada, criar tabela de subcategoria
        if (selectedSubcategoryId) {
          result = await createSubcategorySizeTable(selectedSubcategoryId, tableData);
        } else {
          // Se só tem categoria, criar tabela de categoria
          result = await createCategorySizeTable(selectedCategoryId, tableData);
        }
      }

      // Invalidar queries
      if (selectedSubcategoryId) {
        queryClient.invalidateQueries({ 
          queryKey: ['product-size-tables', selectedSubcategoryId, selectedCategoryId, selectedGender, sellerId] 
        });
      } else {
        queryClient.invalidateQueries({ 
          queryKey: ['product-size-tables', null, selectedCategoryId, selectedGender, sellerId] 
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
      setSelectedSubcategoryId(null);
      setError(null);
    } catch (err) {
      console.error('Erro ao salvar tabela:', err);
      
      let errorMessage = 'Erro ao salvar tabela. Tente novamente.';
      
      if (err instanceof Error) {
        errorMessage = err.message;
        
        // Mensagens mais amigáveis para erros comuns
        if (err.message.includes('Nenhuma linha foi atualizada')) {
          errorMessage = 'Não foi possível encontrar a tabela para atualizar. Verifique se ela ainda existe.';
        } else if (err.message.includes('PGRST116')) {
          errorMessage = 'Erro ao salvar: nenhuma linha foi encontrada. Verifique se você tem permissão para editar esta tabela.';
        } else if (err.message.includes('406')) {
          errorMessage = 'Erro ao salvar: requisição não aceita. Verifique os dados e tente novamente.';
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
      setSelectedSubcategoryId(null);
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

          {/* Tipo de Tabela - Automático baseado na seleção */}
          {!editingTableId && (
            <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#f3f4f6', borderRadius: '6px', fontSize: '0.875rem', color: '#6b7280' }}>
              {selectedSubcategoryId 
                ? '📋 Tabela será criada para a subcategoria selecionada'
                : '📋 Tabela será criada para a categoria (aplicável a todas as subcategorias)'}
            </div>
          )}

          {/* Gênero */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Gênero *
            </label>
            {editingTableId ? (
              <div style={{
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                backgroundColor: '#f3f4f6',
                color: '#6b7280'
              }}>
                {selectedGender === 'FEMININO' ? 'Feminino' : selectedGender === 'MASCULINO' ? 'Masculino' : 'Unissex'}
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
                      border: `2px solid ${selectedGender === genderOption ? '#e6a57e' : '#d1d5db'}`,
                      borderRadius: '6px',
                      backgroundColor: selectedGender === genderOption ? '#fef9f5' : 'transparent'
                    }}
                  >
                    <input
                      type="radio"
                      name="gender"
                      checked={selectedGender === genderOption}
                      onChange={() => setSelectedGender(genderOption)}
                      disabled={isLoading}
                    />
                    <span style={{ fontWeight: selectedGender === genderOption ? 600 : 400 }}>
                      {genderOption === 'FEMININO' ? 'Feminino' : genderOption === 'MASCULINO' ? 'Masculino' : 'Unissex'}
                    </span>
                  </label>
                ))}
              </div>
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

          {/* Subcategoria - Opcional */}
          {selectedCategoryId && (
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                Subcategoria {!editingTableId && <span style={{ fontWeight: 400, color: '#6b7280', fontSize: '0.875rem' }}>(opcional - deixe vazio para criar tabela de categoria)</span>}
              </label>
              {filteredSubcategories.length === 0 ? (
                <p style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#6b7280', backgroundColor: '#f3f4f6', borderRadius: '6px' }}>
                  Nenhuma subcategoria disponível para esta categoria
                </p>
              ) : (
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
                    backgroundColor: editingTableId ? '#f3f4f6' : '#fff'
                  }}
                >
                  <option value="">Nenhuma (criar tabela de categoria)</option>
                  {filteredSubcategories.map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              )}
              {!editingTableId && selectedSubcategoryId && (
                <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6b7280', fontStyle: 'italic' }}>
                  ✓ Tabela será criada especificamente para esta subcategoria
                </p>
              )}
              {!editingTableId && !selectedSubcategoryId && selectedCategoryId && (
                <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6b7280', fontStyle: 'italic' }}>
                  ✓ Tabela será criada para a categoria (aplicável a todas as subcategorias)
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

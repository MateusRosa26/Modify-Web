import React, { useState, useEffect, useMemo } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { 
  createCategorySizeTable, 
  createSubcategorySizeTable,
  updateCategorySizeTable,
  updateSubcategorySizeTable
} from '@lib/size-tables';
import { useProductCategories } from '@hooks/product/use-product-categories';
import { supabase } from '@lib/supabase';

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

// Mapeamento de termos em português para chaves
// NOTA: "coxa" foi removido do mapeamento para que seja tratada como medida padrão da tabela template
// (junto com outras medidas que aparecem consistentemente na tabela original)
const TERM_MAP: { [key: string]: { minKey: keyof SizeData; maxKey: keyof SizeData; fieldName: string } } = {
  'busto': { minKey: 'bust_min', maxKey: 'bust_max', fieldName: 'bust' },
  'peito': { minKey: 'bust_min', maxKey: 'bust_max', fieldName: 'bust' },
  'cintura': { minKey: 'waist_min', maxKey: 'waist_max', fieldName: 'waist' },
  'quadril': { minKey: 'hips_min', maxKey: 'hips_max', fieldName: 'hips' },
  'comprimento': { minKey: 'length_min', maxKey: 'length_max', fieldName: 'length' },
  'manga': { minKey: 'sleeve_min', maxKey: 'sleeve_max', fieldName: 'sleeve' },
  'torax': { minKey: 'bust_min', maxKey: 'bust_max', fieldName: 'bust' },
};

// Função para parsear measurements string para valores estruturados
const parseMeasurements = (
  measurements: string
): { 
  structured: Partial<SizeData>; 
  custom: Array<{ name: string; min?: number; max?: number }>;
  usedFields: Set<string>;
} => {
  const structured: Partial<SizeData> = {};
  const custom: Array<{ name: string; min?: number; max?: number }> = [];
  const usedFields = new Set<string>();
  
  if (!measurements || typeof measurements !== 'string') {
    return { structured, custom, usedFields };
  }

  // Regex para encontrar padrões como "Cintura 76-84cm" ou "Busto 84-88cm" ou "Torax 80-84cm" ou "Ombro a Ombro 42-44cm"
  // Primeiro padrão: com range (ex: "Torax 80-84cm", "Ombro a Ombro 42-44cm")
  const rangePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*cm/gi;
  let match: RegExpExecArray | null;
  
  while ((match = rangePattern.exec(measurements)) !== null) {
    const term = match[1].toLowerCase().trim();
    const mapping = TERM_MAP[term];
    
    if (mapping) {
      structured[mapping.minKey] = parseFloat(match[2].replace(',', '.')) as any;
      structured[mapping.maxKey] = parseFloat(match[3].replace(',', '.')) as any;
      usedFields.add(mapping.fieldName);
    } else {
      // É uma medida customizada
      custom.push({
        name: match[1].trim(),
        min: parseFloat(match[2].replace(',', '.')),
        max: parseFloat(match[3].replace(',', '.'))
      });
    }
  }
  
  // Segundo padrão: valor único (ex: "Busto 80cm")
  const singlePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*cm/gi;
  while ((match = singlePattern.exec(measurements)) !== null) {
    const term = match[1].toLowerCase().trim();
    const mapping = TERM_MAP[term];
    
    // Só processar se não foi capturado pelo range pattern
    if (mapping && !structured[mapping.minKey]) {
      const value = parseFloat(match[2].replace(',', '.'));
      structured[mapping.minKey] = value as any;
      structured[mapping.maxKey] = value as any;
      usedFields.add(mapping.fieldName);
    } else if (!mapping) {
      // É uma medida customizada que não foi capturada antes
      const alreadyAdded = custom.some(c => c.name.toLowerCase() === match![1].trim().toLowerCase());
      if (!alreadyAdded) {
        custom.push({
          name: match[1].trim(),
          min: parseFloat(match[2].replace(',', '.')),
          max: parseFloat(match[2].replace(',', '.'))
        });
      }
    }
  }

  return { structured, custom, usedFields };
};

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
  const [sizes, setSizes] = useState<SizeData[]>([]);
  const [customMeasurements, setCustomMeasurements] = useState<{ 
    [sizeIndex: number]: Array<{ name: string; min?: number; max?: number }> 
  }>({});
  const [availableStandardFields, setAvailableStandardFields] = useState<Set<string>>(new Set());
  const [templateStandardMeasurements, setTemplateStandardMeasurements] = useState<{ [sizeIndex: number]: Array<{ name: string; min?: number; max?: number }> }>({});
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
  
  // Buscar categorias - buscar todas se não houver gênero selecionado ainda
  // Usar o primeiro gênero selecionado para filtrar categorias (ou null se nenhum)
  const primaryGender = selectedGenders.length > 0 ? selectedGenders[0] : null;
  const { data: categoriesFromHook = [] } = useProductCategories(primaryGender);
  
  // Buscar todas as categorias quando não há gênero selecionado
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
  
  // Usar categorias filtradas por gênero se houver gênero, senão todas
  const allCategoriesList = selectedGenders.length > 0 ? categoriesFromHook : allCategories;
  
  // Filtrar categorias ocultas (Infantil e Moda Pet)
  const HIDDEN_CATEGORIES = ['Infantil', 'Moda Pet', 'moda pet'];
  const filteredCategoriesList = allCategoriesList.filter(category => {
    const categoryName = category.name?.toLowerCase().trim() || '';
    return !HIDDEN_CATEGORIES.some(hidden => 
      categoryName === hidden.toLowerCase().trim()
    );
  });
  
  // Ordem customizada das categorias
  const CATEGORY_ORDER = [
    'Camisetas e Tops',
    'Blusas e Camisas',
    'Calças',
    'Calcas',
    'Shorts e Bermudas',
    'Saias',
    'Vestidos',
    'Praia',
    'Casacos e Jaquetas',
    'Macacões',
    'Macacoes',
    'Calçados',
    'Calcados',
    'Bolsas e Acessórios',
    'Bolsas e Acessorios',
    'Íntima e Homewear',
    'Intima e Homewear'
  ];
  
  // Ordenar categorias conforme a ordem customizada
  const categories = [...filteredCategoriesList].sort((a, b) => {
    const indexA = CATEGORY_ORDER.findIndex(
      name => name.toLowerCase() === a.name.toLowerCase()
    );
    const indexB = CATEGORY_ORDER.findIndex(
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
  
  // Subcategorias filtradas pela categoria selecionada e ordenadas alfabeticamente com "Outros" por último
  const filteredSubcategories = useMemo(() => {
    if (!selectedCategoryId) return [];
    const filtered = subcategories.filter(sub => sub.category_id === selectedCategoryId);
    
    // Função auxiliar para verificar se é "Outros" (com variações)
    const isOutros = (name: string): boolean => {
      const normalized = name.toLowerCase().trim();
      return normalized === 'outros' || normalized === 'outro' || normalized === 'outras' || normalized === 'outra';
    };
    
    // Ordenar alfabeticamente, mas com "Outros" sempre por último
    return [...filtered].sort((a, b) => {
      const nameA = a.name?.toLowerCase().trim() || '';
      const nameB = b.name?.toLowerCase().trim() || '';
      
      const aIsOutros = isOutros(a.name || '');
      const bIsOutros = isOutros(b.name || '');
      
      // Se ambas são "Outros", manter ordem original
      if (aIsOutros && bIsOutros) return 0;
      
      // Se A é "Outros", vai para o final
      if (aIsOutros) return 1;
      
      // Se B é "Outros", vai para o final
      if (bIsOutros) return -1;
      
      // Ordenação alfabética normal
      return nameA.localeCompare(nameB, 'pt-BR');
    });
  }, [subcategories, selectedCategoryId]);

  // Inicializar valores quando modal abre
  useEffect(() => {
    if (isOpen) {
      if (editingTableId && editingTableType) {
        // Se está editando, usar valores da tabela sendo editada
        setSelectedTableType(editingTableType);
        // Os valores de categoria/subcategoria vêm das props
        setSelectedCategoryId(categoryId || '');
        setSelectedSubcategoryId(subcategoryId || null);
        setSelectedSubcategoryIds(subcategoryId ? [subcategoryId] : []);
        setSelectedGenders([gender]); // Edição: manter apenas o gênero original
      } else {
        // Se está criando nova, usar valores das props ou padrões
        setSelectedTableType(subcategoryId ? 'subcategory' : 'category');
        setSelectedCategoryId(categoryId || '');
        setSelectedSubcategoryId(subcategoryId || null);
        setSelectedSubcategoryIds(subcategoryId ? [subcategoryId] : []);
        setSelectedGenders([gender]); // Criar: iniciar com o gênero passado
      }
    }
  }, [isOpen, editingTableId, editingTableType, categoryId, subcategoryId, gender]);
  
  // Resetar subcategorias quando categoria muda (apenas no modo criação)
  useEffect(() => {
    if (!editingTableId && selectedTableType === 'subcategory') {
      if (selectedCategoryId) {
        // Filtrar apenas subcategorias que pertencem à categoria selecionada
        setSelectedSubcategoryIds(prev => {
          const validSubcategoryIds = prev.filter(id => {
            return filteredSubcategories.some(sub => sub.id === id);
          });
          return validSubcategoryIds;
        });
      } else {
        // Se não há categoria selecionada, limpar subcategorias
        setSelectedSubcategoryIds([]);
      }
    }
  }, [selectedCategoryId, filteredSubcategories, editingTableId, selectedTableType]);
  
  // Inicializar com template se fornecido
  useEffect(() => {
    if (isOpen && templateTable) {
      // Se está editando, usar o nome original. Se não, adicionar "(Editada)"
      setName(editingTableId ? templateTable.name : `${templateTable.name} (Editada)`);
      setDescription(templateTable.description || '');
      
      // Converter template para SizeData com campos estruturados
      // IMPORTANTE: Usar EXATAMENTE os tamanhos da tabela template (sem criar extras)
      const templateSizes: SizeData[] = [];
      const custom: { [sizeIndex: number]: Array<{ name: string; min?: number; max?: number }> } = {};
      const allUsedFields = new Set<string>();
      const templateStandardMeasurementsMap = new Map<string, Array<{ name: string; min?: number; max?: number }>>();
      
      templateTable.sizes.forEach((size: any) => {
        // Se já tem campos estruturados (bust_min, waist_min, etc), usar diretamente
        const hasStructuredFields = size.bust_min !== undefined || size.waist_min !== undefined || 
                                   size.hips_min !== undefined || size.length_min !== undefined || 
                                   size.sleeve_min !== undefined;
        
        if (hasStructuredFields) {
          // Já está estruturado, usar diretamente
          const sizeData: SizeData = {
            size: size.size || size.name || '',
            measurements: size.measurements || '',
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
          };
          
          // Detectar quais campos foram usados
          if (size.bust_min !== undefined || size.bust_max !== undefined) allUsedFields.add('bust');
          if (size.waist_min !== undefined || size.waist_max !== undefined) allUsedFields.add('waist');
          if (size.hips_min !== undefined || size.hips_max !== undefined) allUsedFields.add('hips');
          if (size.length_min !== undefined || size.length_max !== undefined) allUsedFields.add('length');
          if (size.sleeve_min !== undefined || size.sleeve_max !== undefined) allUsedFields.add('sleeve');
          
          templateSizes.push(sizeData);
        } else {
          // Precisa parsear da string measurements
          const parsed = parseMeasurements(size.measurements || '');
          
          // Adicionar campos usados ao conjunto global
          parsed.usedFields.forEach(field => allUsedFields.add(field));
          
          // Separar: medidas que aparecem consistentemente na tabela são "padrão da tabela"
          // Medidas que aparecem só esporadicamente são "customizadas" (adicionadas pelo vendedor)
          parsed.custom.forEach(measure => {
            const measureKey = measure.name.toLowerCase();
            if (!templateStandardMeasurementsMap.has(measureKey)) {
              templateStandardMeasurementsMap.set(measureKey, []);
            }
            templateStandardMeasurementsMap.get(measureKey)!.push(measure);
          });
          
          templateSizes.push({
            size: size.size || size.name || '',
            measurements: size.measurements || '',
            ...parsed.structured
          });
        }
      });
      
      // Identificar medidas que aparecem consistentemente (em todos ou maioria dos tamanhos) como "padrão da tabela"
      const templateStandardBySize: { [sizeIndex: number]: Array<{ name: string; min?: number; max?: number }> } = {};
      const totalSizes = templateSizes.length;
      
      // Primeiro, coletar todas as medidas customizadas por tamanho
      templateTable.sizes.forEach((size: any, index: number) => {
        if (!size.bust_min && size.measurements) {
          const parsed = parseMeasurements(size.measurements || '');
          if (parsed.custom.length > 0) {
            templateStandardBySize[index] = parsed.custom;
          }
        }
      });
      
      // Identificar quais medidas aparecem consistentemente (em pelo menos 50% dos tamanhos)
      const consistentMeasureNames = new Set<string>();
      templateStandardMeasurementsMap.forEach((measurements, measureKey) => {
        if (measurements.length >= Math.ceil(totalSizes * 0.5)) {
          consistentMeasureNames.add(measureKey);
        }
      });
      
      // Separar: medidas consistentes vão para templateStandardMeasurements, outras vão para custom
      Object.keys(templateStandardBySize).forEach(sizeIndexStr => {
        const sizeIndex = parseInt(sizeIndexStr);
        const measures = templateStandardBySize[sizeIndex];
        const standardMeasures: Array<{ name: string; min?: number; max?: number }> = [];
        const customMeasures: Array<{ name: string; min?: number; max?: number }> = [];
        
        measures.forEach(measure => {
          const measureKey = measure.name.toLowerCase();
          if (consistentMeasureNames.has(measureKey)) {
            standardMeasures.push(measure);
          } else {
            customMeasures.push(measure);
          }
        });
        
        if (standardMeasures.length > 0) {
          if (!templateStandardBySize[sizeIndex]) {
            templateStandardBySize[sizeIndex] = [];
          }
          templateStandardBySize[sizeIndex] = standardMeasures;
        }
        
        if (customMeasures.length > 0) {
          if (!custom[sizeIndex]) {
            custom[sizeIndex] = [];
          }
          custom[sizeIndex] = [...(custom[sizeIndex] || []), ...customMeasures];
        }
      });
      
      // Usar exatamente os tamanhos do template (não criar tamanhos extras)
      setSizes(templateSizes.length > 0 ? templateSizes : [{ size: '', measurements: '' }]);
      setCustomMeasurements(custom);
      setAvailableStandardFields(allUsedFields);
      setTemplateStandardMeasurements(templateStandardBySize);
    } else if (isOpen && !templateTable) {
      // Inicializar vazio (apenas 1 tamanho vazio para começar)
      setName('');
      setDescription('');
      setSizes([{ size: '', measurements: '' }]);
      setCustomMeasurements({});
      setAvailableStandardFields(new Set()); // Sem template, sem campos padrão
      setTemplateStandardMeasurements({});
    }
  }, [isOpen, templateTable, editingTableId]);

  const handleAddSize = () => {
    setSizes([...sizes, { size: '', measurements: '' }]);
  };

  const handleRemoveSize = (index: number) => {
    if (sizes.length > 1) {
      setSizes(sizes.filter((_, i) => i !== index));
      const newCustom = { ...customMeasurements };
      delete newCustom[index];
      // Reindexar custom measurements
      const reindexed: { [key: number]: Array<{ name: string; min?: number; max?: number }> } = {};
      Object.keys(newCustom).forEach(key => {
        const oldIndex = parseInt(key);
        if (oldIndex > index) {
          reindexed[oldIndex - 1] = newCustom[oldIndex];
        } else if (oldIndex < index) {
          reindexed[oldIndex] = newCustom[oldIndex];
        }
      });
      setCustomMeasurements(reindexed);
    }
  };

  const handleSizeNameChange = (index: number, value: string) => {
    const newSizes = [...sizes];
    newSizes[index] = { ...newSizes[index], size: value };
    setSizes(newSizes);
  };

  const handleMeasurementChange = (index: number, field: keyof SizeData, value: string) => {
    const newSizes = [...sizes];
    const numValue = value === '' ? undefined : parseFloat(value.replace(',', '.'));
    newSizes[index] = { ...newSizes[index], [field]: numValue };
    setSizes(newSizes);
  };

  const handleAddCustomMeasurement = (sizeIndex: number) => {
    const current = customMeasurements[sizeIndex] || [];
    setCustomMeasurements({
      ...customMeasurements,
      [sizeIndex]: [...current, { name: '', min: undefined, max: undefined }]
    });
  };

  const handleCustomMeasurementChange = (
    sizeIndex: number, 
    measureIndex: number, 
    field: 'name' | 'min' | 'max', 
    value: string | number | undefined
  ) => {
    const current = customMeasurements[sizeIndex] || [];
    const updated = [...current];
    updated[measureIndex] = {
      ...updated[measureIndex],
      [field]: field === 'name' ? value : (value === '' ? undefined : parseFloat(String(value).replace(',', '.')))
    };
    setCustomMeasurements({
      ...customMeasurements,
      [sizeIndex]: updated
    });
  };

  const handleRemoveCustomMeasurement = (sizeIndex: number, measureIndex: number) => {
    const current = customMeasurements[sizeIndex] || [];
    setCustomMeasurements({
      ...customMeasurements,
      [sizeIndex]: current.filter((_, i) => i !== measureIndex)
    });
  };

  const validateForm = (): string | null => {
    if (!sellerId) {
      return 'Dados incompletos. Recarregue a página.';
    }

    if (!selectedCategoryId) {
      return 'Selecione uma categoria';
    }

    if (selectedTableType === 'subcategory') {
      if (editingTableId) {
        // Modo edição: usar comportamento antigo (uma única subcategoria)
        if (!selectedSubcategoryId) {
          return 'Selecione uma subcategoria';
        }
      } else {
        // Modo criação: usar seleção múltipla
        if (selectedSubcategoryIds.length === 0) {
          return 'Selecione pelo menos uma subcategoria';
        }
      }
    }

    if (selectedGenders.length === 0) {
      return 'Selecione pelo menos um gênero';
    }

    if (name.trim().length < 3) {
      return 'Nome deve ter pelo menos 3 caracteres';
    }

    if (sizes.length === 0) {
      return 'Adicione pelo menos um tamanho';
    }

    const sizeNames = sizes.map(s => s.size.trim().toUpperCase()).filter(s => s.length > 0);
    const duplicates = sizeNames.filter((name, index) => sizeNames.indexOf(name) !== index);
    if (duplicates.length > 0) {
      return 'Tamanhos duplicados não são permitidos';
    }

    const emptySizes = sizes.filter(s => !s.size.trim());
    if (emptySizes.length > 0) {
      return 'Todos os tamanhos devem ter um nome';
    }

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
      // Converter SizeData para o formato esperado (manter measurements como string para compatibilidade)
      const validSizes = sizes
        .filter(s => s.size.trim().length > 0)
        .map(size => {
          // Construir string de measurements a partir dos campos estruturados
          const measurementsParts: string[] = [];
          
          if (size.bust_min !== undefined && size.bust_max !== undefined) {
            if (size.bust_min === size.bust_max) {
              measurementsParts.push(`Busto ${size.bust_min}cm`);
            } else {
              measurementsParts.push(`Busto ${size.bust_min}-${size.bust_max}cm`);
            }
          }
          
          if (size.waist_min !== undefined && size.waist_max !== undefined) {
            if (size.waist_min === size.waist_max) {
              measurementsParts.push(`Cintura ${size.waist_min}cm`);
            } else {
              measurementsParts.push(`Cintura ${size.waist_min}-${size.waist_max}cm`);
            }
          }
          
          if (size.hips_min !== undefined && size.hips_max !== undefined) {
            if (size.hips_min === size.hips_max) {
              measurementsParts.push(`Quadril ${size.hips_min}cm`);
            } else {
              measurementsParts.push(`Quadril ${size.hips_min}-${size.hips_max}cm`);
            }
          }
          
          if (size.length_min !== undefined && size.length_max !== undefined) {
            if (size.length_min === size.length_max) {
              measurementsParts.push(`Comprimento ${size.length_min}cm`);
            } else {
              measurementsParts.push(`Comprimento ${size.length_min}-${size.length_max}cm`);
            }
          }
          
          if (size.sleeve_min !== undefined && size.sleeve_max !== undefined) {
            if (size.sleeve_min === size.sleeve_max) {
              measurementsParts.push(`Manga ${size.sleeve_min}cm`);
            } else {
              measurementsParts.push(`Manga ${size.sleeve_min}-${size.sleeve_max}cm`);
            }
          }

          // Adicionar medidas padrão da tabela template (não mapeadas)
          const templateMeasures = templateStandardMeasurements[sizes.indexOf(size)] || [];
          templateMeasures.forEach(measure => {
            if (measure.name && measure.name.trim()) {
              if (measure.min !== undefined && measure.max !== undefined) {
                if (measure.min === measure.max) {
                  measurementsParts.push(`${measure.name.trim()} ${measure.min}cm`);
                } else {
                  measurementsParts.push(`${measure.name.trim()} ${measure.min}-${measure.max}cm`);
                }
              } else if (measure.min !== undefined) {
                measurementsParts.push(`${measure.name.trim()} ${measure.min}cm`);
              }
            }
          });

          // Adicionar medidas customizadas (adicionadas pelo vendedor)
          const custom = customMeasurements[sizes.indexOf(size)] || [];
          custom.forEach(customMeasure => {
            if (customMeasure.name && customMeasure.name.trim()) {
              if (customMeasure.min !== undefined && customMeasure.max !== undefined) {
                if (customMeasure.min === customMeasure.max) {
                  measurementsParts.push(`${customMeasure.name.trim()} ${customMeasure.min}cm`);
                } else {
                  measurementsParts.push(`${customMeasure.name.trim()} ${customMeasure.min}-${customMeasure.max}cm`);
                }
              } else if (customMeasure.min !== undefined) {
                measurementsParts.push(`${customMeasure.name.trim()} ${customMeasure.min}cm`);
              }
            }
          });

          return {
            size: size.size.trim(),
            measurements: measurementsParts.length > 0 ? measurementsParts.join(', ') : '',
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
          };
        });

      let result;
      
      // Se está editando, atualizar. Se não, criar nova
      if (editingTableId && editingTableType) {
        // Edição: usar apenas o primeiro gênero (não permite múltiplos na edição)
        const tableData = {
          name: name.trim(),
          description: description.trim() || undefined,
          sizes: validSizes,
          gender: selectedGenders[0],
          created_by: sellerId
        };
        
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
      } else {
        // Criar nova tabela - criar para cada gênero selecionado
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
            // Criar tabela para cada subcategoria selecionada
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
        
        // Retornar o primeiro resultado para compatibilidade com onTableCreated
        result = allResults[0];
      }

      // Invalidar queries para todas as combinações de subcategorias e gêneros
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
      queryClient.invalidateQueries({ 
        queryKey: ['seller-size-tables'] 
      });

      onTableCreated(result.id, editingTableType || selectedTableType);

      setName('');
      setDescription('');
      setSizes([{ size: '', measurements: '' }]);
      setCustomMeasurements({});
      setSelectedSubcategoryIds([]);
      setError(null);
    } catch (err) {
      console.error('Erro ao criar tabela:', err);
      setError(err instanceof Error ? err.message : 'Erro ao criar tabela. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setName('');
      setDescription('');
      setSizes([{ size: '', measurements: '' }]);
      setCustomMeasurements({});
      setSelectedSubcategoryIds([]);
      setError(null);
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
              borderRadius: '6px',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f3f4f6';
              e.currentTarget.style.color = '#374151';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = '#6b7280';
            }}
          >
            ×
          </button>
        </div>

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
              📋 Usando tabela "{templateTable.name}" como template. Você pode editar os valores abaixo.
            </div>
          )}

          {/* Tipo de Tabela - apenas ao criar nova (não ao editar) */}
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
                    style={{ cursor: 'pointer' }}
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
                    style={{ cursor: 'pointer' }}
                  />
                  <span>Subcategoria</span>
                </label>
              </div>
            </div>
          )}

          {/* Gênero - Múltipla escolha */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Gênero * {!editingTableId && selectedGenders.length > 0 && `(${selectedGenders.length} selecionado${selectedGenders.length > 1 ? 's' : ''})`}
            </label>
            {editingTableId ? (
              // Modo edição: mostrar apenas o gênero atual (não permite alterar)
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
              // Modo criação: checkboxes para múltipla seleção
              <div style={{
                display: 'flex',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                {(['FEMININO', 'MASCULINO', 'UNISEX'] as const).map((genderOption) => (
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
                      backgroundColor: selectedGenders.includes(genderOption) ? '#fef9f5' : 'transparent',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedGenders.includes(genderOption)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedGenders([...selectedGenders, genderOption]);
                        } else {
                          // Não permitir desmarcar se for o último
                          if (selectedGenders.length > 1) {
                            setSelectedGenders(selectedGenders.filter(g => g !== genderOption));
                          }
                        }
                      }}
                      disabled={isLoading}
                      style={{ 
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        width: '1rem',
                        height: '1rem'
                      }}
                    />
                    <span style={{ fontWeight: selectedGenders.includes(genderOption) ? 600 : 400 }}>
                      {genderOption === 'FEMININO' ? 'Feminino' : genderOption === 'MASCULINO' ? 'Masculino' : 'Unissex'}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {!editingTableId && selectedGenders.length > 1 && (
              <p style={{ 
                marginTop: '0.5rem', 
                fontSize: '0.875rem', 
                color: '#6b7280',
                fontStyle: 'italic'
              }}>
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
                setSelectedSubcategoryId(null); // Reset subcategoria quando categoria muda
                setSelectedSubcategoryIds([]); // Reset array de subcategorias quando categoria muda
              }}
              disabled={isLoading || !!editingTableId}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                backgroundColor: editingTableId ? '#f3f4f6' : '#fff',
                cursor: editingTableId ? 'not-allowed' : 'pointer'
              }}
            >
              <option value="">Selecione uma categoria</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Subcategoria - apenas se tipo for subcategoria */}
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
                // Modo edição: usar select simples (comportamento antigo)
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
                    backgroundColor: editingTableId || !selectedCategoryId ? '#f3f4f6' : '#fff',
                    cursor: editingTableId || !selectedCategoryId ? 'not-allowed' : 'pointer'
                  }}
                >
                  <option value="">Selecione uma subcategoria</option>
                  {filteredSubcategories.map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              ) : (
                // Modo criação: usar checkboxes (seleção múltipla)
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
                        borderRadius: '4px',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        if (!isLoading) {
                          e.currentTarget.style.backgroundColor = '#f9fafb';
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'transparent';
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
                        style={{
                          cursor: isLoading ? 'not-allowed' : 'pointer',
                          width: '1rem',
                          height: '1rem'
                        }}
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

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              Descrição (opcional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição da tabela de tamanhos"
              disabled={isLoading}
              rows={3}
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

          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <label style={{ fontWeight: 600 }}>Tamanhos *</label>
              <button
                type="button"
                onClick={handleAddSize}
                disabled={isLoading}
                style={{
                  background: 'none',
                  border: '1px solid #d1d5db',
                  color: '#6b7280',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  padding: '0.375rem 0.75rem',
                  borderRadius: '4px',
                  fontWeight: 500
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.borderColor = '#9ca3af';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                + Adicionar Tamanho
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%', boxSizing: 'border-box' }}>
              {sizes.map((size, index) => (
                <div key={index} style={{ 
                  padding: '1.5rem', 
                  border: '1px solid #e5e7eb', 
                  borderRadius: '8px',
                  backgroundColor: '#f9fafb',
                  width: '100%',
                  boxSizing: 'border-box',
                  overflow: 'hidden'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <span style={{ fontWeight: 600, fontSize: '1rem' }}>Tamanho {index + 1}</span>
                    {sizes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSize(index)}
                        disabled={isLoading}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#dc2626',
                          cursor: 'pointer',
                          fontSize: '1.25rem',
                          padding: '0.25rem 0.5rem',
                          borderRadius: '4px'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
                      Nome do Tamanho *
                    </label>
                    <input
                      type="text"
                      value={size.size}
                      onChange={(e) => handleSizeNameChange(index, e.target.value)}
                      placeholder="Ex: P, M, G, PP"
                      disabled={isLoading}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        fontSize: '0.875rem'
                      }}
                    />
                  </div>

                  <div style={{ marginTop: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.875rem', fontWeight: 500 }}>
                      Medidas (em centímetros)
                    </label>
                    
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', 
                      gap: '1rem',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}>
                      {/* Renderizar apenas campos padrão que estão presentes no template */}
                      {availableStandardFields.has('bust') && (
                        <div style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            Busto (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.bust_min ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'bust_min', e.target.value)}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.bust_max ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'bust_max', e.target.value)}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {availableStandardFields.has('waist') && (
                        <div style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            Cintura (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.waist_min ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'waist_min', e.target.value)}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.waist_max ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'waist_max', e.target.value)}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {availableStandardFields.has('hips') && (
                        <div style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            Quadril (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.hips_min ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'hips_min', e.target.value)}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.hips_max ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'hips_max', e.target.value)}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {availableStandardFields.has('length') && (
                        <div style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            Comprimento (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.length_min ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'length_min', e.target.value)}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.length_max ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'length_max', e.target.value)}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {availableStandardFields.has('sleeve') && (
                        <div style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            Manga (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.sleeve_min ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'sleeve_min', e.target.value)}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={size.sleeve_max ?? ''}
                              onChange={(e) => handleMeasurementChange(index, 'sleeve_max', e.target.value)}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Medidas padrão da tabela template (não mapeadas no TERM_MAP) */}
                      {(templateStandardMeasurements[index] || []).map((measure, measureIndex) => (
                        <div key={`template-${measureIndex}`} style={{ width: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                            {measure.name} (cm)
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={measure.min ?? ''}
                              onChange={(e) => {
                                const updated = [...(templateStandardMeasurements[index] || [])];
                                updated[measureIndex] = { ...updated[measureIndex], min: e.target.value === '' ? undefined : parseFloat(e.target.value.replace(',', '.')) };
                                setTemplateStandardMeasurements({ ...templateStandardMeasurements, [index]: updated });
                              }}
                              placeholder="Min"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                            <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={measure.max ?? ''}
                              onChange={(e) => {
                                const updated = [...(templateStandardMeasurements[index] || [])];
                                updated[measureIndex] = { ...updated[measureIndex], max: e.target.value === '' ? undefined : parseFloat(e.target.value.replace(',', '.')) };
                                setTemplateStandardMeasurements({ ...templateStandardMeasurements, [index]: updated });
                              }}
                              placeholder="Max"
                              disabled={isLoading}
                              style={{
                                flex: '1 1 0',
                                minWidth: 0,
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Medidas Customizadas */}
                    <div style={{ marginTop: '1.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                          Medidas Adicionais (opcional)
                        </label>
                        <button
                          type="button"
                          onClick={() => handleAddCustomMeasurement(index)}
                          disabled={isLoading}
                          style={{
                            background: 'none',
                            border: '1px solid #d1d5db',
                            color: '#6b7280',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            padding: '0.375rem 0.75rem',
                            borderRadius: '4px',
                            fontWeight: 500
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#f3f4f6';
                            e.currentTarget.style.borderColor = '#9ca3af';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.borderColor = '#d1d5db';
                          }}
                        >
                          + Adicionar
                        </button>
                      </div>
                      {(customMeasurements[index] || []).map((customMeasure, measureIndex) => (
                        <div key={measureIndex} style={{ 
                          padding: '1rem', 
                          border: '1px solid #e5e7eb', 
                          borderRadius: '6px',
                          backgroundColor: '#fff',
                          marginBottom: '0.75rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.75rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                              Medida {measureIndex + 1}
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomMeasurement(index, measureIndex)}
                              disabled={isLoading}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#dc2626',
                                cursor: 'pointer',
                                fontSize: '1.25rem',
                                padding: '0.25rem 0.5rem',
                                borderRadius: '4px'
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                              ×
                            </button>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.75rem', color: '#6b7280', fontWeight: 500 }}>
                              Nome da Medida *
                            </label>
                            <input
                              type="text"
                              value={customMeasure.name}
                              onChange={(e) => handleCustomMeasurementChange(index, measureIndex, 'name', e.target.value)}
                              placeholder="Ex: Ombro a Ombro, Torax"
                              disabled={isLoading}
                              style={{
                                width: '100%',
                                padding: '0.625rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                fontSize: '0.875rem',
                                backgroundColor: '#fff',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.75rem', color: '#6b7280', fontWeight: 500 }}>
                              Valores (cm)
                            </label>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', width: '100%' }}>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={customMeasure.min ?? ''}
                                onChange={(e) => handleCustomMeasurementChange(index, measureIndex, 'min', e.target.value)}
                                placeholder="Min"
                                disabled={isLoading}
                                style={{
                                  flex: '1 1 0',
                                  minWidth: 0,
                                  width: '100%',
                                  padding: '0.625rem',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                  fontSize: '0.875rem',
                                  backgroundColor: '#fff',
                                  boxSizing: 'border-box'
                                }}
                              />
                              <span style={{ color: '#6b7280', fontWeight: 500, flexShrink: 0 }}>-</span>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={customMeasure.max ?? ''}
                                onChange={(e) => handleCustomMeasurementChange(index, measureIndex, 'max', e.target.value)}
                                placeholder="Max"
                                disabled={isLoading}
                                style={{
                                  flex: '1 1 0',
                                  minWidth: 0,
                                  width: '100%',
                                  padding: '0.625rem',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                  fontSize: '0.875rem',
                                  backgroundColor: '#fff',
                                  boxSizing: 'border-box'
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ 
            display: 'flex', 
            gap: '1rem', 
            justifyContent: 'flex-end', 
            marginTop: '2rem', 
            paddingTop: '1.5rem', 
            borderTop: '1px solid #e5e7eb',
            flexShrink: 0,
            width: '100%',
            boxSizing: 'border-box'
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
    </div>
  );
};

export default CreateSizeTableModal;

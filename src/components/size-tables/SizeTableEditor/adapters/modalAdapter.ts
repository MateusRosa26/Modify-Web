// =====================================================
// ADAPTADOR: Modal <-> SizeTableEditor
// Converte entre o formato do modal antigo e o novo editor
// =====================================================

import type { SizeTableEditorState, SizeRow, MeasurementColumn, MeasurementValue } from '../../../../lib/size-tables/types';
import { generateId } from '../../../../lib/size-tables/utils/helpers';

// Tipo do formato antigo usado pelo modal
export interface LegacySizeData {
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

// Mapeamento de campos legado para nomes em português
const LEGACY_FIELD_NAMES: Record<string, string> = {
  bust: 'Busto',
  waist: 'Cintura',
  hips: 'Quadril',
  length: 'Comprimento',
  sleeve: 'Manga',
};

// ============================================
// CONVERSÃO: Legacy -> EditorState
// ============================================

/**
 * Converte dados do formato legado para o novo formato do editor
 */
export function legacyToEditorState(
  legacySizes: LegacySizeData[],
  availableFields?: Set<string>
): SizeTableEditorState {
  // Determinar quais colunas criar baseado nos campos disponíveis
  const fieldsToUse = availableFields || detectUsedFields(legacySizes);
  
  // Criar colunas para cada campo
  const columns: MeasurementColumn[] = [];
  const fieldToColumnId: Record<string, string> = {};
  
  Array.from(fieldsToUse).forEach((field) => {
    const columnId = generateId();
    fieldToColumnId[field] = columnId;
    columns.push({
      id: columnId,
      name: LEGACY_FIELD_NAMES[field] || field,
    });
  });

  // Converter cada tamanho
  const rows: SizeRow[] = legacySizes.map((legacySize) => {
    const measurements: Record<string, MeasurementValue> = {};
    
    // Converter cada campo para a nova estrutura
    if (fieldToColumnId.bust && (legacySize.bust_min !== undefined || legacySize.bust_max !== undefined)) {
      measurements[fieldToColumnId.bust] = {
        min: legacySize.bust_min,
        max: legacySize.bust_max,
      };
    }
    
    if (fieldToColumnId.waist && (legacySize.waist_min !== undefined || legacySize.waist_max !== undefined)) {
      measurements[fieldToColumnId.waist] = {
        min: legacySize.waist_min,
        max: legacySize.waist_max,
      };
    }
    
    if (fieldToColumnId.hips && (legacySize.hips_min !== undefined || legacySize.hips_max !== undefined)) {
      measurements[fieldToColumnId.hips] = {
        min: legacySize.hips_min,
        max: legacySize.hips_max,
      };
    }
    
    if (fieldToColumnId.length && (legacySize.length_min !== undefined || legacySize.length_max !== undefined)) {
      measurements[fieldToColumnId.length] = {
        min: legacySize.length_min,
        max: legacySize.length_max,
      };
    }
    
    if (fieldToColumnId.sleeve && (legacySize.sleeve_min !== undefined || legacySize.sleeve_max !== undefined)) {
      measurements[fieldToColumnId.sleeve] = {
        min: legacySize.sleeve_min,
        max: legacySize.sleeve_max,
      };
    }

    return {
      id: generateId(),
      name: legacySize.size,
      measurements,
    };
  });

  return { columns, rows };
}

// ============================================
// CONVERSÃO: EditorState -> Legacy
// ============================================

/**
 * Converte dados do novo formato para o formato legado
 */
export function editorStateToLegacy(state: SizeTableEditorState): LegacySizeData[] {
  // Mapear nomes de colunas para campos legado
  const columnNameToField: Record<string, string> = {};
  
  state.columns.forEach((column) => {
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
    // Outros campos serão ignorados na conversão legada
  });

  return state.rows.map((row) => {
    const legacySize: LegacySizeData = {
      size: row.name,
      measurements: buildMeasurementsString(row, state.columns),
    };

    // Converter medidas para campos legado
    Object.entries(row.measurements).forEach(([columnId, value]) => {
      const field = columnNameToField[columnId];
      if (!field) return;

      if (field === 'bust') {
        legacySize.bust_min = value.min;
        legacySize.bust_max = value.max;
      } else if (field === 'waist') {
        legacySize.waist_min = value.min;
        legacySize.waist_max = value.max;
      } else if (field === 'hips') {
        legacySize.hips_min = value.min;
        legacySize.hips_max = value.max;
      } else if (field === 'length') {
        legacySize.length_min = value.min;
        legacySize.length_max = value.max;
      } else if (field === 'sleeve') {
        legacySize.sleeve_min = value.min;
        legacySize.sleeve_max = value.max;
      }
    });

    return legacySize;
  });
}

// ============================================
// UTILITÁRIOS
// ============================================

/**
 * Detecta quais campos legado estão sendo usados
 */
function detectUsedFields(legacySizes: LegacySizeData[]): Set<string> {
  const usedFields = new Set<string>();

  legacySizes.forEach((size) => {
    if (size.bust_min !== undefined || size.bust_max !== undefined) {
      usedFields.add('bust');
    }
    if (size.waist_min !== undefined || size.waist_max !== undefined) {
      usedFields.add('waist');
    }
    if (size.hips_min !== undefined || size.hips_max !== undefined) {
      usedFields.add('hips');
    }
    if (size.length_min !== undefined || size.length_max !== undefined) {
      usedFields.add('length');
    }
    if (size.sleeve_min !== undefined || size.sleeve_max !== undefined) {
      usedFields.add('sleeve');
    }
  });

  return usedFields;
}

/**
 * Constrói a string de measurements para compatibilidade
 */
function buildMeasurementsString(row: SizeRow, columns: MeasurementColumn[]): string {
  const parts: string[] = [];

  columns.forEach((column) => {
    const value = row.measurements[column.id];
    if (!value) return;
    
    const hasMin = value.min !== undefined;
    const hasMax = value.max !== undefined;
    
    if (!hasMin && !hasMax) return;

    if (hasMin && hasMax && value.min === value.max) {
      parts.push(`${column.name} ${value.min}cm`);
    } else if (hasMin && hasMax) {
      parts.push(`${column.name} ${value.min}-${value.max}cm`);
    } else if (hasMin) {
      parts.push(`${column.name} ${value.min}cm`);
    } else if (hasMax) {
      parts.push(`${column.name} ${value.max}cm`);
    }
  });

  return parts.join(', ');
}

/**
 * Parseia uma string de measurements para extrair valores
 */
export function parseMeasurementsString(measurements: string): Record<string, { min?: number; max?: number }> {
  const result: Record<string, { min?: number; max?: number }> = {};
  
  if (!measurements) return result;

  // Regex para encontrar padrões como "Cintura 76-84cm" ou "Busto 84cm"
  const rangePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*cm/gi;
  const singlePattern = /(\w+(?:\s+\w+)*)\s+(\d+(?:[.,]\d+)?)\s*cm/gi;
  
  let match: RegExpExecArray | null;
  
  // Primeiro, extrair ranges
  while ((match = rangePattern.exec(measurements)) !== null) {
    const name = match[1].trim();
    result[name] = {
      min: parseFloat(match[2].replace(',', '.')),
      max: parseFloat(match[3].replace(',', '.')),
    };
  }
  
  // Depois, extrair valores únicos (que não foram capturados como range)
  while ((match = singlePattern.exec(measurements)) !== null) {
    const name = match[1].trim();
    if (!result[name]) {
      const value = parseFloat(match[2].replace(',', '.'));
      result[name] = { min: value, max: value };
    }
  }

  return result;
}

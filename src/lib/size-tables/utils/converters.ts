// =====================================================
// FUNÇÕES DE CONVERSÃO ENTRE FORMATOS
// Editor (interno) ↔ Banco de dados (SizeData[])
// =====================================================

import { nanoid } from 'nanoid';
import type { 
  SizeTableEditorState, 
  SizeRow, 
  MeasurementColumn, 
  MeasurementValue,
  MeasurementKey 
} from '../types';
import type { SizeData } from '../../size-tables';
import { getMeasurementKey, getMeasurementDisplayName, KNOWN_MEASUREMENTS } from '../constants';

// ============================================
// CONVERSÃO: SizeData[] → Editor State
// ============================================

/**
 * Converte array de SizeData (formato do banco) para o estado do editor
 */
export function sizeDataArrayToEditorState(sizeDataArray: SizeData[]): SizeTableEditorState {
  if (!sizeDataArray || sizeDataArray.length === 0) {
    return { columns: [], rows: [] };
  }

  // Descobrir quais medidas estão presentes
  const measurementKeys = new Set<MeasurementKey>();
  
  sizeDataArray.forEach(sd => {
    if (sd.bust_min !== undefined || sd.bust_max !== undefined) measurementKeys.add('bust');
    if (sd.waist_min !== undefined || sd.waist_max !== undefined) measurementKeys.add('waist');
    if (sd.hips_min !== undefined || sd.hips_max !== undefined) measurementKeys.add('hips');
    if (sd.length_min !== undefined || sd.length_max !== undefined) measurementKeys.add('length');
    if (sd.sleeve_min !== undefined || sd.sleeve_max !== undefined) measurementKeys.add('sleeve');
  });

  // Criar colunas baseadas nas medidas encontradas
  const columns: MeasurementColumn[] = Array.from(measurementKeys).map(key => ({
    id: nanoid(),
    name: getMeasurementDisplayName(key),
    key,
  }));

  // Criar mapeamento de key para columnId
  const keyToColumnId = new Map<MeasurementKey, string>();
  columns.forEach(col => {
    if (col.key) {
      keyToColumnId.set(col.key, col.id);
    }
  });

  // Criar linhas
  const rows: SizeRow[] = sizeDataArray.map(sd => {
    const measurements: Record<string, MeasurementValue> = {};

    // Mapear valores para as colunas corretas
    if (keyToColumnId.has('bust')) {
      measurements[keyToColumnId.get('bust')!] = {
        min: sd.bust_min,
        max: sd.bust_max,
      };
    }
    if (keyToColumnId.has('waist')) {
      measurements[keyToColumnId.get('waist')!] = {
        min: sd.waist_min,
        max: sd.waist_max,
      };
    }
    if (keyToColumnId.has('hips')) {
      measurements[keyToColumnId.get('hips')!] = {
        min: sd.hips_min,
        max: sd.hips_max,
      };
    }
    if (keyToColumnId.has('length')) {
      measurements[keyToColumnId.get('length')!] = {
        min: sd.length_min,
        max: sd.length_max,
      };
    }
    if (keyToColumnId.has('sleeve')) {
      measurements[keyToColumnId.get('sleeve')!] = {
        min: sd.sleeve_min,
        max: sd.sleeve_max,
      };
    }

    return {
      id: nanoid(),
      name: sd.size,
      measurements,
    };
  });

  return { columns, rows };
}

// ============================================
// CONVERSÃO: Editor State → SizeData[]
// ============================================

/**
 * Converte o estado do editor para array de SizeData (formato do banco)
 */
export function editorStateToSizeDataArray(state: SizeTableEditorState): SizeData[] {
  if (!state.rows || state.rows.length === 0) {
    return [];
  }

  // Criar mapeamento de columnId para key
  const columnIdToKey = new Map<string, MeasurementKey>();
  state.columns.forEach(col => {
    if (col.key) {
      columnIdToKey.set(col.id, col.key);
    } else {
      // Tentar descobrir a key pelo nome
      const key = getMeasurementKey(col.name);
      if (key) {
        columnIdToKey.set(col.id, key);
      }
    }
  });

  return state.rows.map(row => {
    const sizeData: SizeData = {
      size: row.name,
      measurements: generateMeasurementsString(row, state.columns),
    };

    // Preencher campos estruturados
    Object.entries(row.measurements).forEach(([columnId, value]) => {
      const key = columnIdToKey.get(columnId);
      if (!key) return;

      switch (key) {
        case 'bust':
          if (value.min !== undefined) sizeData.bust_min = value.min;
          if (value.max !== undefined) sizeData.bust_max = value.max;
          break;
        case 'waist':
          if (value.min !== undefined) sizeData.waist_min = value.min;
          if (value.max !== undefined) sizeData.waist_max = value.max;
          break;
        case 'hips':
          if (value.min !== undefined) sizeData.hips_min = value.min;
          if (value.max !== undefined) sizeData.hips_max = value.max;
          break;
        case 'length':
          if (value.min !== undefined) sizeData.length_min = value.min;
          if (value.max !== undefined) sizeData.length_max = value.max;
          break;
        case 'sleeve':
          if (value.min !== undefined) sizeData.sleeve_min = value.min;
          if (value.max !== undefined) sizeData.sleeve_max = value.max;
          break;
      }
    });

    return sizeData;
  });
}

/**
 * Gera a string de medidas legada para compatibilidade
 */
function generateMeasurementsString(row: SizeRow, columns: MeasurementColumn[]): string {
  const parts: string[] = [];

  columns.forEach(col => {
    const value = row.measurements[col.id];
    if (value && (value.min !== undefined || value.max !== undefined)) {
      if (value.min !== undefined && value.max !== undefined) {
        parts.push(`${col.name}: ${value.min}-${value.max}cm`);
      } else if (value.min !== undefined) {
        parts.push(`${col.name}: ${value.min}cm+`);
      } else if (value.max !== undefined) {
        parts.push(`${col.name}: até ${value.max}cm`);
      }
    }
  });

  return parts.join(', ');
}

// ============================================
// UTILITÁRIOS AUXILIARES
// ============================================

/**
 * Cria um estado vazio do editor
 */
export function createEmptyEditorState(): SizeTableEditorState {
  return {
    columns: [],
    rows: [],
  };
}

/**
 * Cria um estado do editor a partir de defaults
 */
export function createEditorStateFromDefaults(
  sizes: string[],
  measurements: string[],
  values?: Record<string, Record<string, MeasurementValue>>
): SizeTableEditorState {
  // Criar colunas
  const columns: MeasurementColumn[] = measurements.map(name => ({
    id: nanoid(),
    name,
    key: getMeasurementKey(name),
  }));

  // Criar mapeamento de nome de medida para columnId
  const measurementNameToColumnId = new Map<string, string>();
  columns.forEach(col => {
    measurementNameToColumnId.set(col.name, col.id);
  });

  // Criar linhas
  const rows: SizeRow[] = sizes.map(sizeName => {
    const rowMeasurements: Record<string, MeasurementValue> = {};

    // Preencher valores se fornecidos
    if (values && values[sizeName]) {
      columns.forEach(col => {
        const measurementValue = values[sizeName][col.name];
        if (measurementValue) {
          rowMeasurements[col.id] = measurementValue;
        } else {
          rowMeasurements[col.id] = {};
        }
      });
    } else {
      // Criar células vazias
      columns.forEach(col => {
        rowMeasurements[col.id] = {};
      });
    }

    return {
      id: nanoid(),
      name: sizeName,
      measurements: rowMeasurements,
    };
  });

  return { columns, rows };
}

/**
 * Clona um estado do editor (deep clone)
 */
export function cloneEditorState(state: SizeTableEditorState): SizeTableEditorState {
  return {
    columns: state.columns.map(col => ({ ...col })),
    rows: state.rows.map(row => ({
      ...row,
      measurements: Object.fromEntries(
        Object.entries(row.measurements).map(([key, value]) => [key, { ...value }])
      ),
    })),
  };
}

/**
 * Verifica se dois estados são iguais (comparação profunda)
 */
export function areEditorStatesEqual(a: SizeTableEditorState, b: SizeTableEditorState): boolean {
  if (a.columns.length !== b.columns.length) return false;
  if (a.rows.length !== b.rows.length) return false;

  // Comparar colunas
  for (let i = 0; i < a.columns.length; i++) {
    if (a.columns[i].name !== b.columns[i].name) return false;
    if (a.columns[i].key !== b.columns[i].key) return false;
  }

  // Comparar linhas
  for (let i = 0; i < a.rows.length; i++) {
    if (a.rows[i].name !== b.rows[i].name) return false;
    
    const aKeys = Object.keys(a.rows[i].measurements);
    const bKeys = Object.keys(b.rows[i].measurements);
    if (aKeys.length !== bKeys.length) return false;

    for (const key of aKeys) {
      const aVal = a.rows[i].measurements[key];
      const bVal = b.rows[i].measurements[key];
      if (!bVal) return false;
      if (aVal.min !== bVal.min || aVal.max !== bVal.max) return false;
    }
  }

  return true;
}

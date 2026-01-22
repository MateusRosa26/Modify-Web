// =====================================================
// HOOK: useSizeTableEditor
// Hook principal para gerenciar o estado do editor de tabelas
// =====================================================

import { useReducer, useCallback, useMemo, useEffect, useRef } from 'react';
import { nanoid } from 'nanoid';
import type { 
  SizeTableEditorState, 
  SizeRow, 
  MeasurementColumn,
  MeasurementValue,
  SizeTableEditorAction 
} from '../../lib/size-tables/types';

// ============================================
// REDUCER
// ============================================

function sizeTableEditorReducer(
  state: SizeTableEditorState, 
  action: SizeTableEditorAction
): SizeTableEditorState {
  switch (action.type) {
    case 'SET_STATE':
      return action.payload;

    case 'LOAD_DEFAULTS':
      return action.payload;
    
    case 'ADD_ROW': {
      const newRow: SizeRow = {
        id: nanoid(),
        name: '',
        measurements: {},
        ...action.payload,
      };
      
      // Inicializar measurements para todas as colunas existentes
      state.columns.forEach(col => {
        if (!newRow.measurements[col.id]) {
          newRow.measurements[col.id] = {};
        }
      });

      return {
        ...state,
        rows: [...state.rows, newRow],
      };
    }
    
    case 'REMOVE_ROW':
      return {
        ...state,
        rows: state.rows.filter(r => r.id !== action.payload),
      };
    
    case 'UPDATE_ROW_NAME':
      return {
        ...state,
        rows: state.rows.map(r =>
          r.id === action.payload.rowId
            ? { ...r, name: action.payload.name }
            : r
        ),
      };
    
    case 'ADD_COLUMN': {
      const newColumn: MeasurementColumn = {
        id: nanoid(),
        name: '',
        ...action.payload,
      };

      // Adicionar a coluna a todas as linhas existentes
      const updatedRows = state.rows.map(row => ({
        ...row,
        measurements: {
          ...row.measurements,
          [newColumn.id]: {},
        },
      }));

      return {
        ...state,
        columns: [...state.columns, newColumn],
        rows: updatedRows,
      };
    }
    
    case 'REMOVE_COLUMN': {
      const columnId = action.payload;
      
      // Remover a coluna e limpar de todas as linhas
      const updatedRows = state.rows.map(row => {
        const { [columnId]: _, ...restMeasurements } = row.measurements;
        return { ...row, measurements: restMeasurements };
      });

      return {
        ...state,
        columns: state.columns.filter(c => c.id !== columnId),
        rows: updatedRows,
      };
    }
    
    case 'UPDATE_COLUMN_NAME':
      return {
        ...state,
        columns: state.columns.map(c =>
          c.id === action.payload.columnId
            ? { ...c, name: action.payload.name }
            : c
        ),
      };
    
    case 'UPDATE_MEASUREMENT':
      return {
        ...state,
        rows: state.rows.map(r =>
          r.id === action.payload.rowId
            ? {
                ...r,
                measurements: {
                  ...r.measurements,
                  [action.payload.columnId]: action.payload.value,
                },
              }
            : r
        ),
      };
    
    case 'CLEAR_ALL':
      return { columns: [], rows: [] };
    
    default:
      return state;
  }
}

// ============================================
// HOOK
// ============================================

const initialState: SizeTableEditorState = {
  columns: [],
  rows: [],
};

export interface UseSizeTableEditorOptions {
  initialState?: SizeTableEditorState;
  onChange?: (state: SizeTableEditorState) => void;
}

export function useSizeTableEditor(options: UseSizeTableEditorOptions = {}) {
  const [state, dispatch] = useReducer(
    sizeTableEditorReducer, 
    options.initialState ?? initialState
  );

  // Notificar mudanças no estado para o callback onChange
  // Usar uma ref para evitar chamadas desnecessárias
  const prevStateRef = useRef<SizeTableEditorState>(state);
  useEffect(() => {
    // Só chamar onChange se o estado realmente mudou
    if (options.onChange && JSON.stringify(prevStateRef.current) !== JSON.stringify(state)) {
      console.log('🔄 [useSizeTableEditor] Estado mudou, chamando onChange:', {
        prevStateSignature: JSON.stringify(prevStateRef.current).substring(0, 100),
        newStateSignature: JSON.stringify(state).substring(0, 100),
        rowsCount: state.rows.length,
        columnsCount: state.columns.length
      });
      prevStateRef.current = state;
      options.onChange(state);
    }
  }, [state, options]);

  // ============================================
  // ACTIONS
  // ============================================

  const setState = useCallback((newState: SizeTableEditorState) => {
    dispatch({ type: 'SET_STATE', payload: newState });
    options.onChange?.(newState);
  }, [options]);

  const loadDefaults = useCallback((defaultState: SizeTableEditorState) => {
    dispatch({ type: 'LOAD_DEFAULTS', payload: defaultState });
    options.onChange?.(defaultState);
  }, [options]);

  const addRow = useCallback((row?: Partial<SizeRow>) => {
    dispatch({ type: 'ADD_ROW', payload: row });
  }, []);

  const removeRow = useCallback((rowId: string) => {
    dispatch({ type: 'REMOVE_ROW', payload: rowId });
  }, []);

  const updateRowName = useCallback((rowId: string, name: string) => {
    dispatch({ type: 'UPDATE_ROW_NAME', payload: { rowId, name } });
  }, []);

  const addColumn = useCallback((column?: Partial<MeasurementColumn>) => {
    dispatch({ type: 'ADD_COLUMN', payload: column });
  }, []);

  const removeColumn = useCallback((columnId: string) => {
    dispatch({ type: 'REMOVE_COLUMN', payload: columnId });
  }, []);

  const updateColumnName = useCallback((columnId: string, name: string) => {
    dispatch({ type: 'UPDATE_COLUMN_NAME', payload: { columnId, name } });
  }, []);

  const updateMeasurement = useCallback((
    rowId: string, 
    columnId: string, 
    value: MeasurementValue
  ) => {
    dispatch({ type: 'UPDATE_MEASUREMENT', payload: { rowId, columnId, value } });
  }, []);

  const updateMeasurementMin = useCallback((
    rowId: string,
    columnId: string,
    min: number | undefined
  ) => {
    const row = state.rows.find(r => r.id === rowId);
    const currentValue = row?.measurements[columnId] || {};
    dispatch({
      type: 'UPDATE_MEASUREMENT',
      payload: {
        rowId,
        columnId,
        value: { ...currentValue, min },
      },
    });
  }, [state.rows]);

  const updateMeasurementMax = useCallback((
    rowId: string,
    columnId: string,
    max: number | undefined
  ) => {
    const row = state.rows.find(r => r.id === rowId);
    const currentValue = row?.measurements[columnId] || {};
    dispatch({
      type: 'UPDATE_MEASUREMENT',
      payload: {
        rowId,
        columnId,
        value: { ...currentValue, max },
      },
    });
  }, [state.rows]);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
    options.onChange?.({ columns: [], rows: [] });
  }, [options]);

  // ============================================
  // COMPUTED VALUES
  // ============================================

  const isEmpty = useMemo(() => 
    state.rows.length === 0 && state.columns.length === 0,
    [state.rows.length, state.columns.length]
  );

  const hasData = useMemo(() => {
    if (state.rows.length === 0) return false;
    
    return state.rows.some(row => {
      if (row.name.trim() !== '') return true;
      return Object.values(row.measurements).some(
        value => value.min !== undefined || value.max !== undefined
      );
    });
  }, [state.rows]);

  const rowCount = useMemo(() => state.rows.length, [state.rows.length]);
  const columnCount = useMemo(() => state.columns.length, [state.columns.length]);

  const filledCellsCount = useMemo(() => {
    let count = 0;
    state.rows.forEach(row => {
      Object.values(row.measurements).forEach(value => {
        if (value.min !== undefined || value.max !== undefined) {
          count++;
        }
      });
    });
    return count;
  }, [state.rows]);

  // ============================================
  // RETURN
  // ============================================

  return {
    // Estado
    state,
    
    // Actions
    actions: {
      setState,
      loadDefaults,
      addRow,
      removeRow,
      updateRowName,
      addColumn,
      removeColumn,
      updateColumnName,
      updateMeasurement,
      updateMeasurementMin,
      updateMeasurementMax,
      clearAll,
    },
    
    // Valores computados
    computed: {
      isEmpty,
      hasData,
      rowCount,
      columnCount,
      filledCellsCount,
    },
  };
}

export type UseSizeTableEditorReturn = ReturnType<typeof useSizeTableEditor>;

// =====================================================
// UTILITÁRIOS PARA TABELAS DE TAMANHO
// =====================================================

// Conversores
export {
  sizeDataArrayToEditorState,
  editorStateToSizeDataArray,
  createEmptyEditorState,
  createEditorStateFromDefaults,
  cloneEditorState,
  areEditorStatesEqual,
} from './converters';

// Validadores
export {
  validateEditorState,
  validateMeasurementValue,
  validateSizeNames,
  validateForSave,
  hasValueError,
  getValueErrorMessage,
  hasRowError,
  hasColumnError,
  getRowErrors,
  getGeneralErrors,
} from './validators';

// Helpers
export {
  generateId,
  createEmptyRow,
  createRow,
  createEmptyColumn,
  createColumn,
  addColumnToRows,
  removeColumnFromRows,
  reorderRows,
  reorderColumns,
  countFilledCells,
  isStateEmpty,
  hasData,
  getStateSummary,
  formatMeasurementValue,
  parseMeasurementInput,
  formatMeasurementRange,
  findRowById,
  findColumnById,
  findRowIndex,
  findColumnIndex,
} from './helpers';

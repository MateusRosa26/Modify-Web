// =====================================================
// SizeTableEditor - Exportações
// =====================================================

export { SizeTableEditor } from './SizeTableEditor';
export type { SizeTableEditorProps } from './SizeTableEditor';

// Componentes internos (para uso avançado)
export { MeasurementCell } from './components/MeasurementCell';
export { SizeRow } from './components/SizeRow';
export { TableHeader } from './components/TableHeader';
export { TableActions } from './components/TableActions';
export { MobileCardView } from './components/MobileCardView';

// Adaptadores para integração com modal existente
export {
  legacyToEditorState,
  editorStateToLegacy,
  parseMeasurementsString,
} from './adapters';
export type { LegacySizeData } from './adapters';

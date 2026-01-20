// =====================================================
// DEFAULTS MASCULINO
// Tabelas de tamanho padrão para produtos masculinos
// =====================================================

import type { CategoryDefaults } from '../types';
import {
  CAMISETAS_TOPS_MASC,
  CASACOS_JAQUETAS_MASC,
  CALCAS_MASC,
  SHORTS_BERMUDAS_MASC,
  MACACOES_MASC,
  CALCADOS_UNISSEX,
  INTIMA_HOMEWEAR_MASC,
} from './values';

// Função auxiliar para extrair valores de uma medida específica
function extractMeasurementValues(
  valuesMap: Record<string, Record<string, { min?: number; max?: number }>>,
  measurementName: string
): Record<string, { min?: number; max?: number }> {
  const result: Record<string, { min?: number; max?: number }> = {};
  
  Object.entries(valuesMap).forEach(([size, measurements]) => {
    if (measurements[measurementName]) {
      result[size] = measurements[measurementName];
    }
  });
  
  return result;
}

// Extrair lista de tamanhos de um ValuesMap
function extractSizes(valuesMap: Record<string, Record<string, { min?: number; max?: number }>>): string[] {
  return Object.keys(valuesMap);
}

// Extrair lista de medidas de um ValuesMap
function extractMeasurements(valuesMap: Record<string, Record<string, { min?: number; max?: number }>>): string[] {
  const firstSize = Object.values(valuesMap)[0];
  return firstSize ? Object.keys(firstSize) : [];
}

/**
 * Defaults para gênero MASCULINO organizados por categoria
 */
export const DEFAULTS_MASCULINO: CategoryDefaults = {
  'Camisetas e Tops': {
    tamanhos: extractSizes(CAMISETAS_TOPS_MASC),
    colunas: extractMeasurements(CAMISETAS_TOPS_MASC),
    valores: {
      'Torax': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Torax'),
      'Comprimento': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Ombro a Ombro'),
    },
  },
  'Blusas e Camisas': {
    tamanhos: extractSizes(CAMISETAS_TOPS_MASC),
    colunas: extractMeasurements(CAMISETAS_TOPS_MASC),
    valores: {
      'Torax': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Torax'),
      'Comprimento': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CAMISETAS_TOPS_MASC, 'Ombro a Ombro'),
    },
  },
  'Calças': {
    tamanhos: extractSizes(CALCAS_MASC),
    colunas: extractMeasurements(CALCAS_MASC),
    valores: {
      'Cintura': extractMeasurementValues(CALCAS_MASC, 'Cintura'),
      'Quadril': extractMeasurementValues(CALCAS_MASC, 'Quadril'),
      'Coxa': extractMeasurementValues(CALCAS_MASC, 'Coxa'),
    },
  },
  'Shorts e Bermudas': {
    tamanhos: extractSizes(SHORTS_BERMUDAS_MASC),
    colunas: extractMeasurements(SHORTS_BERMUDAS_MASC),
    valores: {
      'Cintura': extractMeasurementValues(SHORTS_BERMUDAS_MASC, 'Cintura'),
      'Quadril': extractMeasurementValues(SHORTS_BERMUDAS_MASC, 'Quadril'),
      'Coxa': extractMeasurementValues(SHORTS_BERMUDAS_MASC, 'Coxa'),
    },
  },
  'Casacos e Jaquetas': {
    tamanhos: extractSizes(CASACOS_JAQUETAS_MASC),
    colunas: extractMeasurements(CASACOS_JAQUETAS_MASC),
    valores: {
      'Torax': extractMeasurementValues(CASACOS_JAQUETAS_MASC, 'Torax'),
      'Comprimento': extractMeasurementValues(CASACOS_JAQUETAS_MASC, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CASACOS_JAQUETAS_MASC, 'Ombro a Ombro'),
    },
  },
  'Macacões': {
    tamanhos: extractSizes(MACACOES_MASC),
    colunas: extractMeasurements(MACACOES_MASC),
    valores: {
      'Busto': extractMeasurementValues(MACACOES_MASC, 'Busto'),
      'Cintura': extractMeasurementValues(MACACOES_MASC, 'Cintura'),
      'Quadril': extractMeasurementValues(MACACOES_MASC, 'Quadril'),
    },
  },
  'Calçados': {
    tamanhos: extractSizes(CALCADOS_UNISSEX),
    colunas: extractMeasurements(CALCADOS_UNISSEX),
    valores: {
      'Comprimento do pé': extractMeasurementValues(CALCADOS_UNISSEX, 'Comprimento do pé'),
    },
  },
  'Íntima e Homewear': {
    tamanhos: extractSizes(INTIMA_HOMEWEAR_MASC),
    colunas: extractMeasurements(INTIMA_HOMEWEAR_MASC),
    valores: {
      'Torax': extractMeasurementValues(INTIMA_HOMEWEAR_MASC, 'Torax'),
      'Cintura': extractMeasurementValues(INTIMA_HOMEWEAR_MASC, 'Cintura'),
      'Quadril': extractMeasurementValues(INTIMA_HOMEWEAR_MASC, 'Quadril'),
    },
  },
  'Praia': {
    tamanhos: extractSizes(SHORTS_BERMUDAS_MASC),
    colunas: ['Cintura', 'Quadril'],
    valores: {
      'Cintura': extractMeasurementValues(SHORTS_BERMUDAS_MASC, 'Cintura'),
      'Quadril': extractMeasurementValues(SHORTS_BERMUDAS_MASC, 'Quadril'),
    },
  },
};

export default DEFAULTS_MASCULINO;

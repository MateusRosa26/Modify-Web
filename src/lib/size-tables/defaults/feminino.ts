// =====================================================
// DEFAULTS FEMININO
// Tabelas de tamanho padrão para produtos femininos
// =====================================================

import type { CategoryDefaults } from '../types';
import {
  CAMISETAS_TOPS_FEM,
  CASACOS_JAQUETAS_FEM,
  CALCAS_FEM,
  SHORTS_BERMUDAS_FEM,
  SAIAS_FEM,
  VESTIDOS_FEM,
  MACACOES_FEM,
  CALCADOS_UNISSEX,
  PRAIA_FEM,
  INTIMA_HOMEWEAR_FEM,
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
 * Defaults para gênero FEMININO organizados por categoria
 */
export const DEFAULTS_FEMININO: CategoryDefaults = {
  'Camisetas e Tops': {
    tamanhos: extractSizes(CAMISETAS_TOPS_FEM),
    colunas: extractMeasurements(CAMISETAS_TOPS_FEM),
    valores: {
      'Busto': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Busto'),
      'Comprimento': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Ombro a Ombro'),
    },
  },
  'Blusas e Camisas': {
    tamanhos: extractSizes(CAMISETAS_TOPS_FEM),
    colunas: extractMeasurements(CAMISETAS_TOPS_FEM),
    valores: {
      'Busto': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Busto'),
      'Comprimento': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CAMISETAS_TOPS_FEM, 'Ombro a Ombro'),
    },
  },
  'Calças': {
    tamanhos: extractSizes(CALCAS_FEM),
    colunas: extractMeasurements(CALCAS_FEM),
    valores: {
      'Cintura': extractMeasurementValues(CALCAS_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(CALCAS_FEM, 'Quadril'),
      'Coxa': extractMeasurementValues(CALCAS_FEM, 'Coxa'),
    },
  },
  'Shorts e Bermudas': {
    tamanhos: extractSizes(SHORTS_BERMUDAS_FEM),
    colunas: extractMeasurements(SHORTS_BERMUDAS_FEM),
    valores: {
      'Cintura': extractMeasurementValues(SHORTS_BERMUDAS_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(SHORTS_BERMUDAS_FEM, 'Quadril'),
      'Coxa': extractMeasurementValues(SHORTS_BERMUDAS_FEM, 'Coxa'),
    },
  },
  'Saias': {
    tamanhos: extractSizes(SAIAS_FEM),
    colunas: extractMeasurements(SAIAS_FEM),
    valores: {
      'Cintura': extractMeasurementValues(SAIAS_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(SAIAS_FEM, 'Quadril'),
    },
  },
  'Vestidos': {
    tamanhos: extractSizes(VESTIDOS_FEM),
    colunas: extractMeasurements(VESTIDOS_FEM),
    valores: {
      'Busto': extractMeasurementValues(VESTIDOS_FEM, 'Busto'),
      'Cintura': extractMeasurementValues(VESTIDOS_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(VESTIDOS_FEM, 'Quadril'),
    },
  },
  'Casacos e Jaquetas': {
    tamanhos: extractSizes(CASACOS_JAQUETAS_FEM),
    colunas: extractMeasurements(CASACOS_JAQUETAS_FEM),
    valores: {
      'Busto': extractMeasurementValues(CASACOS_JAQUETAS_FEM, 'Busto'),
      'Comprimento': extractMeasurementValues(CASACOS_JAQUETAS_FEM, 'Comprimento'),
      'Ombro a Ombro': extractMeasurementValues(CASACOS_JAQUETAS_FEM, 'Ombro a Ombro'),
    },
  },
  'Macacões': {
    tamanhos: extractSizes(MACACOES_FEM),
    colunas: extractMeasurements(MACACOES_FEM),
    valores: {
      'Busto': extractMeasurementValues(MACACOES_FEM, 'Busto'),
      'Cintura': extractMeasurementValues(MACACOES_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(MACACOES_FEM, 'Quadril'),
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
    tamanhos: extractSizes(INTIMA_HOMEWEAR_FEM),
    colunas: extractMeasurements(INTIMA_HOMEWEAR_FEM),
    valores: {
      'Busto': extractMeasurementValues(INTIMA_HOMEWEAR_FEM, 'Busto'),
      'Cintura': extractMeasurementValues(INTIMA_HOMEWEAR_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(INTIMA_HOMEWEAR_FEM, 'Quadril'),
    },
  },
  'Praia': {
    tamanhos: extractSizes(PRAIA_FEM),
    colunas: extractMeasurements(PRAIA_FEM),
    valores: {
      'Busto': extractMeasurementValues(PRAIA_FEM, 'Busto'),
      'Cintura': extractMeasurementValues(PRAIA_FEM, 'Cintura'),
      'Quadril': extractMeasurementValues(PRAIA_FEM, 'Quadril'),
    },
  },
};

export default DEFAULTS_FEMININO;

// =====================================================
// DEFAULTS UNISEX
// Tabelas de tamanho padrão para produtos unisex
// =====================================================

import type { CategoryDefaults } from '../types';
import {
  CAMISETAS_TOPS_MASC,
  CASACOS_JAQUETAS_MASC,
  CALCAS_MASC,
  SHORTS_BERMUDAS_MASC,
  SAIAS_UNISSEX,
  VESTIDOS_UNISSEX,
  CALCADOS_UNISSEX,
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
 * Defaults para gênero UNISEX organizados por categoria
 * Usa valores masculinos como base para maior amplitude
 */
export const DEFAULTS_UNISEX: CategoryDefaults = {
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
  'Saias': {
    tamanhos: extractSizes(SAIAS_UNISSEX),
    colunas: extractMeasurements(SAIAS_UNISSEX),
    valores: {
      'Cintura': extractMeasurementValues(SAIAS_UNISSEX, 'Cintura'),
      'Quadril': extractMeasurementValues(SAIAS_UNISSEX, 'Quadril'),
    },
  },
  'Vestidos': {
    tamanhos: extractSizes(VESTIDOS_UNISSEX),
    colunas: extractMeasurements(VESTIDOS_UNISSEX),
    valores: {
      'Torax': extractMeasurementValues(VESTIDOS_UNISSEX, 'Torax'),
      'Cintura': extractMeasurementValues(VESTIDOS_UNISSEX, 'Cintura'),
      'Quadril': extractMeasurementValues(VESTIDOS_UNISSEX, 'Quadril'),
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
  'Calçados': {
    tamanhos: extractSizes(CALCADOS_UNISSEX),
    colunas: extractMeasurements(CALCADOS_UNISSEX),
    valores: {
      'Comprimento do pé': extractMeasurementValues(CALCADOS_UNISSEX, 'Comprimento do pé'),
    },
  },
  'Bolsas e Acessórios': {
    tamanhos: ['Único'],
    colunas: ['Largura', 'Altura', 'Profundidade'],
    valores: {
      'Largura': { 'Único': { min: undefined, max: undefined } },
      'Altura': { 'Único': { min: undefined, max: undefined } },
      'Profundidade': { 'Único': { min: undefined, max: undefined } },
    },
  },
};

export default DEFAULTS_UNISEX;

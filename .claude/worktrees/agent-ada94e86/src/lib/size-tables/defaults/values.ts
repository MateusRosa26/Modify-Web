// =====================================================
// VALORES PRÉ-PREENCHIDOS PARA TABELAS DE TAMANHO
// Extraídos do banco de dados
// =====================================================

import type { MeasurementValue } from '../types';

type ValuesMap = Record<string, Record<string, MeasurementValue>>;

// ============================================
// CAMISETAS E TOPS
// ============================================

export const CAMISETAS_TOPS_MASC: ValuesMap = {
  'PP': { 'Torax': { min: 80, max: 84 }, 'Comprimento': { min: 70, max: 72 }, 'Ombro a Ombro': { min: 42, max: 44 } },
  'P': { 'Torax': { min: 88, max: 92 }, 'Comprimento': { min: 72, max: 74 }, 'Ombro a Ombro': { min: 44, max: 46 } },
  'M': { 'Torax': { min: 96, max: 100 }, 'Comprimento': { min: 74, max: 76 }, 'Ombro a Ombro': { min: 46, max: 48 } },
  'G': { 'Torax': { min: 104, max: 108 }, 'Comprimento': { min: 76, max: 78 }, 'Ombro a Ombro': { min: 48, max: 50 } },
  'GG': { 'Torax': { min: 112, max: 116 }, 'Comprimento': { min: 78, max: 80 }, 'Ombro a Ombro': { min: 50, max: 52 } },
  'XG': { 'Torax': { min: 120, max: 124 }, 'Comprimento': { min: 80, max: 82 }, 'Ombro a Ombro': { min: 52, max: 54 } },
};

export const CAMISETAS_TOPS_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Comprimento': { min: 58, max: 60 }, 'Ombro a Ombro': { min: 35, max: 37 } },
  'P': { 'Busto': { min: 84, max: 88 }, 'Comprimento': { min: 60, max: 62 }, 'Ombro a Ombro': { min: 36, max: 38 } },
  'M': { 'Busto': { min: 92, max: 96 }, 'Comprimento': { min: 62, max: 64 }, 'Ombro a Ombro': { min: 37, max: 39 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Comprimento': { min: 64, max: 66 }, 'Ombro a Ombro': { min: 38, max: 40 } },
  'GG': { 'Busto': { min: 107, max: 111 }, 'Comprimento': { min: 66, max: 68 }, 'Ombro a Ombro': { min: 39, max: 41 } },
};

// ============================================
// CASACOS E JAQUETAS
// ============================================

export const CASACOS_JAQUETAS_MASC: ValuesMap = {
  'PP': { 'Torax': { min: 80, max: 84 }, 'Comprimento': { min: 71, max: 74 }, 'Ombro a Ombro': { min: 43, max: 45 } },
  'P': { 'Torax': { min: 88, max: 92 }, 'Comprimento': { min: 73, max: 76 }, 'Ombro a Ombro': { min: 45, max: 47 } },
  'M': { 'Torax': { min: 96, max: 100 }, 'Comprimento': { min: 75, max: 78 }, 'Ombro a Ombro': { min: 47, max: 49 } },
  'G': { 'Torax': { min: 104, max: 108 }, 'Comprimento': { min: 77, max: 80 }, 'Ombro a Ombro': { min: 49, max: 51 } },
  'GG': { 'Torax': { min: 112, max: 116 }, 'Comprimento': { min: 79, max: 82 }, 'Ombro a Ombro': { min: 51, max: 53 } },
  'XG': { 'Torax': { min: 120, max: 124 }, 'Comprimento': { min: 81, max: 84 }, 'Ombro a Ombro': { min: 53, max: 55 } },
};

export const CASACOS_JAQUETAS_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Comprimento': { min: 60, max: 62 }, 'Ombro a Ombro': { min: 36, max: 38 } },
  'P': { 'Busto': { min: 84, max: 88 }, 'Comprimento': { min: 62, max: 64 }, 'Ombro a Ombro': { min: 37, max: 39 } },
  'M': { 'Busto': { min: 92, max: 96 }, 'Comprimento': { min: 64, max: 66 }, 'Ombro a Ombro': { min: 38, max: 40 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Comprimento': { min: 66, max: 68 }, 'Ombro a Ombro': { min: 39, max: 41 } },
  'GG': { 'Busto': { min: 107, max: 111 }, 'Comprimento': { min: 68, max: 70 }, 'Ombro a Ombro': { min: 40, max: 42 } },
  'XG': { 'Busto': { min: 114, max: 118 }, 'Comprimento': { min: 70, max: 72 }, 'Ombro a Ombro': { min: 41, max: 43 } },
};

// ============================================
// CALÇAS
// ============================================

export const CALCAS_MASC: ValuesMap = {
  'BR 36': { 'Cintura': { min: 72, max: 75 }, 'Quadril': { min: 88, max: 92 }, 'Coxa': { min: 52, max: 54 } },
  'BR 38': { 'Cintura': { min: 75, max: 78 }, 'Quadril': { min: 92, max: 96 }, 'Coxa': { min: 54, max: 56 } },
  'BR 40': { 'Cintura': { min: 78, max: 81 }, 'Quadril': { min: 96, max: 100 }, 'Coxa': { min: 56, max: 58 } },
  'BR 42': { 'Cintura': { min: 81, max: 84 }, 'Quadril': { min: 100, max: 104 }, 'Coxa': { min: 58, max: 60 } },
  'BR 44': { 'Cintura': { min: 84, max: 87 }, 'Quadril': { min: 104, max: 108 }, 'Coxa': { min: 60, max: 62 } },
  'BR 46': { 'Cintura': { min: 87, max: 90 }, 'Quadril': { min: 108, max: 112 }, 'Coxa': { min: 62, max: 64 } },
  'BR 48': { 'Cintura': { min: 90, max: 93 }, 'Quadril': { min: 112, max: 116 }, 'Coxa': { min: 64, max: 66 } },
  'BR 50': { 'Cintura': { min: 93, max: 96 }, 'Quadril': { min: 116, max: 120 }, 'Coxa': { min: 66, max: 68 } },
  'BR 52': { 'Cintura': { min: 96, max: 99 }, 'Quadril': { min: 120, max: 124 }, 'Coxa': { min: 68, max: 70 } },
};

export const CALCAS_FEM: ValuesMap = {
  'BR 32': { 'Cintura': { min: 58, max: 62 }, 'Quadril': { min: 84, max: 88 }, 'Coxa': { min: 50, max: 52 } },
  'BR 34': { 'Cintura': { min: 62, max: 66 }, 'Quadril': { min: 88, max: 92 }, 'Coxa': { min: 52, max: 54 } },
  'BR 36': { 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 92, max: 96 }, 'Coxa': { min: 54, max: 56 } },
  'BR 38': { 'Cintura': { min: 70, max: 74 }, 'Quadril': { min: 96, max: 100 }, 'Coxa': { min: 56, max: 58 } },
  'BR 40': { 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 100, max: 104 }, 'Coxa': { min: 58, max: 60 } },
  'BR 42': { 'Cintura': { min: 78, max: 82 }, 'Quadril': { min: 104, max: 108 }, 'Coxa': { min: 60, max: 62 } },
  'BR 44': { 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 108, max: 112 }, 'Coxa': { min: 62, max: 64 } },
  'BR 46': { 'Cintura': { min: 86, max: 90 }, 'Quadril': { min: 112, max: 116 }, 'Coxa': { min: 64, max: 66 } },
  'BR 48': { 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 116, max: 120 }, 'Coxa': { min: 66, max: 68 } },
};

// ============================================
// SHORTS E BERMUDAS
// ============================================

export const SHORTS_BERMUDAS_MASC: ValuesMap = {
  'PP': { 'Cintura': { min: 72, max: 74 }, 'Quadril': { min: 86, max: 88 }, 'Coxa': { min: 50, max: 52 } },
  'P': { 'Cintura': { min: 77, max: 79 }, 'Quadril': { min: 91, max: 93 }, 'Coxa': { min: 53, max: 55 } },
  'M': { 'Cintura': { min: 82, max: 84 }, 'Quadril': { min: 96, max: 98 }, 'Coxa': { min: 56, max: 58 } },
  'G': { 'Cintura': { min: 85, max: 89 }, 'Quadril': { min: 98, max: 103 }, 'Coxa': { min: 58, max: 60 } },
  'GG': { 'Cintura': { min: 93, max: 100 }, 'Quadril': { min: 106, max: 114 }, 'Coxa': { min: 62, max: 64 } },
  'XG': { 'Cintura': { min: 101, max: 108 }, 'Quadril': { min: 115, max: 122 }, 'Coxa': { min: 66, max: 68 } },
};

export const SHORTS_BERMUDAS_FEM: ValuesMap = {
  'BR 32': { 'Cintura': { min: 58, max: 62 }, 'Quadril': { min: 84, max: 88 }, 'Coxa': { min: 50, max: 52 } },
  'BR 34': { 'Cintura': { min: 62, max: 66 }, 'Quadril': { min: 88, max: 92 }, 'Coxa': { min: 52, max: 54 } },
  'BR 36': { 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 92, max: 96 }, 'Coxa': { min: 54, max: 56 } },
  'BR 38': { 'Cintura': { min: 70, max: 74 }, 'Quadril': { min: 96, max: 100 }, 'Coxa': { min: 56, max: 58 } },
  'BR 40': { 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 100, max: 104 }, 'Coxa': { min: 58, max: 60 } },
  'BR 42': { 'Cintura': { min: 78, max: 82 }, 'Quadril': { min: 104, max: 108 }, 'Coxa': { min: 60, max: 62 } },
  'BR 44': { 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 108, max: 112 }, 'Coxa': { min: 62, max: 64 } },
  'BR 46': { 'Cintura': { min: 86, max: 90 }, 'Quadril': { min: 112, max: 116 }, 'Coxa': { min: 64, max: 66 } },
  'BR 48': { 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 116, max: 120 }, 'Coxa': { min: 66, max: 68 } },
};

// ============================================
// SAIAS
// ============================================

export const SAIAS_FEM: ValuesMap = {
  'PP': { 'Cintura': { min: 60, max: 64 }, 'Quadril': { min: 88, max: 92 } },
  'P': { 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 94, max: 98 } },
  'M': { 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 102, max: 106 } },
  'G': { 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 110, max: 114 } },
  'GG': { 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 117, max: 121 } },
};

export const SAIAS_UNISSEX: ValuesMap = {
  'PP': { 'Cintura': { min: 60, max: 66 }, 'Quadril': { min: 86, max: 94 } },
  'P': { 'Cintura': { min: 64, max: 72 }, 'Quadril': { min: 92, max: 100 } },
  'M': { 'Cintura': { min: 72, max: 80 }, 'Quadril': { min: 100, max: 108 } },
  'G': { 'Cintura': { min: 80, max: 88 }, 'Quadril': { min: 108, max: 116 } },
  'GG': { 'Cintura': { min: 88, max: 96 }, 'Quadril': { min: 115, max: 123 } },
};

// ============================================
// VESTIDOS
// ============================================

export const VESTIDOS_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Cintura': { min: 60, max: 64 }, 'Quadril': { min: 88, max: 92 } },
  'P': { 'Busto': { min: 84, max: 88 }, 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 94, max: 98 } },
  'M': { 'Busto': { min: 92, max: 96 }, 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 102, max: 106 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 110, max: 114 } },
  'GG': { 'Busto': { min: 107, max: 111 }, 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 117, max: 121 } },
};

export const VESTIDOS_UNISSEX: ValuesMap = {
  'PP': { 'Torax': { min: 78, max: 86 }, 'Cintura': { min: 60, max: 66 }, 'Quadril': { min: 86, max: 94 } },
  'P': { 'Torax': { min: 82, max: 92 }, 'Cintura': { min: 64, max: 72 }, 'Quadril': { min: 92, max: 100 } },
  'M': { 'Torax': { min: 90, max: 100 }, 'Cintura': { min: 72, max: 80 }, 'Quadril': { min: 100, max: 108 } },
  'G': { 'Torax': { min: 98, max: 108 }, 'Cintura': { min: 80, max: 88 }, 'Quadril': { min: 108, max: 116 } },
  'GG': { 'Torax': { min: 104, max: 116 }, 'Cintura': { min: 88, max: 96 }, 'Quadril': { min: 114, max: 122 } },
};

// ============================================
// MACACÕES
// ============================================

export const MACACOES_MASC: ValuesMap = {
  'PP': { 'Busto': { min: 80, max: 88 }, 'Cintura': { min: 65, max: 73 }, 'Quadril': { min: 80, max: 88 } },
  'P': { 'Busto': { min: 88, max: 96 }, 'Cintura': { min: 73, max: 81 }, 'Quadril': { min: 88, max: 96 } },
  'M': { 'Busto': { min: 96, max: 104 }, 'Cintura': { min: 81, max: 89 }, 'Quadril': { min: 96, max: 104 } },
  'G': { 'Busto': { min: 104, max: 112 }, 'Cintura': { min: 89, max: 97 }, 'Quadril': { min: 104, max: 112 } },
  'GG': { 'Busto': { min: 112, max: 124 }, 'Cintura': { min: 97, max: 109 }, 'Quadril': { min: 112, max: 124 } },
};

export const MACACOES_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Cintura': { min: 60, max: 64 }, 'Quadril': { min: 88, max: 92 } },
  'P': { 'Busto': { min: 84, max: 88 }, 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 94, max: 98 } },
  'M': { 'Busto': { min: 92, max: 96 }, 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 102, max: 106 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 110, max: 114 } },
  'GG': { 'Busto': { min: 107, max: 111 }, 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 117, max: 121 } },
};

// ============================================
// CALÇADOS
// ============================================

export const CALCADOS_UNISSEX: ValuesMap = {
  'BR 33': { 'Comprimento do pé': { min: 20.8, max: 21.3 } },
  'BR 34': { 'Comprimento do pé': { min: 21.4, max: 22 } },
  'BR 35': { 'Comprimento do pé': { min: 22.1, max: 22.7 } },
  'BR 36': { 'Comprimento do pé': { min: 22.8, max: 23.5 } },
  'BR 37': { 'Comprimento do pé': { min: 23.6, max: 24.2 } },
  'BR 38': { 'Comprimento do pé': { min: 24.3, max: 25 } },
  'BR 39': { 'Comprimento do pé': { min: 25.1, max: 25.7 } },
  'BR 40': { 'Comprimento do pé': { min: 25.8, max: 26.6 } },
  'BR 41': { 'Comprimento do pé': { min: 26.7, max: 27.3 } },
  'BR 42': { 'Comprimento do pé': { min: 27.4, max: 28.2 } },
  'BR 43': { 'Comprimento do pé': { min: 28.3, max: 29 } },
  'BR 44': { 'Comprimento do pé': { min: 29.1, max: 30 } },
  'BR 45': { 'Comprimento do pé': { min: 30.1, max: 30.9 } },
  'BR 46': { 'Comprimento do pé': { min: 31, max: 31.7 } },
};

// ============================================
// PRAIA
// ============================================

export const PRAIA_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Cintura': { min: 60, max: 68 }, 'Quadril': { min: 84, max: 90 } },
  'P': { 'Busto': { min: 82, max: 86 }, 'Cintura': { min: 68, max: 76 }, 'Quadril': { min: 90, max: 96 } },
  'M': { 'Busto': { min: 87, max: 91 }, 'Cintura': { min: 76, max: 84 }, 'Quadril': { min: 96, max: 104 } },
  'G': { 'Busto': { min: 92, max: 96 }, 'Cintura': { min: 84, max: 92 }, 'Quadril': { min: 104, max: 112 } },
  'GG': { 'Busto': { min: 97, max: 101 }, 'Cintura': { min: 92, max: 100 }, 'Quadril': { min: 112, max: 120 } },
};

// ============================================
// ÍNTIMA E HOMEWEAR
// ============================================

export const INTIMA_HOMEWEAR_MASC: ValuesMap = {
  'PP': { 'Torax': { min: 82, max: 88 }, 'Cintura': { min: 70, max: 76 }, 'Quadril': { min: 86, max: 92 } },
  'P': { 'Torax': { min: 88, max: 94 }, 'Cintura': { min: 82, max: 90 }, 'Quadril': { min: 98, max: 104 } },
  'M': { 'Torax': { min: 94, max: 100 }, 'Cintura': { min: 82, max: 90 }, 'Quadril': { min: 98, max: 104 } },
  'G': { 'Torax': { min: 100, max: 106 }, 'Cintura': { min: 90, max: 98 }, 'Quadril': { min: 104, max: 110 } },
  'GG': { 'Torax': { min: 106, max: 114 }, 'Cintura': { min: 98, max: 106 }, 'Quadril': { min: 110, max: 118 } },
};

export const INTIMA_HOMEWEAR_FEM: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 84 }, 'Cintura': { min: 58, max: 64 }, 'Quadril': { min: 84, max: 90 } },
  'P': { 'Busto': { min: 84, max: 90 }, 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 90, max: 96 } },
  'M': { 'Busto': { min: 90, max: 96 }, 'Cintura': { min: 70, max: 78 }, 'Quadril': { min: 96, max: 104 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Cintura': { min: 78, max: 86 }, 'Quadril': { min: 104, max: 112 } },
  'GG': { 'Busto': { min: 107, max: 112 }, 'Cintura': { min: 86, max: 96 }, 'Quadril': { min: 112, max: 122 } },
};

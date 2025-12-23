// =====================================================
// TIPOS PARA O SISTEMA DE QUALIDADE
// =====================================================

export interface QualityLevel {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_active: boolean;
}

export interface Fabric {
  id: string;
  name: string;
  display_name: string;
  description: string;
  fabric_type: 'natural' | 'synthetic';
  has_grammage: boolean;
  quality_level_id: string;
  is_active: boolean;
  quality_level_name?: string;
}

export interface QualityParameter {
  id: string;
  name: string;
  display_name: string;
  description: string;
  points: number;
  category: 'finishing' | 'performance' | 'construction';
  icon?: string;
  is_specific_to_category?: boolean;
  specific_category?: string;
  excludes?: string;
  is_active: boolean;
}

export interface GrammageRule {
  id: string;
  clothing_type: string;
  display_name: string;
  min_weight: number;
  weight_unit: 'GSM' | 'OZ' | 'N/A';
  points: number;
  is_applicable: boolean;
}

export interface ProductQualitySelection {
  fabricId: string | null;
  finishingIds: string[];
  performanceIds: string[];
  constructionIds: string[];
  grammageWeight?: number;
  grammageUnit?: 'GSM' | 'OZ';
  totalPoints?: number;
  finalQualityLevelName?: string;
  baseQualityLevelName?: string;
}

export interface QualityCalculation {
  baseLevelName: string;
  finishingPoints: number;
  performancePoints: number;
  constructionPoints: number;
  grammagePoints: number;
  totalPoints: number;
  finalLevelName: string;
}

export interface QualitySystemData {
  qualityLevels: QualityLevel[];
  fabrics: Fabric[];
  finishing: QualityParameter[];
  performance: QualityParameter[];
  construction: QualityParameter[];
  grammageRules: GrammageRule[];
  categoryFabricShortlist: Fabric[];
  categoryFinishingShortlist: QualityParameter[];
  categoryPerformanceShortlist: QualityParameter[];
  categoryConstructionShortlist: QualityParameter[];
}











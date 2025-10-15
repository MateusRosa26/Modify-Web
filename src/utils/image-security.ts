// apps/mobile/utils/image-security.ts
// Sistema de segurança ultra-robusto para upload de imagens

import { supabase } from '../lib/supabase';

// Tipos de usuário
export type UserType = 'seller' | 'user' | 'admin';

// Tipos de área de imagem
export type ImageArea = 'profile' | 'products' | 'reviews' | 'banners' | 'branding' | 'cards';

// Tipos de imagem
export type ImageType = 'main' | 'gallery' | 'avatar' | 'cover' | 'banner' | 'logo' | 'card';

// Interface para validação de arquivo
export interface FileValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  mimeType: string;
  fileSize: number;
  dimensions?: { width: number; height: number };
}

// Interface para permissões de upload
export interface UploadPermissions {
  canUpload: boolean;
  maxFileSize: number;
  maxImages: number;
  allowedTypes: string[];
  allowedAreas: ImageArea[];
}

// Configurações de segurança por tipo de usuário
export const SECURITY_CONFIG = {
  seller: {
    maxFileSize: 5 * 1024 * 1024, // 5MB
    maxImages: 50,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    allowedAreas: ['profile', 'products', 'reviews'] as ImageArea[],
    rateLimit: {
      uploads: 10, // 10 uploads por minuto
      window: 60000, // 1 minuto
    },
  },
  user: {
    maxFileSize: 2 * 1024 * 1024, // 2MB
    maxImages: 5,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    allowedAreas: ['reviews'] as ImageArea[],
    rateLimit: {
      uploads: 5, // 5 uploads por minuto
      window: 60000, // 1 minuto
    },
  },
  admin: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    maxImages: 100,
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/svg+xml'],
    allowedAreas: ['banners', 'branding', 'cards'] as ImageArea[],
    rateLimit: {
      uploads: 20, // 20 uploads por minuto
      window: 60000, // 1 minuto
    },
  },
} as const;

// Assinaturas de arquivo válidas (magic numbers)
export const FILE_SIGNATURES = {
  'image/jpeg': ['FF D8 FF'],
  'image/png': ['89 50 4E 47'],
  'image/webp': ['52 49 46 46', '57 45 42 50'],
  'image/gif': ['47 49 46 38'],
  'image/svg+xml': ['3C 3F 78 6D 6C', '3C 73 76 67'],
} as const;

// Função para validar tipo MIME
export function validateMimeType(file: File): boolean {
  const allowedTypes = Object.keys(FILE_SIGNATURES);
  return allowedTypes.includes(file.type);
}

// Função para validar assinatura de arquivo
export async function validateFileSignature(file: File): Promise<boolean> {
  try {
    const buffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(buffer);
    const hex = Array.from(uint8Array.slice(0, 8))
      .map(b => b.toString(16).padStart(2, '0').toUpperCase())
      .join(' ');
    
    const signatures = FILE_SIGNATURES[file.type as keyof typeof FILE_SIGNATURES];
    if (!signatures) return false;
    
    return signatures.some(sig => hex.startsWith(sig));
  } catch (error) {
    console.error('Erro ao validar assinatura do arquivo:', error);
    return false;
  }
}

// Função para validar dimensões da imagem
export async function validateImageDimensions(
  file: File,
  maxWidth: number,
  maxHeight: number
): Promise<{ width: number; height: number; isValid: boolean }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.width,
        height: img.height,
        isValid: img.width <= maxWidth && img.height <= maxHeight,
      });
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0, isValid: false });
    };
    img.src = URL.createObjectURL(file);
  });
}

// Função principal de validação de arquivo
export async function validateImageFile(
  file: File,
  userType: UserType,
  area: ImageArea
): Promise<FileValidation> {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  const config = SECURITY_CONFIG[userType];
  
  // Validar tipo MIME
  if (!validateMimeType(file)) {
    errors.push(`Tipo de arquivo não permitido: ${file.type}`);
  }
  
  // Validar assinatura de arquivo
  const isValidSignature = await validateFileSignature(file);
  if (!isValidSignature) {
    errors.push('Assinatura de arquivo inválida ou corrompida');
  }
  
  // Validar tamanho do arquivo
  if (file.size > config.maxFileSize) {
    errors.push(`Arquivo muito grande. Máximo: ${config.maxFileSize / 1024 / 1024}MB`);
  }
  
  // Validar área permitida
  if (!config.allowedAreas.includes(area)) {
    errors.push(`Área não permitida para este tipo de usuário: ${area}`);
  }
  
  // Validar dimensões (apenas para imagens)
  if (file.type.startsWith('image/') && !file.type.includes('svg')) {
    const maxDimensions = getMaxDimensionsForArea(area);
    const dimensions = await validateImageDimensions(file, maxDimensions.width, maxDimensions.height);
    
    if (!dimensions.isValid) {
      warnings.push(`Imagem será redimensionada. Dimensões atuais: ${dimensions.width}x${dimensions.height}`);
    }
  }
  
  // Avisos de otimização
  if (file.size > config.maxFileSize * 0.8) {
    warnings.push('Arquivo próximo do limite de tamanho. Será comprimido automaticamente.');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    mimeType: file.type,
    fileSize: file.size,
  };
}

// Função para obter dimensões máximas por área
export function getMaxDimensionsForArea(area: ImageArea): { width: number; height: number } {
  const dimensions = {
    profile: { width: 1920, height: 1080 },
    products: { width: 1920, height: 1080 },
    reviews: { width: 800, height: 600 },
    banners: { width: 1920, height: 600 },
    branding: { width: 200, height: 200 },
    cards: { width: 300, height: 200 },
  };
  
  return dimensions[area];
}

// Função para verificar permissões de upload
export function getUploadPermissions(userType: UserType): UploadPermissions {
  const config = SECURITY_CONFIG[userType];
  
  return {
    canUpload: true,
    maxFileSize: config.maxFileSize,
    maxImages: config.maxImages,
    allowedTypes: [...config.allowedTypes],
    allowedAreas: config.allowedAreas,
  };
}

// Função para verificar rate limiting
export async function checkRateLimit(
  userId: string,
  userType: UserType
): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
  const config = SECURITY_CONFIG[userType];
  const now = Date.now();
  const windowStart = now - config.rateLimit.window;
  
  try {
    // Buscar uploads recentes do usuário
    const { data: recentUploads, error } = await supabase
      .from('image_uploads')
      .select('created_at')
      .eq('user_id', userId)
      .gte('created_at', new Date(windowStart).toISOString())
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('Erro ao verificar rate limit:', error);
      return { allowed: true, remaining: config.rateLimit.uploads, resetTime: now + config.rateLimit.window };
    }
    
    const uploadCount = recentUploads?.length || 0;
    const remaining = Math.max(0, config.rateLimit.uploads - uploadCount);
    const allowed = uploadCount < config.rateLimit.uploads;
    
    return {
      allowed,
      remaining,
      resetTime: allowed ? now + config.rateLimit.window : (recentUploads?.[0]?.created_at ? new Date(recentUploads[0].created_at).getTime() + config.rateLimit.window : now + config.rateLimit.window),
    };
  } catch (error) {
    console.error('Erro ao verificar rate limit:', error);
    return { allowed: true, remaining: config.rateLimit.uploads, resetTime: now + config.rateLimit.window };
  }
}

// Função para gerar nome de arquivo seguro
export function generateSecureFileName(
  userId: string,
  area: ImageArea,
  imageType: ImageType,
  timestamp: number,
  fileHash: string
): string {
  const randomSalt = Math.random().toString(36).substring(2, 8);
  const securityHash = `${userId}_${area}_${imageType}_${timestamp}_${fileHash.substring(0, 8)}_${randomSalt}`;
  return `${securityHash}.webp`;
}

// Função para gerar caminho de armazenamento
export function generateStoragePath(
  userType: UserType,
  userId: string,
  area: ImageArea,
  entityId?: string
): string {
  const basePath = `secure/${userType}s/${userId}/${area}`;
  
  if (entityId) {
    return `${basePath}/${entityId}`;
  }
  
  return basePath;
}

// Função para registrar auditoria
export async function logImageAction(
  imageId: string,
  action: 'upload' | 'view' | 'delete' | 'update' | 'compress' | 'download',
  userId: string,
  metadata?: Record<string, any>
): Promise<void> {
  try {
    await supabase
      .from('image_audit_logs')
      .insert({
        image_id: imageId,
        action,
        user_id: userId,
        metadata: metadata || {},
      });
  } catch (error) {
    console.error('Erro ao registrar auditoria:', error);
    // Não falhar o upload por causa de erro de auditoria
  }
}

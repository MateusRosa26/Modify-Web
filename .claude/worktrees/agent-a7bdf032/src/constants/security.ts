/**
 * Configurações de segurança para upload de imagens
 */

import type { ImageArea } from '@utils/image-security';

/**
 * Configurações de segurança por tipo de usuário
 */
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


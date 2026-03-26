// src/utils/image-compression.ts
// Sistema de compressão WebP ultra-otimizado para Web

import imageCompression from 'browser-image-compression';

// Configurações de compressão por tipo de imagem
export const COMPRESSION_CONFIG = {
  // Vendedor - Avatar
  seller_avatar: {
    maxWidthOrHeight: 400,
    quality: 0.9,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Vendedor - Cover
  seller_cover: {
    maxWidthOrHeight: 1920,
    quality: 0.85,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Produto - Principal
  product_main: {
    maxWidthOrHeight: 1920,
    quality: 0.85,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Produto - Galeria
  product_gallery: {
    maxWidthOrHeight: 1200,
    quality: 0.8,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Avaliação
  review_image: {
    maxWidthOrHeight: 800,
    quality: 0.8,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Admin - Banner
  admin_banner: {
    maxWidthOrHeight: 1920,
    quality: 0.9,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Vendedor - Banner Vertical (3:4, exibido max 240×320 no ExploreStoresPage)
  seller_vertical_banner: {
    maxWidthOrHeight: 800,
    quality: 0.85,
    fileType: 'image/webp',
    useWebWorker: true,
  },

  // Admin - Logo
  admin_logo: {
    maxWidthOrHeight: 200,
    quality: 0.95,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  
  // Admin - Card
  admin_card: {
    maxWidthOrHeight: 300,
    quality: 0.85,
    fileType: 'image/webp',
    useWebWorker: true,
  },
} as const;

// Configurações de thumbnails
export const THUMBNAIL_CONFIG = {
  small: {
    maxWidthOrHeight: 150,
    quality: 0.75,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  medium: {
    maxWidthOrHeight: 600,
    quality: 0.8,
    fileType: 'image/webp',
    useWebWorker: true,
  },
  micro: {
    maxWidthOrHeight: 50,
    quality: 0.7,
    fileType: 'image/webp',
    useWebWorker: true,
  },
} as const;

// Tipos de imagem suportados
export type ImageType = keyof typeof COMPRESSION_CONFIG;
export type ThumbnailSize = keyof typeof THUMBNAIL_CONFIG;

// Interface para resultado de compressão
export interface CompressionResult {
  file: File;
  uri: string;
  width: number;
  height: number;
  size: number;
  format: string;
  quality: number;
  compressionRatio: number;
  processingTime: number;
}

// Interface para resultado de thumbnails
export interface ThumbnailResult {
  small?: CompressionResult;
  medium?: CompressionResult;
  micro?: CompressionResult;
}

// Função principal de compressão
export async function compressImage(
  imageFile: File,
  type: ImageType,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
  }
): Promise<CompressionResult> {
  const startTime = Date.now();
  
  const config = COMPRESSION_CONFIG[type];
  
  // Validar se o tipo existe na configuração
  if (!config) {
    throw new Error(`Tipo de imagem não suportado: ${type}. Tipos disponíveis: ${Object.keys(COMPRESSION_CONFIG).join(', ')}`);
  }
  
  const finalMaxSize = options?.maxWidth || options?.maxHeight || config.maxWidthOrHeight;
  const finalQuality = options?.quality || config.quality;
  
  try {
    // Configuração para compressão
    const compressionOptions = {
      maxWidthOrHeight: finalMaxSize,
      quality: finalQuality,
      fileType: config.fileType,
      useWebWorker: config.useWebWorker,
    };
    
    const compressedBlob = await imageCompression(imageFile, compressionOptions);

    // Criar File com nome .webp para garantir content-type correto no upload
    const webpName = imageFile.name.replace(/\.[^.]+$/, '.webp');
    const compressedFile = new File([compressedBlob], webpName, {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    // Criar URL para o arquivo comprimido
    const uri = URL.createObjectURL(compressedFile);

    // Obter dimensões da imagem
    const dimensions = await getImageDimensions(compressedFile);

    const processingTime = Date.now() - startTime;

    // Calcular ratio de compressão
    const originalSize = imageFile.size;
    const compressedSize = compressedFile.size;
    const compressionRatio = originalSize > 0 ? compressedSize / originalSize : 1;

    return {
      file: compressedFile,
      uri,
      width: dimensions.width,
      height: dimensions.height,
      size: compressedSize,
      format: 'webp',
      quality: finalQuality,
      compressionRatio,
      processingTime,
    };
  } catch (error) {
    console.error('Erro na compressão da imagem:', error);
    throw new Error(`Falha na compressão da imagem: ${error}`);
  }
}

// Função para gerar thumbnails
export async function generateThumbnails(
  imageFile: File,
  sizes: ThumbnailSize[] = ['small', 'medium', 'micro']
): Promise<ThumbnailResult> {
  const thumbnails: ThumbnailResult = {};
  
  try {
    const promises = sizes.map(async (size) => {
      const config = THUMBNAIL_CONFIG[size];
      
      const compressedBlob = await imageCompression(imageFile, {
        maxWidthOrHeight: config.maxWidthOrHeight,
        fileType: config.fileType,
        useWebWorker: config.useWebWorker,
      });

      const webpName = imageFile.name.replace(/\.[^.]+$/, `.${size}.webp`);
      const compressedFile = new File([compressedBlob], webpName, {
        type: 'image/webp',
        lastModified: Date.now(),
      });

      const uri = URL.createObjectURL(compressedFile);
      const dimensions = await getImageDimensions(compressedFile);

      return {
        size,
        result: {
          file: compressedFile,
          uri,
          width: dimensions.width,
          height: dimensions.height,
          size: compressedFile.size,
          format: 'webp',
          quality: config.quality,
          compressionRatio: imageFile.size > 0 ? compressedFile.size / imageFile.size : 1,
          processingTime: 0,
        },
      };
    });
    
    const results = await Promise.all(promises);
    
    results.forEach(({ size, result }) => {
      thumbnails[size] = result;
    });
    
    return thumbnails;
  } catch (error) {
    console.error('Erro na geração de thumbnails:', error);
    throw new Error(`Falha na geração de thumbnails: ${error}`);
  }
}

// Função para obter dimensões da imagem
async function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar imagem para obter dimensões'));
    };
    img.src = url;
  });
}

// Função para validar tipo de arquivo (adaptada para Web)
export function validateImageFile(file: File): boolean {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  return !!(file && file.type && allowedTypes.includes(file.type));
}

// Função para calcular tamanho do arquivo
export function getFileSize(file: File): number {
  return file.size;
}

// Função para gerar hash de segurança (usando Web Crypto API)
export async function generateSecurityHash(
  userId: string,
  timestamp: number,
  fileHash: string
): Promise<string> {
  const data = `${userId}_${timestamp}_${fileHash}`;
  
  try {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);
  } catch (error) {
    // Fallback para navegadores sem Web Crypto API
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let result = '';
    let i = 0;
    
    while (i < data.length) {
      const a = data.charCodeAt(i++);
      const b = i < data.length ? data.charCodeAt(i++) : 0;
      const c = i < data.length ? data.charCodeAt(i++) : 0;
      
      const bitmap = (a << 16) | (b << 8) | c;
      
      result += chars.charAt((bitmap >> 18) & 63);
      result += chars.charAt((bitmap >> 12) & 63);
      result += i - 2 < data.length ? chars.charAt((bitmap >> 6) & 63) : '=';
      result += i - 1 < data.length ? chars.charAt(bitmap & 63) : '=';
    }
    
    return result.replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
  }
}

// Função para gerar hash do arquivo (usando Web Crypto API)
export async function generateFileHash(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (error) {
    // Fallback: usar timestamp e dados do arquivo
    const timestamp = Date.now();
    const name = file.name || 'unknown';
    const size = file.size || 0;
    return `${timestamp}_${name}_${size}`.replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  }
}

// apps/mobile/utils/image-compression.ts
// Sistema de compressão WebP ultra-otimizado

import * as ImageManipulator from 'expo-image-manipulator';

// Configurações de compressão por tipo de imagem
export const COMPRESSION_CONFIG = {
  // Vendedor - Avatar
  seller_avatar: {
    width: 400,
    height: 400,
    quality: 90,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.9,
  },
  
  // Vendedor - Cover
  seller_cover: {
    width: 1920,
    height: 1080,
    quality: 85,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.85,
  },
  
  // Produto - Principal
  product_main: {
    width: 1920,
    height: 1080,
    quality: 85,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.85,
  },
  
  // Produto - Galeria
  product_gallery: {
    width: 1200,
    height: 800,
    quality: 80,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.8,
  },
  
  // Avaliação
  review_image: {
    width: 800,
    height: 600,
    quality: 80,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.8,
  },
  
  // Admin - Banner
  admin_banner: {
    width: 1920,
    height: 600,
    quality: 90,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.9,
  },
  
  // Admin - Logo
  admin_logo: {
    width: 200,
    height: 200,
    quality: 95,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.95,
  },
  
  // Admin - Card
  admin_card: {
    width: 300,
    height: 200,
    quality: 85,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.85,
  },
} as const;

// Configurações de thumbnails
export const THUMBNAIL_CONFIG = {
  small: {
    width: 150,
    height: 150,
    quality: 75,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.75,
  },
  medium: {
    width: 600,
    height: 400,
    quality: 80,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.8,
  },
  micro: {
    width: 50,
    height: 50,
    quality: 70,
    format: ImageManipulator.SaveFormat.WEBP,
    compress: 0.7,
  },
} as const;

// Tipos de imagem suportados
export type ImageType = keyof typeof COMPRESSION_CONFIG;
export type ThumbnailSize = keyof typeof THUMBNAIL_CONFIG;

// Interface para resultado de compressão
export interface CompressionResult {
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
  imageUri: string,
  type: ImageType,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
  }
): Promise<CompressionResult> {
  const startTime = Date.now();
  
  const config = COMPRESSION_CONFIG[type];
  const finalWidth = options?.maxWidth || config.width;
  const finalHeight = options?.maxHeight || config.height;
  const finalQuality = options?.quality || config.quality;
  
  try {
    const result = await ImageManipulator.manipulateAsync(
      imageUri,
      [
        {
          resize: {
            width: finalWidth,
            height: finalHeight,
          },
        },
      ],
      {
        compress: config.compress,
        format: config.format,
        base64: false,
      }
    );
    
    const processingTime = Date.now() - startTime;
    
    // Calcular ratio de compressão (aproximado)
    const compressionRatio = result.width && result.height 
      ? (result.width * result.height) / (finalWidth * finalHeight)
      : 1;
    
    return {
      uri: result.uri,
      width: result.width,
      height: result.height,
      size: 0, // Será calculado depois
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
  imageUri: string,
  sizes: ThumbnailSize[] = ['small', 'medium', 'micro']
): Promise<ThumbnailResult> {
  const thumbnails: ThumbnailResult = {};
  
  try {
    const promises = sizes.map(async (size) => {
      const config = THUMBNAIL_CONFIG[size];
      const result = await ImageManipulator.manipulateAsync(
        imageUri,
        [
          {
            resize: {
              width: config.width,
              height: config.height,
            },
          },
        ],
        {
          compress: config.compress,
          format: config.format,
          base64: false,
        }
      );
      
      return {
        size,
        result: {
          uri: result.uri,
          width: result.width,
          height: result.height,
          size: 0,
          format: 'webp',
          quality: config.quality,
          compressionRatio: 1,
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

// Função para validar tipo de arquivo (adaptada para React Native)
export function validateImageFile(file: any): boolean {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  return file && file.type && allowedTypes.includes(file.type);
}

// Função para calcular tamanho do arquivo
export async function getFileSize(uri: string): Promise<number> {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return blob.size;
  } catch (error) {
    console.error('Erro ao calcular tamanho do arquivo:', error);
    return 0;
  }
}

// Função para gerar hash de segurança (simplificada para React Native)
export async function generateSecurityHash(
  userId: string,
  timestamp: number,
  fileHash: string
): Promise<string> {
  // Usar uma implementação simples baseada em string para React Native
  const data = `${userId}_${timestamp}_${fileHash}`;
  
  // Implementação manual de base64 para React Native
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

// Função para gerar hash do arquivo (simplificada para React Native)
export async function generateFileHash(file: any): Promise<string> {
  // Implementação simplificada para React Native
  try {
    const buffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(buffer);
    let hash = 0;
    
    for (let i = 0; i < uint8Array.length; i++) {
      const char = uint8Array[i];
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(16).padStart(8, '0');
  } catch (error) {
    // Fallback: usar timestamp e dados do arquivo
    const timestamp = Date.now();
    const name = file.name || 'unknown';
    const size = file.size || 0;
    return `${timestamp}_${name}_${size}`.replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  }
}

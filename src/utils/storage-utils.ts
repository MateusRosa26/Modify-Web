import { supabase } from '../lib/supabase';

/**
 * Gera URL pública do Supabase Storage
 * @param bucket Nome do bucket
 * @param path Caminho do arquivo
 * @returns URL pública completa
 */
export const getStoragePublicUrl = (bucket: string, path: string): string => {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
};

/**
 * URLs específicas para logos do projeto
 */
export const STORAGE_URLS = {
  LOGO_MAIN: () => getStoragePublicUrl('logos', 'modify-logo.png'),
  LOGO_SMALL: () => getStoragePublicUrl('logos', 'modify-logo.png'),
  LOGO_OLD: () => getStoragePublicUrl('logos', 'LOGO C EFEITOS S_ BG.png'),
} as const;

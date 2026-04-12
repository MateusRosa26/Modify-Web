/**
 * Utilitários para upload de Notas Fiscais Eletrônicas (NF-E)
 */

import { supabase } from '@lib/supabase';
import type { OrderInvoice, InvoiceUploadResult } from '../types/order';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_FILE_TYPES = ['application/pdf'];
const ALLOWED_EXTENSIONS = ['.pdf'];

/**
 * Valida se o arquivo é um PDF válido
 */
export function validateInvoiceFile(file: File): { valid: boolean; error?: string } {
  // Verificar tipo MIME
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Apenas arquivos PDF são permitidos. Por favor, selecione um arquivo PDF.',
    };
  }

  // Verificar extensão
  const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return {
      valid: false,
      error: 'Apenas arquivos com extensão .pdf são permitidos.',
    };
  }

  // Verificar tamanho
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `O arquivo é muito grande. Tamanho máximo permitido: ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)}MB.`,
    };
  }

  // Verificar se o arquivo não está vazio
  if (file.size === 0) {
    return {
      valid: false,
      error: 'O arquivo está vazio. Por favor, selecione um arquivo válido.',
    };
  }

  return { valid: true };
}

/**
 * Gera um nome de arquivo seguro e único
 */
function generateSecureFileName(
  orderId: string,
  originalFileName: string,
  timestamp: number
): string {
  // Remove caracteres especiais e espaços do nome original
  const sanitized = originalFileName
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/\s+/g, '_')
    .toLowerCase();

  // Pega apenas o nome sem extensão
  const nameWithoutExt = sanitized.substring(0, sanitized.lastIndexOf('.pdf')) || 'nfe';
  
  // Gera hash curto do orderId para evitar colisões
  const hash = orderId.substring(0, 8);
  
  // Retorna: timestamp_hash_nome.pdf
  return `${timestamp}_${hash}_${nameWithoutExt}.pdf`;
}

/**
 * Faz upload da NF-E para o Supabase Storage
 */
export async function uploadInvoiceFile(
  file: File,
  orderId: string,
  sellerId: string,
  userId: string
): Promise<InvoiceUploadResult> {
  try {
    // 1. Validar arquivo
    const validation = validateInvoiceFile(file);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
      };
    }

    // 2. Gerar nome e caminho do arquivo
    const timestamp = Date.now();
    const fileName = generateSecureFileName(orderId, file.name, timestamp);
    const storagePath = `seller/${sellerId}/orders/${orderId}/${fileName}`;

    // 3. Upload para Supabase Storage (contentType garante que o link abra como PDF no email)
    const { error: uploadError } = await supabase.storage
      .from('order-invoices')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false, // Não sobrescrever se já existir
        contentType: 'application/pdf',
      });

    if (uploadError) {
      console.error('Erro no upload da NF-E:', uploadError);
      const isBucketMissing =
        uploadError.message?.toLowerCase().includes('bucket') ||
        uploadError.message?.toLowerCase().includes('not found') ||
        uploadError.message === 'Bucket not found';
      const userMessage = isBucketMissing
        ? `Bucket "order-invoices" não encontrado. Crie o bucket no Supabase Dashboard: Storage → New bucket → Nome: order-invoices (privado, 10MB, application/pdf).`
        : `Erro ao fazer upload do arquivo: ${uploadError.message}`;
      return {
        success: false,
        error: userMessage,
      };
    }

    // 4. Obter URL pública
    const { data: { publicUrl } } = supabase.storage
      .from('order-invoices')
      .getPublicUrl(storagePath);

    // 5. Salvar referência no banco de dados
    const { data: invoiceData, error: dbError } = await supabase
      .from('order_invoices')
      .insert({
        order_id: orderId,
        seller_id: sellerId,
        file_name: file.name,
        file_path: storagePath,
        file_url: publicUrl,
        file_size: file.size,
        file_type: file.type,
        uploaded_by: userId,
        uploaded_at: new Date().toISOString(),
        sent_to_customer: false,
        is_active: true,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Erro ao salvar NF-E no banco:', dbError);
      
      // Tentar remover o arquivo do storage se falhou ao salvar no banco
      await supabase.storage
        .from('order-invoices')
        .remove([storagePath]);

      return {
        success: false,
        error: `Erro ao salvar informações da NF-E: ${dbError.message}`,
      };
    }

    return {
      success: true,
      invoice: invoiceData as OrderInvoice,
    };
  } catch (error) {
    console.error('Erro inesperado no upload da NF-E:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado ao fazer upload da NF-E',
    };
  }
}

/**
 * Busca todas as NF-Es de um pedido
 */
export async function getOrderInvoices(orderId: string): Promise<OrderInvoice[]> {
  try {
    const { data, error } = await supabase
      .from('order_invoices')
      .select('*')
      .eq('order_id', orderId)
      .eq('is_active', true)
      .order('uploaded_at', { ascending: false });

    if (error) {
      console.error('Erro ao buscar NF-Es:', error);
      throw error;
    }

    return (data as OrderInvoice[]) || [];
  } catch (error) {
    console.error('Erro ao buscar NF-Es do pedido:', error);
    return [];
  }
}

/**
 * Desativa uma NF-E (soft delete)
 */
export async function deactivateInvoice(invoiceId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('order_invoices')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', invoiceId);

    if (error) {
      console.error('Erro ao desativar NF-E:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Erro ao desativar NF-E:', error);
    return false;
  }
}


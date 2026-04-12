/**
 * Tipos relacionados a pedidos e NF-E
 */

export interface OrderInvoice {
  id: string;
  order_id: string;
  seller_id: string;
  file_name: string;
  file_path: string;
  file_url: string;
  file_size: number;
  file_type: string;
  uploaded_by: string;
  uploaded_at: string;
  sent_to_customer: boolean;
  sent_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InvoiceUploadResult {
  success: boolean;
  invoice?: OrderInvoice;
  error?: string;
}


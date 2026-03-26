/**
 * Sistema de Email Próprio - Modify
 * Serviço de envio de emails sem dependências externas
 */

export interface EmailData {
  to: string;
  template: string;
  data: {
    email: string;
    token?: string;
    fallbackCode?: string;
    [key: string]: any;
  };
}

export class EmailService {
  private static instance: EmailService;
  
  private constructor() {}
  
  public static getInstance(): EmailService {
    if (!EmailService.instance) {
      EmailService.instance = new EmailService();
    }
    return EmailService.instance;
  }

  /**
   * Enviar email de verificação
   */
  async sendVerificationEmail(email: string, token: string, fallbackCode: string): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: email,
        template: 'verification',
        data: {
          email,
          token,
          fallbackCode
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de verificação:', error);
      return false;
    }
  }

  /**
   * Enviar email de recuperação de senha
   */
  async sendPasswordResetEmail(email: string, code: string): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: email,
        template: 'password_reset',
        data: {
          email,
          code
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de recuperação:', error);
      return false;
    }
  }

  /**
   * Enviar email de boas-vindas
   */
  async sendWelcomeEmail(email: string, name: string): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: email,
        template: 'welcome',
        data: {
          email,
          name
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de boas-vindas:', error);
      return false;
    }
  }

  /**
   * Enviar email de ticket de suporte
   */
  async sendSupportTicketEmail(ticketData: {
    ticketNumber: string;
    subject: string;
    category: string;
    userName: string;
    userEmail: string;
    userType: string;
    description: string;
    orderId?: string;
  }): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: 'contato@modifybr.com', // Email de destino para receber tickets
        template: 'support_ticket',
        data: {
          ...ticketData,
          email: ticketData.userEmail // Adicionar email obrigatório
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de ticket:', error);
      return false;
    }
  }

  /**
   * Enviar email de nova venda para vendedor
   * Nota: Este método é para uso manual. O sistema automático usa a Edge Function.
   */
  async sendSellerNewSaleEmail(saleData: {
    sellerEmail: string;
    orderNumber: string;
    sellerName?: string;
    customerName?: string;
    totalAmount: number;
    subtotal: number;
    shippingCost?: number;
    discountAmount?: number;
    orderDate: string;
    paymentMethod: string;
    paymentStatus: string;
    items?: Array<{
      productName: string;
      quantity: number;
      price: number;
    }>;
    customerNotes?: string;
    orderUrl?: string;
  }): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: saleData.sellerEmail,
        template: 'seller_new_sale',
        data: {
          email: saleData.sellerEmail, // Email obrigatório
          ...saleData
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de nova venda:', error);
      return false;
    }
  }

  /**
   * Enviar email de nota fiscal para cliente
   */
  async sendOrderInvoiceEmail(invoiceData: {
    to: string;
    orderNumber: string;
    customerName?: string;
    invoiceUrl: string;
    invoiceFileName?: string;
    filePath?: string;
  }): Promise<boolean> {
    try {
      const emailData: EmailData = {
        to: invoiceData.to,
        template: 'order_invoice',
        data: {
          email: invoiceData.to, // Email obrigatório
          orderNumber: invoiceData.orderNumber,
          customerName: invoiceData.customerName,
          invoiceUrl: invoiceData.invoiceUrl,
          invoiceFileName: invoiceData.invoiceFileName
        }
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de nota fiscal:', error);
      return false;
    }
  }

  /**
   * Enviar email genérico
   * Processa o template localmente e envia HTML pronto para a Edge Function
   */
  async sendEmail(emailData: EmailData): Promise<boolean> {
    try {
      console.log('[EmailService] Iniciando envio de email:', {
        to: emailData.to,
        template: emailData.template,
        hasData: !!emailData.data
      });

      // Importar templates
      const { templates } = await import('./templates');
      
      // Processar template localmente
      const templateFn = templates[emailData.template as keyof typeof templates];
      if (!templateFn) {
        console.error(`[EmailService] ERROR: Template '${emailData.template}' não encontrado`);
        return false;
      }

      // Adicionar appUrl aos dados se for template de verificação
      const templateData = { ...emailData.data };
      if (emailData.template === 'verification') {
        templateData.appUrl = import.meta.env.VITE_APP_URL || 'https://www.modifybr.com';
      }

      // Gerar conteúdo do email usando o template
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const emailContent = (templateFn as (data: any) => any)(templateData);
      
      console.log('[EmailService] Template processado:', {
        subject: emailContent.subject,
        htmlLength: emailContent.html.length,
        textLength: emailContent.text.length
      });

      // Usar o cliente Supabase existente
      const { supabase } = await import('../../lib/supabase');

      console.log('[EmailService] Invocando Edge Function send-email com conteúdo processado...');
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: emailData.to,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        }
      });

      if (error) {
        console.error('[EmailService] ERROR: Erro na Edge Function:', {
          error,
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        return false;
      }

      console.log('[EmailService] Resposta da Edge Function:', {
        data,
        success: data?.success
      });

      const success = data?.success || false;
      if (!success) {
        console.warn('[EmailService] WARN: Edge Function retornou success=false:', data);
        if (data?.error) {
          console.error('[EmailService] ERROR: Erro detalhado:', data.error);
          console.error('[EmailService] ERROR: Detalhes:', data.details);
        }
      }

      return success;
    } catch (error) {
      console.error('[EmailService] ERROR: Erro ao enviar email (catch):', {
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }
}

export default EmailService;
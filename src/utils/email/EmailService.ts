/**
 * Sistema de Email Próprio - Modify
 * Serviço de envio de emails sem dependências externas
 */

export interface EmailAttachment {
  filename: string;
  content: string; // Base64
  contentType?: string;
}

export interface EmailData {
  to: string;
  template: string;
  data: {
    email: string;
    token?: string;
    fallbackCode?: string;
    [key: string]: any;
  };
  attachments?: EmailAttachment[];
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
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
    priority: string;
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
   * Enviar email com NF-e anexada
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
      console.log('📧 [EmailService] Preparando envio de NF-e:', {
        to: invoiceData.to,
        orderNumber: invoiceData.orderNumber,
        fileName: invoiceData.invoiceFileName,
        hasFilePath: !!invoiceData.filePath
      });

      // Preparar dados do template
      const emailData: EmailData = {
        to: invoiceData.to,
        template: 'order_invoice',
        data: {
          email: invoiceData.to,
          orderNumber: invoiceData.orderNumber,
          customerName: invoiceData.customerName,
          invoiceUrl: invoiceData.invoiceUrl,
          invoiceFileName: invoiceData.invoiceFileName
        }
      };

      // Se temos o caminho do arquivo, baixar e anexar
      if (invoiceData.filePath) {
        console.log('📎 [EmailService] Baixando PDF para anexar:', invoiceData.filePath);
        
        try {
          const { supabase } = await import('../../lib/supabase');
          
          // Baixar o arquivo do Storage
          const { data: fileData, error: downloadError } = await supabase
            .storage
            .from('order-invoices')
            .download(invoiceData.filePath);

          if (downloadError) {
            console.error('❌ [EmailService] Erro ao baixar PDF:', downloadError);
            console.warn('⚠️ [EmailService] Enviando email sem anexo (com link apenas)');
          } else if (fileData) {
            // Converter Blob para Base64
            const base64 = await this.blobToBase64(fileData);
            
            emailData.attachments = [{
              filename: invoiceData.invoiceFileName || 'nota-fiscal.pdf',
              content: base64,
              contentType: 'application/pdf'
            }];
            
            console.log('✅ [EmailService] PDF anexado com sucesso:', {
              filename: invoiceData.invoiceFileName,
              sizeKB: Math.round(fileData.size / 1024)
            });
          }
        } catch (attachError) {
          console.error('❌ [EmailService] Erro ao processar anexo:', attachError);
          console.warn('⚠️ [EmailService] Continuando com envio sem anexo');
        }
      } else {
        console.warn('⚠️ [EmailService] filePath não fornecido, enviando apenas link');
      }

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('❌ [EmailService] Erro ao enviar email de NF-e:', error);
      return false;
    }
  }

  /**
   * Converte Blob para Base64
   */
  private async blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        // Remove o prefixo "data:application/pdf;base64,"
        const base64Content = base64.split(',')[1];
        resolve(base64Content);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Enviar email genérico
   * Processa o template localmente e envia HTML pronto para a Edge Function
   */
  async sendEmail(emailData: EmailData): Promise<boolean> {
    try {
      console.log('📧 [EmailService] Iniciando envio de email:', {
        to: emailData.to,
        template: emailData.template,
        hasData: !!emailData.data,
        hasAttachments: !!emailData.attachments
      });

      // Importar templates
      const { templates } = await import('./templates');
      
      // Processar template localmente
      const templateFn = templates[emailData.template as keyof typeof templates];
      if (!templateFn) {
        console.error(`❌ [EmailService] Template '${emailData.template}' não encontrado`);
        return false;
      }

      // Adicionar appUrl aos dados se for template de verificação
      const templateData = { ...emailData.data };
      if (emailData.template === 'verification') {
        templateData.appUrl = import.meta.env.VITE_APP_URL || 'https://app.modifybr.com';
      }

      // Gerar conteúdo do email usando o template
      const emailContent = templateFn(templateData);
      
      console.log('📧 [EmailService] Template processado:', {
        subject: emailContent.subject,
        htmlLength: emailContent.html.length,
        textLength: emailContent.text.length
      });

      // Usar o cliente Supabase existente
      const { supabase } = await import('../../lib/supabase');

      // Preparar payload
      const payload: any = {
        to: emailData.to,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      };

      // Adicionar anexos se existirem
      if (emailData.attachments && emailData.attachments.length > 0) {
        payload.attachments = emailData.attachments;
        console.log('📎 [EmailService] Incluindo anexos:', emailData.attachments.length);
      }

      console.log('📧 [EmailService] Invocando Edge Function send-email...');
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: payload
      });

      if (error) {
        console.error('❌ [EmailService] Erro na Edge Function:', {
          error,
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        return false;
      }

      console.log('📧 [EmailService] Resposta da Edge Function:', {
        data,
        success: data?.success
      });

      const success = data?.success || false;
      if (!success) {
        console.warn('⚠️ [EmailService] Edge Function retornou success=false:', data);
        if (data?.error) {
          console.error('❌ [EmailService] Erro detalhado:', data.error);
          console.error('❌ [EmailService] Detalhes:', data.details);
        }
      }

      return success;
    } catch (error) {
      console.error('❌ [EmailService] Erro ao enviar email (catch):', {
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }
}

export default EmailService;
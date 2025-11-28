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
   * Enviar email genérico
   */
  async sendEmail(emailData: EmailData): Promise<boolean> {
    try {
      console.log('📧 [EmailService] Iniciando envio de email:', {
        to: emailData.to,
        template: emailData.template,
        hasData: !!emailData.data
      });

      // Usar o cliente Supabase existente
      const { supabase } = await import('../../lib/supabase');

      console.log('📧 [EmailService] Invocando Edge Function send-email...');
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: emailData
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
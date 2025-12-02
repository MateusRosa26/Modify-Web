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
        data: ticketData
      };

      return await this.sendEmail(emailData);
    } catch (error) {
      console.error('Erro ao enviar email de ticket:', error);
      return false;
    }
  }

  /**
   * Enviar email genérico
   * Processa o template localmente e envia HTML pronto para a Edge Function
   */
  async sendEmail(emailData: EmailData): Promise<boolean> {
    try {
      console.log('📧 EmailService.sendEmail - Iniciando envio...');
      console.log('📧 Dados do email:', {
        to: emailData.to,
        template: emailData.template,
        dataKeys: Object.keys(emailData.data)
      });
      
      // Importar templates
      const { templates } = await import('./templates');
      
      // Processar template localmente
      const templateFn = templates[emailData.template];
      if (!templateFn) {
        console.error(`❌ Template '${emailData.template}' não encontrado`);
        return false;
      }

      // Adicionar appUrl aos dados se for template de verificação
      const templateData = { ...emailData.data };
      if (emailData.template === 'verification') {
        // Usar localhost em desenvolvimento, senão usar variável de ambiente ou produção
        templateData.appUrl = import.meta.env.VITE_APP_URL || 
          (import.meta.env.DEV ? 'http://localhost:5173' : 'https://app.modifybr.com');
      }

      // Gerar conteúdo do email usando o template
      const emailContent = templateFn(templateData);
      
      // Usar o cliente Supabase existente
      const { supabase } = await import('../../src/lib/supabase');

      console.log('📧 Chamando Edge Function send-email com conteúdo processado...');
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: emailData.to,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        }
      });

      console.log('📧 Resposta da Edge Function:', {
        data: JSON.stringify(data, null, 2),
        error: error ? JSON.stringify(error, null, 2) : null
      });

      if (error) {
        console.error('❌ Erro na Edge Function:', error);
        return false;
      }

      const success = data?.success || false;
      console.log('📧 Resultado do envio:', success ? '✅ Sucesso' : '❌ Falhou');
      
      if (!success && data?.error) {
        console.error('❌ Erro detalhado:', data.error);
        console.error('❌ Detalhes:', data.details);
      }

      return success;
    } catch (error) {
      console.error('❌ Erro ao enviar email:', error);
      console.error('❌ Stack:', error instanceof Error ? error.stack : 'N/A');
      return false;
    }
  }
}

export default EmailService;
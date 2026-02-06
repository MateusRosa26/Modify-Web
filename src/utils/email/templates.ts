/**
 * Templates de Email - Sistema Próprio Modify
 * Templates HTML para diferentes tipos de email
 */

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface TemplateData {
  email: string;
  token?: string;
  fallbackCode?: string;
  code?: string;
  name?: string;
  [key: string]: any;
}

/**
 * Template de verificação de email
 */
export function verificationTemplate(data: TemplateData): EmailTemplate {
  const { token, fallbackCode } = data;
  
  return {
    subject: 'Verifique seu email - Modify',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verificação de Email - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #4F46E5; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .button { 
            display: inline-block; 
            background: #4F46E5; 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .code { 
            background: #e5e7eb; 
            padding: 15px; 
            border-radius: 6px; 
            font-family: monospace; 
            font-size: 18px; 
            text-align: center; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Verificação de Email</p>
          </div>
          
          <div class="content">
            <h2>Olá!</h2>
            <p>Obrigado por se cadastrar no Modify. Para ativar sua conta, verifique seu email clicando no botão abaixo:</p>
            
            <div style="text-align: center;">
              <a href="${import.meta.env.VITE_APP_URL || (import.meta.env.DEV ? 'http://localhost:5173' : 'https://app.modifybr.com')}/seller/verify-email?token=${token}" class="button">
                Verificar Email
              </a>
            </div>
            
            <p>Ou use este código de verificação:</p>
            <div class="code">${fallbackCode}</div>
            
            <p>Este link e código expiram em 10 minutos.</p>
            <p>Se você não criou uma conta no Modify, ignore este email.</p>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Verificação de Email - Modify
      
      Olá!
      
      Obrigado por se cadastrar no Modify. Para ativar sua conta, acesse:
      ${import.meta.env.VITE_APP_URL || (import.meta.env.DEV ? 'http://localhost:5173' : 'https://app.modifybr.com')}/seller/verify-email?token=${token}
      
      Ou use este código de verificação: ${fallbackCode}
      
      Este link e código expiram em 10 minutos.
      Se você não criou uma conta no Modify, ignore este email.
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Template de recuperação de senha
 */
export function passwordResetTemplate(data: TemplateData): EmailTemplate {
  const { code } = data;
  
  return {
    subject: 'Recuperação de Senha - Modify',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Recuperação de Senha - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #DC2626; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .code { 
            background: #e5e7eb; 
            padding: 15px; 
            border-radius: 6px; 
            font-family: monospace; 
            font-size: 18px; 
            text-align: center; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Recuperação de Senha</p>
          </div>
          
          <div class="content">
            <h2>Recuperação de Senha</h2>
            <p>Você solicitou a recuperação de senha para sua conta no Modify.</p>
            
            <p>Use este código para redefinir sua senha:</p>
            <div class="code">${code}</div>
            
            <p>Este código expira em 15 minutos.</p>
            <p>Se você não solicitou esta recuperação, ignore este email.</p>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Recuperação de Senha - Modify
      
      Você solicitou a recuperação de senha para sua conta no Modify.
      
      Use este código para redefinir sua senha: ${code}
      
      Este código expira em 15 minutos.
      Se você não solicitou esta recuperação, ignore este email.
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Template de boas-vindas
 */
export function welcomeTemplate(data: TemplateData): EmailTemplate {
  const { name } = data;
  
  return {
    subject: 'Bem-vindo ao Modify!',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Bem-vindo ao Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #059669; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .button { 
            display: inline-block; 
            background: #059669; 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Bem-vindo!</p>
          </div>
          
          <div class="content">
            <h2>Olá, ${name || 'Usuário'}!</h2>
            <p>Bem-vindo ao Modify! Sua conta foi criada com sucesso.</p>
            
            <p>Você pode começar a usar nossa plataforma agora mesmo:</p>
            <ul>
              <li>Explorar produtos</li>
              <li>Criar sua loja</li>
              <li>Conectar-se com outros usuários</li>
            </ul>
            
            <div style="text-align: center;">
              <a href="https://www.modifybr.com.br" class="button">
                Começar a Usar
              </a>
            </div>
            
            <p>Se você tiver alguma dúvida, nossa equipe está aqui para ajudar!</p>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Bem-vindo ao Modify!
      
      Olá, ${name || 'Usuário'}!
      
      Bem-vindo ao Modify! Sua conta foi criada com sucesso.
      
      Você pode começar a usar nossa plataforma agora mesmo:
      - Explorar produtos
      - Criar sua loja
      - Conectar-se com outros usuários
      
      Acesse: https://www.modifybr.com.br
      
      Se você tiver alguma dúvida, nossa equipe está aqui para ajudar!
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Mapa de templates
 */
import { supportTicketTemplate } from './templates/support-ticket';
import { sellerNewSaleTemplate } from './templates/seller-new-sale';
import { orderInvoiceTemplate } from './templates/order-invoice';

export const templates = {
  verification: verificationTemplate,
  password_reset: passwordResetTemplate,
  welcome: welcomeTemplate,
  support_ticket: supportTicketTemplate as (data: any) => EmailTemplate,
  seller_new_sale: sellerNewSaleTemplate as (data: any) => EmailTemplate,
  order_invoice: orderInvoiceTemplate as (data: any) => EmailTemplate
};
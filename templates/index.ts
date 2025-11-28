/**
 * Sistema de Email Próprio - Modify
 * Exportações principais do sistema de email
 */

export { EmailService } from './EmailService';
export { 
  templates, 
  verificationTemplate, 
  passwordResetTemplate, 
  welcomeTemplate 
} from './templates';

export type { EmailData, EmailTemplate, TemplateData } from './EmailService';
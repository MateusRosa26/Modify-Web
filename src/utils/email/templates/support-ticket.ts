/**
 * Template de email para tickets de suporte
 */

export interface SupportTicketEmailData {
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  userName: string;
  userEmail: string;
  userType: string;
  description: string;
  orderId?: string;
}

export interface SupportTicketEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function supportTicketTemplate(data: SupportTicketEmailData): SupportTicketEmailTemplate {
  return {
    subject: `Novo Ticket de Suporte #${data.ticketNumber} - ${data.subject}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Novo Ticket de Suporte - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #DC2626; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .ticket-info { 
            background: #e5e7eb; 
            padding: 15px; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .ticket-number { 
            font-size: 18px; 
            font-weight: bold; 
            color: #DC2626; 
          }
          .user-info { 
            background: #f3f4f6; 
            padding: 15px; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .description { 
            background: white; 
            padding: 15px; 
            border-left: 4px solid #DC2626; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Novo Ticket de Suporte</p>
          </div>
          
          <div class="content">
            <h2>Novo ticket recebido!</h2>
            <p>Um novo ticket de suporte foi criado e precisa de atenção.</p>
            
            <div class="ticket-info">
              <div class="ticket-number">Ticket #${data.ticketNumber}</div>
              <p><strong>Assunto:</strong> ${data.subject}</p>
              <p><strong>Categoria:</strong> ${data.category}</p>
              <p><strong>Prioridade:</strong> ${data.priority}</p>
              <p><strong>Data:</strong> ${new Date().toLocaleString('pt-BR')}</p>
            </div>
            
            <div class="user-info">
              <h3>Informações do Usuário:</h3>
              <p><strong>Nome:</strong> ${data.userName}</p>
              <p><strong>Email:</strong> ${data.userEmail}</p>
              <p><strong>Tipo:</strong> ${data.userType}</p>
              ${data.orderId ? `<p><strong>Pedido relacionado:</strong> ${data.orderId}</p>` : ''}
            </div>
            
            <div class="description">
              <h3>Descrição do Problema:</h3>
              <p>${data.description}</p>
            </div>
            
            <p><strong>Próximos passos:</strong></p>
            <ul>
              <li>Acesse o painel administrativo para responder</li>
              <li>Entre em contato com o usuário se necessário</li>
              <li>Atualize o status do ticket conforme o progresso</li>
            </ul>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático do sistema de suporte.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Novo Ticket de Suporte - Modify
      
      Ticket #${data.ticketNumber}
      Assunto: ${data.subject}
      Categoria: ${data.category}
      Prioridade: ${data.priority}
      
      Informações do Usuário:
      Nome: ${data.userName}
      Email: ${data.userEmail}
      Tipo: ${data.userType}
      ${data.orderId ? `Pedido relacionado: ${data.orderId}` : ''}
      
      Descrição do Problema:
      ${data.description}
      
      Próximos passos:
      - Acesse o painel administrativo para responder
      - Entre em contato com o usuário se necessário
      - Atualize o status do ticket conforme o progresso
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

# 📧 Solução: Anexar NF-e ao Email

## 🎯 Objetivo
Fazer com que a NF-e (arquivo PDF) vá **anexada** no email, ao invés de apenas enviar um link para download.

---

## 📊 Status Atual

### ✅ O que já funciona:
- Upload da NF-e para o Storage do Supabase
- Salvar referência da NF-e no banco de dados
- Template de email (`order-invoice.ts`)
- Envio de email básico (texto + HTML)
- Método `sendOrderInvoiceEmail()` criado no `EmailService`

### ❌ O que NÃO funciona:
- **O PDF não vai anexado no email**
- O email apenas contém um link para download
- A Edge Function `send-email` não suporta anexos

---

## 🔧 Problema Técnico

A atual Edge Function `send-email` do Supabase **não aceita anexos**. Ela apenas envia:
```typescript
{
  to: string,
  subject: string,
  html: string,
  text: string
}
```

Para anexar arquivos, precisamos adicionar suporte a `attachments`.

---

## 💡 Solução Completa

### **ETAPA 1: Modificar a Interface do EmailService**

Adicionar suporte a anexos na interface `EmailData`:

```typescript
// src/utils/email/EmailService.ts

export interface EmailAttachment {
  filename: string;
  content: string; // Base64
  contentType: string;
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
  attachments?: EmailAttachment[]; // NOVO
}
```

---

### **ETAPA 2: Modificar o método sendOrderInvoiceEmail**

Fazer o download do PDF e converter para Base64:

```typescript
/**
 * Enviar email com NF-e anexada
 */
async sendOrderInvoiceEmail(invoiceData: {
  to: string;
  orderNumber: string;
  customerName?: string;
  invoiceUrl: string;
  invoiceFileName?: string;
  filePath?: string; // Caminho do arquivo no Storage
}): Promise<boolean> {
  try {
    console.log('📧 [EmailService] Preparando envio de NF-e:', {
      to: invoiceData.to,
      orderNumber: invoiceData.orderNumber,
      fileName: invoiceData.invoiceFileName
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
      
      const { supabase } = await import('../../lib/supabase');
      
      // Baixar o arquivo do Storage
      const { data: fileData, error: downloadError } = await supabase
        .storage
        .from('order-invoices')
        .download(invoiceData.filePath);

      if (downloadError) {
        console.error('❌ [EmailService] Erro ao baixar PDF:', downloadError);
        // Continuar enviando o email sem o anexo
      } else if (fileData) {
        // Converter Blob para Base64
        const base64 = await this.blobToBase64(fileData);
        
        emailData.attachments = [{
          filename: invoiceData.invoiceFileName || 'nota-fiscal.pdf',
          content: base64,
          contentType: 'application/pdf'
        }];
        
        console.log('✅ [EmailService] PDF anexado com sucesso');
      }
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
```

---

### **ETAPA 3: Atualizar o método sendEmail**

Passar os anexos para a Edge Function:

```typescript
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
```

---

### **ETAPA 4: Atualizar o OrderCard para passar o filePath**

```typescript
// src/components/orders/OrderCard.tsx

const handleUploadSuccess = async (
  orderId: string,
  invoice?: { file_url: string; file_name: string }
) => {
  const customerEmail = order.customer?.email;
  const customerName = order.customer
    ? [order.customer.first_name, order.customer.last_name].filter(Boolean).join(' ') || undefined
    : undefined;

  if (customerEmail && invoice?.file_url) {
    try {
      const emailService = EmailService.getInstance();
      
      // Buscar o file_path do banco de dados
      const { invoices } = useOrderInvoice(orderId);
      const latestInvoice = invoices && invoices.length > 0 ? invoices[0] : null;
      
      const emailSent = await emailService.sendOrderInvoiceEmail({
        to: customerEmail,
        orderNumber: order.order_number,
        customerName: customerName || undefined,
        invoiceUrl: invoice.file_url,
        invoiceFileName: invoice.file_name,
        filePath: latestInvoice?.file_path // ADICIONAR ISSO
      });
      
      if (!emailSent) {
        console.warn('NF-e enviada ao comprador por email falhou (NF-e foi anexada).');
      }
    } catch (error) {
      console.error('Erro ao enviar NF-e por email ao comprador:', error);
    }
  }

  // ... resto do código
};
```

**MELHOR SOLUÇÃO**: Passar o `file_path` diretamente do hook:

```typescript
// Modificar o tipo OrderInvoiceUploaded
export interface OrderInvoiceUploaded {
  file_url: string;
  file_name: string;
  file_path: string; // ADICIONAR
}

// No hook use-order-invoice.ts
onSuccess: (invoice) => {
  queryClient.invalidateQueries({ queryKey: ['order-invoices', orderId] });
  queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
  setUploadProgress(0);
  options?.onUploadSuccess?.(orderId, invoice ? { 
    file_url: invoice.file_url, 
    file_name: invoice.file_name,
    file_path: invoice.file_path // ADICIONAR
  } : undefined);
},
```

---

### **ETAPA 5: Modificar a Edge Function (Supabase)**

**Localização**: Supabase Dashboard → Edge Functions → `send-email`

Adicionar suporte a anexos usando Resend:

```typescript
// supabase/functions/send-email/index.ts

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { Resend } from 'npm:resend@2.0.0'

const resend = new Resend(Deno.env.get('RESEND_API_KEY'))

interface EmailRequest {
  to: string
  subject: string
  html: string
  text: string
  attachments?: Array<{
    filename: string
    content: string // Base64
    contentType: string
  }>
}

serve(async (req) => {
  try {
    const { to, subject, html, text, attachments } = await req.json() as EmailRequest

    console.log('📧 Enviando email para:', to)
    console.log('📎 Anexos:', attachments?.length || 0)

    // Preparar payload do Resend
    const emailPayload: any = {
      from: 'Modify <noreply@modifybr.com>',
      to: [to],
      subject,
      html,
      text,
    }

    // Adicionar anexos se existirem
    if (attachments && attachments.length > 0) {
      emailPayload.attachments = attachments.map(att => ({
        filename: att.filename,
        content: att.content, // Base64
      }))
    }

    const { data, error } = await resend.emails.send(emailPayload)

    if (error) {
      console.error('❌ Erro ao enviar email:', error)
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error.message,
          details: error
        }),
        { 
          headers: { 'Content-Type': 'application/json' },
          status: 400
        }
      )
    }

    console.log('✅ Email enviado:', data)

    return new Response(
      JSON.stringify({ 
        success: true, 
        data 
      }),
      { 
        headers: { 'Content-Type': 'application/json' },
        status: 200
      }
    )
  } catch (error) {
    console.error('❌ Erro inesperado:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      { 
        headers: { 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
```

---

## 📋 Checklist de Implementação

### Backend (Supabase)
- [ ] Modificar Edge Function `send-email` para aceitar `attachments`
- [ ] Testar envio de email com anexo usando Postman/curl

### Frontend (React)
- [ ] Adicionar interface `EmailAttachment` no `EmailService.ts`
- [ ] Adicionar campo `attachments?: EmailAttachment[]` em `EmailData`
- [ ] Criar método `blobToBase64()` no `EmailService`
- [ ] Modificar `sendOrderInvoiceEmail()` para baixar e anexar PDF
- [ ] Atualizar `sendEmail()` para passar anexos
- [ ] Modificar tipo `OrderInvoiceUploaded` para incluir `file_path`
- [ ] Atualizar hook `use-order-invoice.ts` para passar `file_path`
- [ ] Atualizar `OrderCard.tsx` para passar `filePath`

### Testes
- [ ] Testar upload de NF-e
- [ ] Verificar se email chega com PDF anexado
- [ ] Verificar se PDF abre corretamente
- [ ] Testar com diferentes tamanhos de arquivo
- [ ] Testar fallback (se download falhar, enviar só o link)

---

## 🎯 Ordem de Implementação Recomendada

1. **Modificar Edge Function** (Backend primeiro)
2. **Testar Edge Function** isoladamente com Postman
3. **Modificar EmailService** (adicionar interfaces)
4. **Implementar blobToBase64**
5. **Modificar sendOrderInvoiceEmail**
6. **Atualizar hook e componente**
7. **Testar end-to-end**

---

## 🚀 Código Pronto para Edge Function

Aqui está o código completo pronto para usar:

```typescript
// supabase/functions/send-email/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

interface Attachment {
  filename: string
  content: string // Base64
}

interface EmailRequest {
  to: string
  subject: string
  html: string
  text: string
  attachments?: Attachment[]
}

serve(async (req) => {
  // CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { 
      headers: { 
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      } 
    })
  }

  try {
    const { to, subject, html, text, attachments } = await req.json() as EmailRequest

    console.log('📧 Enviando email:', { to, subject, hasAttachments: !!attachments })

    // Preparar payload para Resend
    const payload: any = {
      from: 'Modify <noreply@modifybr.com>',
      to: [to],
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ''), // Fallback: remover HTML
    }

    // Adicionar anexos se existirem
    if (attachments && attachments.length > 0) {
      payload.attachments = attachments.map(att => ({
        filename: att.filename,
        content: att.content,
      }))
      console.log('📎 Anexando arquivos:', attachments.length)
    }

    // Enviar email via Resend API
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('❌ Erro Resend:', data)
      return new Response(
        JSON.stringify({ success: false, error: data.message, details: data }),
        { 
          status: response.status,
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        }
      )
    }

    console.log('✅ Email enviado:', data.id)

    return new Response(
      JSON.stringify({ success: true, data }),
      { 
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    )
  } catch (error) {
    console.error('❌ Erro:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || 'Erro desconhecido' 
      }),
      { 
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    )
  }
})
```

---

## ⚠️ Limitações e Considerações

### **Tamanho do Anexo**
- Resend suporta até **40MB** por email
- Storage do Supabase está configurado para **10MB**
- Isso é suficiente para NF-es (geralmente < 1MB)

### **Performance**
- Baixar o PDF adiciona ~1-3 segundos no envio
- Converter para Base64 aumenta o tamanho em ~33%
- Considere implementar retry em caso de falha

### **Fallback**
- Se o download falhar, o email ainda é enviado com o link
- Isso garante que o cliente sempre receba o email

### **Segurança**
- URLs do Storage são privadas (RLS ativo)
- PDF é baixado usando credenciais do servidor
- Cliente recebe o PDF anexado (não precisa autenticar)

---

## 📞 Próximos Passos

1. Você precisa criar/modificar a Edge Function no Supabase
2. Depois disso, posso implementar as mudanças no frontend
3. Testaremos o fluxo completo

**Pergunta**: Você tem acesso ao Supabase Dashboard para modificar a Edge Function? Se não, posso criar um script de deploy automático.

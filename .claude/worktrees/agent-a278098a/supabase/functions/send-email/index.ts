/**
 * Edge Function: send-email
 * Envia emails via Resend com suporte a anexos
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'Modify <noreply@modifybr.com>'

interface Attachment {
  filename: string
  content: string // Base64
  contentType?: string
}

interface EmailRequest {
  to: string
  subject: string
  html: string
  text: string
  attachments?: Attachment[]
}

interface ResendAttachment {
  filename: string
  content: string // Base64
}

serve(async (req) => {
  // CORS Headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  }

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('📧 [send-email] Iniciando processamento...')

    // Validar API Key
    if (!RESEND_API_KEY) {
      console.error('❌ [send-email] RESEND_API_KEY não configurada')
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Configuração de email não encontrada' 
        }),
        { status: 500, headers: corsHeaders }
      )
    }

    // Parse request body
    const { to, subject, html, text, attachments } = await req.json() as EmailRequest

    console.log('📧 [send-email] Dados recebidos:', {
      to,
      subject,
      htmlLength: html?.length || 0,
      textLength: text?.length || 0,
      attachmentsCount: attachments?.length || 0
    })

    // Validações básicas
    if (!to || !subject || !html) {
      console.error('❌ [send-email] Campos obrigatórios faltando')
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Campos obrigatórios: to, subject, html' 
        }),
        { status: 400, headers: corsHeaders }
      )
    }

    // Preparar payload para Resend
    const payload: any = {
      from: FROM_EMAIL,
      to: [to],
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ''), // Fallback: remover HTML tags
    }

    // Adicionar anexos se existirem
    if (attachments && attachments.length > 0) {
      payload.attachments = attachments.map((att: Attachment): ResendAttachment => ({
        filename: att.filename,
        content: att.content, // Resend aceita Base64 direto
      }))
      console.log('📎 [send-email] Anexando arquivos:', attachments.length)
      attachments.forEach((att, idx) => {
        console.log(`  - Anexo ${idx + 1}: ${att.filename} (${Math.round(att.content.length / 1024)}KB)`)
      })
    }

    console.log('📧 [send-email] Enviando via Resend API...')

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
      console.error('❌ [send-email] Erro na API Resend:', {
        status: response.status,
        statusText: response.statusText,
        data
      })
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: data.message || 'Erro ao enviar email',
          details: data 
        }),
        { status: response.status, headers: corsHeaders }
      )
    }

    console.log('✅ [send-email] Email enviado com sucesso:', {
      id: data.id,
      to
    })

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: {
          id: data.id,
          message: 'Email enviado com sucesso'
        }
      }),
      { status: 200, headers: corsHeaders }
    )

  } catch (error) {
    console.error('❌ [send-email] Erro inesperado:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Erro desconhecido',
        stack: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: corsHeaders }
    )
  }
})

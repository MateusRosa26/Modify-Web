import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useSearchParams, Link, useLocation } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { supabase } from '@lib/supabase'
import { useCart } from '@contexts/CartContext'
import './PixPaymentPage.css'

interface PixOrderData {
  order_number: string
  total_amount: number
  pix_qr_code: string | null
  pix_qr_code_base64: string | null
  pix_ticket_url: string | null
  pix_expires_at: string | null
  payment_status: string
  pix_regeneration_count: number
}

const MAX_REGENERATIONS = 5

function formatCountdown(expiresAt: string): { display: string; expired: boolean; secondsLeft: number } {
  const now = Date.now()
  const expiry = new Date(expiresAt).getTime()
  const diff = Math.max(0, Math.floor((expiry - now) / 1000))

  if (diff <= 0) {
    return { display: 'Expirado', expired: true, secondsLeft: 0 }
  }

  const minutes = Math.floor(diff / 60)
  const seconds = diff % 60
  const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return { display, expired: false, secondsLeft: diff }
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount)
}

export function PixPaymentPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const location = useLocation()
  const { clearCheckoutItems } = useCart()
  const fromCheckout = (location.state as { fromCheckout?: boolean } | null)?.fromCheckout === true
  const hasClearedCart = useRef(false)

  const [orderData, setOrderData] = useState<PixOrderData | null>(null)
  const [loadingState, setLoadingState] = useState<'loading' | 'error' | 'ok'>('loading')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [countdown, setCountdown] = useState<{ display: string; expired: boolean }>({ display: '--:--', expired: false })
  const [copied, setCopied] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [regenerateError, setRegenerateError] = useState<string>('')

  const fetchOrder = useCallback(async () => {
    if (!orderId || !token) {
      setErrorMessage('Link inválido. Verifique o endereço e tente novamente.')
      setLoadingState('error')
      return
    }

    try {
      const { data, error } = await supabase.functions.invoke('get-pix-status', {
        body: { order_id: orderId, token },
      })

      if (error || !data) {
        setErrorMessage('Não foi possível carregar os dados do pedido.')
        setLoadingState('error')
        return
      }

      if (data.error) {
        setErrorMessage(data.error)
        setLoadingState('error')
        return
      }

      setOrderData(data.order as PixOrderData)
      setLoadingState('ok')
    } catch {
      setErrorMessage('Erro ao carregar o pedido. Tente novamente mais tarde.')
      setLoadingState('error')
    }
  }, [orderId, token])

  useEffect(() => {
    fetchOrder()
  }, [fetchOrder])

  useEffect(() => {
    if (!fromCheckout) return
    if (hasClearedCart.current) return
    if (!orderData) return
    if (orderData.payment_status !== 'PENDING') return
    hasClearedCart.current = true
    clearCheckoutItems()
  }, [fromCheckout, orderData?.payment_status, clearCheckoutItems])

  // Poll for payment status updates (webhook may confirm payment while user is on page)
  useEffect(() => {
    if (!orderData || orderData.payment_status === 'PAID') return

    const interval = setInterval(() => {
      fetchOrder()
    }, 10000)

    return () => clearInterval(interval)
  }, [fetchOrder, orderData?.payment_status])

  // Countdown ticker
  useEffect(() => {
    if (!orderData?.pix_expires_at || orderData.payment_status === 'PAID') return

    const tick = () => {
      const result = formatCountdown(orderData.pix_expires_at!)
      setCountdown({ display: result.display, expired: result.expired })
    }

    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [orderData?.pix_expires_at, orderData?.payment_status])

  const handleCopy = async () => {
    if (!orderData?.pix_qr_code) return
    try {
      await navigator.clipboard.writeText(orderData.pix_qr_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch {
      // Fallback para browsers sem suporte
      const textarea = document.createElement('textarea')
      textarea.value = orderData.pix_qr_code
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    }
  }

  const handleRegenerate = async () => {
    if (!orderId || !token || regenerating) return
    setRegenerating(true)
    setRegenerateError('')

    try {
      const { data, error } = await supabase.functions.invoke('mp-regenerate-pix', {
        body: { order_id: orderId, pix_access_token: token },
      })

      if (error || data?.error) {
        setRegenerateError(data?.error || 'Erro ao regenerar o PIX. Tente novamente.')
      } else {
        await fetchOrder()
      }
    } catch {
      setRegenerateError('Erro inesperado. Tente novamente.')
    } finally {
      setRegenerating(false)
    }
  }

  // ---- Render states ----

  if (loadingState === 'loading') {
    return (
      <div className="pix-page">
        <div className="pix-page__card">
          <div className="pix-page__header">
            <h1>Pagamento via PIX</h1>
          </div>
          <div className="pix-page__body">
            <div className="pix-page__loading">
              <div className="pix-page__loading__spinner" />
              Carregando dados do pedido...
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (loadingState === 'error') {
    return (
      <div className="pix-page">
        <div className="pix-page__card">
          <div className="pix-page__header">
            <h1>Pagamento via PIX</h1>
          </div>
          <div className="pix-page__body">
            <div className="pix-page__error">
              <div className="pix-page__error__icon">⚠️</div>
              <h2>Link inválido</h2>
              <p>{errorMessage}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!orderData) return null

  // Paid
  if (orderData.payment_status === 'PAID') {
    return (
      <div className="pix-page">
        <div className="pix-page__card">
          <div className="pix-page__header">
            <h1>Pagamento via PIX</h1>
            <p>Pedido #{orderData.order_number}</p>
          </div>
          <div className="pix-page__body">
            <div className="pix-page__success">
              <div className="pix-page__success__icon">✅</div>
              <h2>Pagamento confirmado!</h2>
              <p>Seu pagamento de {formatCurrency(orderData.total_amount)} foi recebido com sucesso.</p>
              <Link to="/minha-conta/pedidos">Ver meus pedidos</Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const isExpired = orderData.pix_expires_at
    ? formatCountdown(orderData.pix_expires_at).expired
    : true

  const regenerationsLeft = MAX_REGENERATIONS - (orderData.pix_regeneration_count ?? 0)
  const limitReached = regenerationsLeft <= 0

  // Expired PIX
  if (isExpired) {
    return (
      <div className="pix-page">
        <div className="pix-page__card">
          <div className="pix-page__header">
            <h1>Pagamento via PIX</h1>
            <p>Pedido #{orderData.order_number}</p>
          </div>
          <div className="pix-page__body">
            <div className="pix-page__amount">
              <span>Valor</span>
              {formatCurrency(orderData.total_amount)}
            </div>

            <hr className="pix-page__divider" />

            <p className={`pix-page__countdown pix-page__countdown--expired`}>
              PIX expirado
            </p>

            {limitReached ? (
              <div className="pix-page__limit">
                <div className="pix-page__limit__icon">🚫</div>
                <h3>Limite de regenerações atingido</h3>
                <p>Você atingiu o limite máximo de {MAX_REGENERATIONS} regenerações para este pedido. Entre em contato com o suporte.</p>
              </div>
            ) : (
              <>
                <button
                  className="pix-page__regenerate-btn"
                  onClick={handleRegenerate}
                  disabled={regenerating}
                >
                  {regenerating ? 'Gerando novo PIX...' : 'Gerar novo PIX'}
                </button>
                <p className="pix-page__remaining">
                  {regenerationsLeft} regeneração{regenerationsLeft !== 1 ? 'ões' : ''} restante{regenerationsLeft !== 1 ? 's' : ''}
                </p>
                {regenerateError && (
                  <p style={{ color: '#dc2626', fontSize: '0.85rem', textAlign: 'center', margin: 0 }}>
                    {regenerateError}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Active PIX
  return (
    <>
    <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
    <div className="pix-page">
      <div className="pix-page__card">
        <div className="pix-page__header">
          <h1>Pagamento via PIX</h1>
          <p>Pedido #{orderData.order_number}</p>
        </div>
        <div className="pix-page__body">
          <div className="pix-page__amount">
            <span>Valor a pagar</span>
            {formatCurrency(orderData.total_amount)}
          </div>

          <hr className="pix-page__divider" />

          <p className={`pix-page__countdown${countdown.expired ? ' pix-page__countdown--expired' : ''}`}>
            {countdown.expired ? 'Expirado' : `Expira em: ${countdown.display}`}
          </p>

          {orderData.pix_qr_code_base64 && (
            <div className="pix-page__qr">
              <img
                src={`data:image/png;base64,${orderData.pix_qr_code_base64}`}
                alt="QR Code PIX"
              />
            </div>
          )}

          {orderData.pix_qr_code && (
            <>
              <div>
                <p className="pix-page__code-label">Código PIX copia e cola</p>
                <div className="pix-page__code">{orderData.pix_qr_code}</div>
              </div>

              <button
                className={`pix-page__copy-btn${copied ? ' pix-page__copy-btn--copied' : ''}`}
                onClick={handleCopy}
              >
                {copied ? 'Copiado!' : 'Copiar código PIX'}
              </button>
            </>
          )}

          <hr className="pix-page__divider" />

          <p className="pix-page__remaining">
            Aguardando confirmação do pagamento
          </p>
        </div>
      </div>
    </div>
    </>
  )
}

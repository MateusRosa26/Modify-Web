/**
 * Integração com API do Melhor Envio
 * Documentação: https://melhorenvio.com.br/documentacao/api
 */

export interface MelhorEnvioQuote {
  id: number;
  name: string;
  price: number;
  currency: string;
  delivery_time: number;
  delivery_range: {
    min: number;
    max: number;
  };
  company: {
    id: number;
    name: string;
  };
}

export interface MelhorEnvioQuoteRequest {
  from: {
    postal_code: string;
  };
  to: {
    postal_code: string;
  };
  products: Array<{
    id: string;
    width: number;
    height: number;
    length: number;
    weight: number;
    insurance_value?: number;
    quantity: number;
  }>;
  services?: string; // IDs dos serviços separados por vírgula (opcional)
}

export interface MelhorEnvioConfig {
  token: string;
  environment?: 'production' | 'sandbox';
}

const API_BASE_URL = {
  production: 'https://melhorenvio.com.br/api/v2',
  sandbox: 'https://sandbox.melhorenvio.com.br/api/v2',
};

/**
 * Calcula cotações de frete no Melhor Envio
 */
export async function calculateShippingQuotes(
  request: MelhorEnvioQuoteRequest,
  config: MelhorEnvioConfig
): Promise<MelhorEnvioQuote[]> {
  const baseUrl = API_BASE_URL[config.environment || 'production'];
  const url = `${baseUrl}/me/shipment/calculate`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${config.token}`,
        'User-Agent': 'Modify-Web/1.0',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message || 
        `Erro ao calcular frete: ${response.status} ${response.statusText}`
      );
    }

    const data = await response.json();
    
    // A API retorna um objeto com os serviços como chaves
    // Converter para array
    if (typeof data === 'object' && !Array.isArray(data)) {
      return Object.values(data) as MelhorEnvioQuote[];
    }

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Erro ao calcular frete com Melhor Envio:', error);
    throw error;
  }
}

/**
 * Valida se o token do Melhor Envio é válido
 */
export async function validateToken(
  token: string,
  environment: 'production' | 'sandbox' = 'production'
): Promise<boolean> {
  const baseUrl = API_BASE_URL[environment];
  const url = `${baseUrl}/me`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`,
        'User-Agent': 'Modify-Web/1.0',
      },
    });

    return response.ok;
  } catch (error) {
    console.error('Erro ao validar token do Melhor Envio:', error);
    return false;
  }
}

/**
 * Formata cotações do Melhor Envio para o formato usado no checkout
 */
export function formatQuotesForCheckout(
  quotes: MelhorEnvioQuote[]
): Array<{
  id: string;
  name: string;
  price: number;
  estimatedDays: number;
  company: string;
}> {
  return quotes.map(quote => ({
    id: quote.id.toString(),
    name: quote.name,
    price: quote.price,
    estimatedDays: quote.delivery_range.max,
    company: quote.company.name,
  }));
}


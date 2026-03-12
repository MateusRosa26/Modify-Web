// Dados de Perguntas Frequentes (FAQ) para Vendedores
export interface SellerFAQCategory {
  id: string;
  name: string;
  icon: string;
  questions: SellerFAQQuestion[];
}

export interface SellerFAQQuestion {
  id: string;
  question: string;
  answer: string;
}

// Dados completos do FAQ para Vendedores
export const SELLER_FAQ_DATA: SellerFAQCategory[] = [
  {
    id: 'store-config',
    name: 'Conta e Loja',
    icon: 'store',
    questions: [
      {
        id: 'cnpj-required',
        question: 'Preciso ter CNPJ para vender?',
        answer: 'Sim. Apenas pessoas jurídicas podem vender na Modify.',
      },
      {
        id: 'multiple-accounts',
        question: 'Posso ter mais de uma conta?',
        answer: 'Não. Uma conta por CNPJ.',
      },
      {
        id: 'link-mercadopago',
        question: 'Como vincular o Mercado Pago?',
        answer: 'Durante o cadastro, você será redirecionado para conectar via OAuth. É obrigatório para receber.',
      },
    ],
  },
  {
    id: 'product-management',
    name: 'Produtos',
    icon: 'package',
    questions: [
      {
        id: 'product-limit',
        question: 'Quantos produtos posso cadastrar?',
        answer: 'Ilimitado. Não há restrição de quantidade de produtos na Modify.',
      },
      {
        id: 'photos-per-product',
        question: 'Quantas fotos por produto?',
        answer: '2 fotos obrigatórias + 1 extra por cor adicional.',
      },
      {
        id: 'quality-system',
        question: 'Como funciona o Sistema de Qualidade?',
        answer: 'Preencha material, acabamento e confecção. O sistema calcula o selo automaticamente. Detalhes no Guia do Vendedor.',
      },
      {
        id: 'size-guide',
        question: 'Como funciona o guia de medidas?',
        answer: 'Use a tabela padrão ou personalize. Tabela fiel = menos devoluções. Detalhes no Guia do Vendedor.',
      },
    ],
  },
  {
    id: 'orders-sales',
    name: 'Pedidos e Envio',
    icon: 'truck',
    questions: [
      {
        id: 'posting-deadline',
        question: 'Qual o prazo de postagem?',
        answer: 'Recomendamos postar em até 2 dias úteis.',
      },
      {
        id: 'delay-consequences',
        question: 'O que acontece se eu atrasar?',
        answer: 'Após 7 dias, a etiqueta é cancelada e o cliente é reembolsado automaticamente. Atrasos recorrentes podem gerar sanções.',
      },
      {
        id: 'tracking-code',
        question: 'Preciso informar código de rastreamento?',
        answer: 'Não. O rastreamento é atualizado automaticamente quando você posta.',
      },
      {
        id: 'shipping-label',
        question: 'Como funciona a etiqueta?',
        answer: 'Gerada automaticamente após o pagamento. Basta imprimir e colar no pacote.',
      },
      {
        id: 'invoice',
        question: 'E a nota fiscal?',
        answer: 'Emita a NF-e e anexe no pedido pelo dashboard em até 2 dias úteis.',
      },
    ],
  },
  {
    id: 'returns-exchanges',
    name: 'Devoluções e Trocas',
    icon: 'rotate-ccw',
    questions: [
      {
        id: 'reverse-logistics',
        question: 'Como funciona a logística reversa?',
        answer: 'Quando o cliente solicita, geramos a etiqueta. Você tem 2 dias úteis para avaliar o produto após recebê-lo. Se não avaliar, aceite automático.',
      },
      {
        id: 'return-shipping',
        question: 'Quem paga o frete da devolução?',
        answer: 'Arrependimento/troca até 7 dias: Modify paga | Troca após 7 dias: cliente paga | Defeito: vendedor paga',
      },
      {
        id: 'refuse-return',
        question: 'Posso recusar uma devolução?',
        answer: 'Dentro de 7 dias, recusa só se o produto estiver impossível de revender. Defeitos são direito legal do consumidor.',
      },
      {
        id: 'refund-process',
        question: 'O que acontece com o reembolso?',
        answer: 'É debitado automaticamente da sua conta Mercado Pago. Sem saldo? Fica negativo até regularizar.',
      },
    ],
  },
  {
    id: 'payments-commissions',
    name: 'Pagamentos e Repasses',
    icon: 'credit-card',
    questions: [
      {
        id: 'plans',
        question: 'Como funciona a comissão da Modify?',
        answer: 'A Modify opera com um único modelo gratuito: sem mensalidade e 15% de comissão por venda. Todos os recursos da plataforma estão incluídos.',
      },
      {
        id: 'payment-timing',
        question: 'Quando recebo pelas vendas?',
        answer: 'Pix/débito: imediato (D+0) | Crédito: 30 dias (D+30) | Antecipação disponível no Mercado Pago.',
      },
      {
        id: 'what-is-discounted',
        question: 'O que é descontado?',
        answer: 'Comissão da Modify + taxa de transação do Mercado Pago.',
      },
    ],
  },
  {
    id: 'customer-service',
    name: 'Atendimento',
    icon: 'message-circle',
    questions: [
      {
        id: 'customer-communication',
        question: 'Como me comunico com clientes?',
        answer: 'Via sistema de tickets intermediado pela Modify. Responda em até 24 horas úteis.',
      },
      {
        id: 'customer-photos',
        question: 'Posso usar fotos de clientes?',
        answer: 'Sim, respeitando direitos de imagem.',
      },
    ],
  },
  {
    id: 'rules',
    name: 'Regras',
    icon: 'shield',
    questions: [
      {
        id: 'rules-violation',
        question: 'O que não posso fazer?',
        answer: 'Produtos falsificados, fotos enganosas, desvio de vendas para fora da plataforma e manipulação de avaliações.',
      },
      {
        id: 'violation-consequences',
        question: 'O que acontece se eu violar as regras?',
        answer: 'Advertência, suspensão ou banimento, dependendo da gravidade.',
      },
    ],
  },
  {
    id: 'technical-support',
    name: 'Suporte',
    icon: 'help-circle',
    questions: [
      {
        id: 'contact-modify',
        question: 'Como falo com a Modify?',
        answer: 'Ticket pelo painel, e-mail (contato@modifybr.com) ou WhatsApp (21) 93618-2394. Seg-sex, 10h-18h.',
      },
      {
        id: 'more-details',
        question: 'Onde vejo mais detalhes?',
        answer: 'Consulte o Guia do Vendedor no app ou site.',
      },
    ],
  },
];

// Função para buscar FAQ por categoria
export function getSellerFAQByCategory(categoryId: string): SellerFAQCategory | undefined {
  return SELLER_FAQ_DATA.find(category => category.id === categoryId);
}

// Função para buscar todas as categorias
export function getAllSellerFAQCategories(): SellerFAQCategory[] {
  return SELLER_FAQ_DATA;
}

// Função para buscar pergunta específica
export function getSellerFAQQuestion(categoryId: string, questionId: string): SellerFAQQuestion | undefined {
  const category = getSellerFAQByCategory(categoryId);
  return category?.questions.find(q => q.id === questionId);
}


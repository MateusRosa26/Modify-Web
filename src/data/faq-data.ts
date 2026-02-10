// Dados de Perguntas Frequentes (FAQ)
export interface FAQCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  questions: FAQQuestion[];
}

export interface FAQQuestion {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_DATA: FAQCategory[] = [
  {
    id: 'orders-delivery',
    name: 'Pedidos e Entrega',
    icon: 'bag',
    color: '#E6A57E',
    questions: [
      {
        id: 'track-order',
        question: 'Como rastrear meu pedido?',
        answer: 'Acesse "Meus Pedidos" e clique no pedido. O rastreamento aparece assim que a transportadora registra a coleta.',
      },
      {
        id: 'seller-ship-time',
        question: 'Quanto tempo o vendedor tem para enviar?',
        answer: 'Até 7 dias corridos após a confirmação do pagamento.',
      },
      {
        id: 'cancel-order',
        question: 'Posso cancelar meu pedido?',
        answer: 'Apenas se ainda não foi enviado. Abra um ticket no pedido solicitando o cancelamento.',
      },
      {
        id: 'multiple-sellers',
        question: 'Posso comprar de múltiplos vendedores no mesmo pedido?',
        answer: 'Não. Para comprar de vendedores diferentes, você precisa fazer pedidos separados.',
      },
      {
        id: 'order-delayed',
        question: 'Meu pedido atrasou ou não chegou, o que fazer?',
        answer: 'Abra um ticket no pedido. Vamos verificar com a transportadora.',
      },
      {
        id: 'damaged-product',
        question: 'Recebi o produto danificado ou diferente do anunciado.',
        answer: 'Abra um ticket no pedido com fotos do produto, embalagem e etiqueta. Recomendamos fazer isso em até 48h.',
      },
    ],
  },
  {
    id: 'payments',
    name: 'Pagamentos',
    icon: 'card',
    color: '#E6A57E',
    questions: [
      {
        id: 'payment-methods',
        question: 'Quais formas de pagamento?',
        answer: 'Pix, cartão de débito e cartão de crédito.',
      },
      {
        id: 'installments',
        question: 'Posso parcelar?',
        answer: 'Sim, com juros. As opções aparecem no checkout.',
      },
      {
        id: 'payment-refused',
        question: 'Meu pagamento foi recusado.',
        answer: 'Verifique os dados e limite do cartão. Se persistir, tente outra forma de pagamento ou fale com seu banco.',
      },
      {
        id: 'refund-time',
        question: 'Quando recebo o reembolso?',
        answer: 'Após a aprovação, o reembolso é processado imediatamente pelo Mercado Pago. O prazo para aparecer na sua conta depende do seu banco ou operadora.',
      },
    ],
  },
  {
    id: 'returns-exchanges',
    name: 'Devoluções e Trocas',
    icon: 'return',
    color: '#E6A57E',
    questions: [
      {
        id: 'can-return',
        question: 'Posso devolver um produto?',
        answer: 'Sim. Você tem 7 dias após receber para solicitar devolução ou troca, sem precisar justificar.',
      },
      {
        id: 'how-request-return',
        question: 'Como solicitar devolução ou troca?',
        answer: 'Acesse o pedido → "Devolver/Trocar". Geramos a etiqueta automaticamente. Poste em até 7 dias.',
      },
      {
        id: 'return-shipping',
        question: 'Quem paga o frete da devolução?',
        answer: 'Arrependimento/troca até 7 dias: Modify. Troca após 7 dias: você. Defeito: vendedor.',
      },
      {
        id: 'defective-product',
        question: 'Recebi um produto com defeito.',
        answer: 'Você tem até 90 dias para reportar. Abra um ticket no pedido com fotos do defeito.',
      },
      {
        id: 'original-packaging',
        question: 'Preciso devolver com a embalagem original?',
        answer: 'A ausência da embalagem não impede a devolução, desde que o produto esteja em condições de revenda.',
      },
    ],
  },
  {
    id: 'products',
    name: 'Produtos',
    icon: 'package',
    color: '#E6A57E',
    questions: [
      {
        id: 'right-size',
        question: 'Como escolher o tamanho certo?',
        answer: 'Consulte a tabela de medidas na página do produto. Dica: compare com uma peça sua que sirva bem.',
      },
      {
        id: 'quality-tags',
        question: 'O que significam as tags de qualidade?',
        answer: 'Indicam o nível do produto (Básico a Luxo) com base em material, acabamento e confecção. Detalhes no Guia do Consumidor.',
      },
      {
        id: 'tag-mismatch',
        question: 'A tag não correspondeu ao que recebi.',
        answer: 'Abra um ticket. A Modify audita e pode remover tags inconsistentes.',
      },
    ],
  },
  {
    id: 'about-modify',
    name: 'Sobre a Modify',
    icon: 'help-circle',
    color: '#E6A57E',
    questions: [
      {
        id: 'what-is-modify',
        question: 'O que é a Modify?',
        answer: 'Um marketplace de moda independente. Conectamos você a marcas brasileiras — não somos a loja, somos a plataforma que intermedia a compra.',
      },
      {
        id: 'sellers-trust',
        question: 'Os vendedores são confiáveis?',
        answer: 'Sim. A Modify faz curadoria e oferece suporte caso algo não saia como esperado.',
      },
      {
        id: 'contact-support',
        question: 'Como falo com o suporte?',
        answer: 'Abra um ticket pelo pedido ou envie e-mail para contato@modifybr.com (seg-sex, 10h-18h). Respondemos em até 2 dias úteis.',
      },
    ],
  },
];

// Função para buscar FAQ por categoria
export function getFAQByCategory(categoryId: string): FAQCategory | undefined {
  return FAQ_DATA.find(category => category.id === categoryId);
}

// Função para buscar todas as categorias
export function getAllFAQCategories(): FAQCategory[] {
  return FAQ_DATA;
}

// Função para buscar pergunta específica
export function getFAQQuestion(categoryId: string, questionId: string): FAQQuestion | undefined {
  const category = getFAQByCategory(categoryId);
  return category?.questions.find(q => q.id === questionId);
}


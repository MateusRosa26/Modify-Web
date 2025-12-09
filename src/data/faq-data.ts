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
    id: 'account-profile',
    name: 'Conta e Perfil',
    icon: 'person',
    color: '#E6A57E',
    questions: [
      {
        id: 'create-account',
        question: 'Como criar uma conta na Modify?',
        answer: 'Para criar uma conta, clique em "Cadastrar" na página inicial, preencha seus dados pessoais (nome, email, telefone, CPF e data de nascimento) e escolha uma senha segura. Você receberá um email de confirmação para ativar sua conta.',
      },
      {
        id: 'change-personal-data',
        question: 'Como alterar meus dados pessoais?',
        answer: 'Acesse "Meu Perfil" > "Dados Pessoais" e clique em "Editar". Você pode alterar seu nome, sobrenome, telefone e data de nascimento. Para alterar o email, entre em contato com o suporte.',
      },
      {
        id: 'forgot-password',
        question: 'Esqueci minha senha, como recuperar?',
        answer: 'Na tela de login, clique em "Esqueci minha senha". Você receberá um email com instruções para criar uma nova senha. Verifique também sua caixa de spam.',
      },
      {
        id: 'change-password',
        question: 'Como alterar minha senha?',
        answer: 'Acesse "Meu Perfil" > "Dados Pessoais" e procure pela opção "Alterar Senha". Você precisará informar sua senha atual e criar uma nova senha.',
      },
      {
        id: 'multiple-addresses',
        question: 'Posso ter mais de um endereço cadastrado?',
        answer: 'Sim! Você pode cadastrar múltiplos endereços. Acesse "Meus Endereços" e clique em "Adicionar Endereço". Você pode definir um endereço como padrão para facilitar suas compras.',
      },
      {
        id: 'delete-account',
        question: 'Como excluir minha conta?',
        answer: 'Para excluir sua conta, entre em contato com o suporte através de um ticket. Nossa equipe irá processar sua solicitação e você receberá uma confirmação por email.',
      },
    ],
  },
  {
    id: 'orders-delivery',
    name: 'Pedidos e Entrega',
    icon: 'bag',
    color: '#3B82F6',
    questions: [
      {
        id: 'track-order',
        question: 'Como rastrear meu pedido?',
        answer: 'Acesse "Meus Pedidos" e clique no pedido desejado. Você verá o status atual e, se o pedido já foi enviado, encontrará o código de rastreamento. Você também receberá atualizações por email.',
      },
      {
        id: 'delivery-time',
        question: 'Quanto tempo demora para entregar?',
        answer: 'O prazo de entrega varia conforme o tipo de produto. Produtos prontos são enviados em até 3 dias úteis. Produtos sob medida podem levar de 7 a 21 dias úteis. O prazo exato será informado no momento da compra.',
      },
      {
        id: 'change-delivery-address',
        question: 'Posso alterar o endereço de entrega?',
        answer: 'Se o pedido ainda não foi enviado, você pode alterar o endereço entrando em contato com o suporte. Após o envio, não é possível alterar o endereço de entrega.',
      },
      {
        id: 'order-status',
        question: 'O que significa cada status do pedido?',
        answer: 'Aguardando Pagamento: aguardando confirmação do pagamento. Pagamento Confirmado: pagamento aprovado, pedido em processamento. Em Produção: produto sendo confeccionado. Pronto para Envio: aguardando envio. Enviado: em trânsito. Entregue: recebido pelo cliente.',
      },
      {
        id: 'cancel-order',
        question: 'Posso cancelar meu pedido?',
        answer: 'Você pode cancelar pedidos que ainda não foram enviados. Acesse "Meus Pedidos", selecione o pedido e clique em "Cancelar". O reembolso será processado conforme a forma de pagamento utilizada.',
      },
      {
        id: 'not-received',
        question: 'Não recebi meu pedido, o que fazer?',
        answer: 'Verifique o código de rastreamento. Se o prazo de entrega já passou ou houver algum problema, entre em contato com o suporte informando o número do pedido. Nossa equipe irá investigar e resolver a situação.',
      },
    ],
  },
  {
    id: 'payments',
    name: 'Pagamentos',
    icon: 'card',
    color: '#10B981',
    questions: [
      {
        id: 'payment-methods',
        question: 'Quais formas de pagamento aceitas?',
        answer: 'Aceitamos cartão de crédito, cartão de débito, PIX e boleto bancário. Todos os pagamentos são processados de forma segura através do Mercado Pago.',
      },
      {
        id: 'how-pix-works',
        question: 'Como funciona o PIX?',
        answer: 'Ao escolher PIX, você receberá um QR Code ou código para pagamento. O pagamento é confirmado instantaneamente e seu pedido é processado imediatamente.',
      },
      {
        id: 'installments',
        question: 'Posso parcelar no cartão?',
        answer: 'Sim! Você pode parcelar em até 12x sem juros (conforme disponibilidade do seu cartão). O parcelamento está disponível para compras acima de R$ 100,00.',
      },
      {
        id: 'payment-refused',
        question: 'Meu pagamento foi recusado, o que fazer?',
        answer: 'Verifique se há limite disponível no cartão, se os dados estão corretos e se a data de validade está atualizada. Se o problema persistir, entre em contato com seu banco ou tente outra forma de pagamento.',
      },
      {
        id: 'is-safe',
        question: 'É seguro comprar na Modify?',
        answer: 'Sim! Utilizamos o Mercado Pago, uma das plataformas de pagamento mais seguras do Brasil. Todos os dados são criptografados e não armazenamos informações do seu cartão.',
      },
      {
        id: 'boleto',
        question: 'Posso pagar com boleto?',
        answer: 'Sim! O boleto bancário está disponível como forma de pagamento. Após a geração, você tem até 3 dias úteis para pagar. O pedido só será processado após a confirmação do pagamento.',
      },
    ],
  },
  {
    id: 'returns-exchanges',
    name: 'Devoluções e Trocas',
    icon: 'return',
    color: '#F59E0B',
    questions: [
      {
        id: 'can-return',
        question: 'Posso devolver um produto?',
        answer: 'Sim! Você tem até 7 dias após o recebimento para solicitar a devolução, desde que o produto esteja em perfeito estado, com etiquetas e embalagem original.',
      },
      {
        id: 'how-request-return',
        question: 'Como solicitar uma devolução?',
        answer: 'Acesse "Meus Pedidos", selecione o pedido e clique em "Solicitar Devolução". Preencha o motivo e aguarde a aprovação. Você receberá um código de postagem para enviar o produto de volta.',
      },
      {
        id: 'refund-time',
        question: 'Quanto tempo demora o reembolso?',
        answer: 'Após recebermos o produto e confirmarmos que está em perfeito estado, o reembolso é processado em até 5 dias úteis. O valor retorna na mesma forma de pagamento utilizada na compra.',
      },
      {
        id: 'exchange-product',
        question: 'Posso trocar por outro produto?',
        answer: 'Sim! Você pode solicitar a troca por outro produto do mesmo vendedor. A diferença de valor será ajustada conforme necessário. Acesse "Meus Pedidos" e selecione "Solicitar Troca".',
      },
      {
        id: 'return-shipping',
        question: 'Quem paga o frete da devolução?',
        answer: 'Se a devolução for por defeito ou erro nosso, nós pagamos o frete. Se for por arrependimento, o frete fica por conta do cliente. O valor do frete será informado no momento da solicitação.',
      },
      {
        id: 'customized-returns',
        question: 'Produtos personalizados podem ser devolvidos?',
        answer: 'Produtos personalizados ou sob medida não podem ser devolvidos, exceto em caso de defeito ou erro da nossa parte. Verifique as informações do produto antes de finalizar a compra.',
      },
    ],
  },
  {
    id: 'technical-problems',
    name: 'Problemas Técnicos',
    icon: 'bug',
    color: '#EF4444',
    questions: [
      {
        id: 'app-crashing',
        question: 'O app está travando, o que fazer?',
        answer: 'Tente fechar completamente o app e abrir novamente. Se o problema persistir, desinstale e reinstale o aplicativo. Certifique-se de estar usando a versão mais recente.',
      },
      {
        id: 'cant-login',
        question: 'Não consigo fazer login, o que pode ser?',
        answer: 'Verifique se está usando o email e senha corretos. Se esqueceu a senha, use a opção "Esqueci minha senha". Se o problema persistir, entre em contato com o suporte.',
      },
      {
        id: 'images-not-loading',
        question: 'As imagens não carregam, como resolver?',
        answer: 'Verifique sua conexão com a internet. Tente limpar o cache do navegador ou do app. Se estiver usando dados móveis, verifique se não excedeu o limite do seu plano.',
      },
      {
        id: 'no-notifications',
        question: 'Não recebo notificações, como ativar?',
        answer: 'Acesse as configurações do seu dispositivo e verifique se as notificações do app estão ativadas. No app, vá em "Configurações" e ative as notificações de pedidos e mensagens.',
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


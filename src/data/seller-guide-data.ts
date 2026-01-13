// Dados do Guia do Vendedor
export interface GuideTopic {
  id: string;
  title: string;
  icon: string;
  sections: GuideSection[];
  tip?: string;
}

export interface GuideSection {
  id: string;
  title: string;
  content: string;
  subsections?: GuideSubsection[];
}

export interface GuideSubsection {
  id: string;
  title: string;
  content: string;
}

// Dados completos do Guia do Vendedor
// O conteúdo será preenchido conforme as informações fornecidas
export const SELLER_GUIDE_DATA: GuideTopic[] = [
  {
    id: 'onboarding-conta',
    title: 'Onboarding e Conta',
    icon: 'user',
    sections: [
      {
        id: 'dados-necessarios',
        title: 'Dados necessários para cadastro',
        content: 'CNPJ|Razão social ou nome empresarial|Nome fantasia|IE/IM (quando aplicável)|Nome completo do responsável legal|RG/CPF do responsável legal|Endereço comercial|E-mail|Instagram'
      },
      {
        id: 'como-funciona',
        title: 'Como funciona o cadastro',
        content: '1. Crie sua conta\nPreencha seus dados na plataforma Modify.\n\n2. Confirme seu e-mail\nVocê receberá um e-mail de confirmação. Clique no link para ativar sua conta.\n\n3. Vincule sua conta do Mercado Pago\nApós confirmar o e-mail, você será redirecionado para conectar sua conta do Mercado Pago:|Já tem conta? Faça login e autorize a conexão.|Não tem conta? Crie uma nova conta e depois autorize a conexão.\n\n4. Pronto!\nCom a conta do Mercado Pago vinculada, você já pode usar o app e começar a vender.'
      },
      {
        id: 'informacoes-importantes',
        title: 'Informações importantes',
        content: 'Intermediadora de Pagamentos: Utilizamos o Mercado Pago como provedor de pagamentos (PSP). O vínculo é feito de forma segura através de redirecionamento oficial.|Verificação: Pode haver etapas extras de verificação documental solicitadas pelo Mercado Pago.|É permitido apenas uma conta por CNPJ'
      }
    ]
  },
  {
    id: 'configure-loja',
    title: 'Configure sua loja',
    icon: 'home',
    sections: [
      {
        id: 'avatar-capa',
        title: 'Avatar e Capa',
        content: 'Avatar da Loja: Imagem quadrada (mín. 400x400px) que representa sua marca. Aparece no perfil da sua loja e no explorar.|Foto de Capa: Banner retangular (min. 1200x400px) para o topo do seu perfil. Use para comunicar a identidade visual da marca.'
      },
      {
        id: 'nome-descricao',
        title: 'Nome e Descrição',
        content: 'Nome da Loja: Como sua marca será conhecida na plataforma.|Descrição da Loja: Conte a história da sua marca, destaque seus diferenciais e valores. Seja autêntico e direto.'
      },
      {
        id: 'estilos',
        title: 'Estilos',
        content: 'Escolha até 3 estilos que melhor representam sua marca. Clientes usam isso para filtrar produtos e o algoritmo recomenda seus produtos para o público certo.\n\nExemplos: Streetwear, Praia, Casual, etc'
      }
    ],
    tip: 'Escolha estilos que realmente definem sua marca. Melhor ser específico do que genérico.'
  },
  {
    id: 'cadastro-produto',
    title: 'Cadastro de Produto',
    icon: 'package',
    sections: [
      {
        id: 'informacoes-obrigatorias',
        title: 'Informações obrigatórias',
        content: 'Imagens reais do produto|Nome e descrição|Preço|Cor|Gênero|Categoria e subcategoria|Tamanhos disponíveis|Quantidade em estoque|Peso e dimensões da embalagem'
      },
      {
        id: 'informacoes-opcionais',
        title: 'Informações opcionais',
        content: 'Cuidados com o produto|Guia de medidas personalizado|Exclusividade do produto|Ficha técnica de qualidade'
      },
      {
        id: 'conteudo-proibido',
        title: 'Conteúdo proibido',
        content: 'Produtos usados ou avariados|Apelos político-partidários|Conteúdo sexual explícito|Símbolos de ódio|Alegações falsas sobre o produto|Revenda de produtos de outras lojas'
      }
    ]
  },
  {
    id: 'guia-medidas',
    title: 'Guia de Medidas',
    icon: 'square',
    sections: []
  },
  {
    id: 'sistema-qualidade',
    title: 'Sistema de Qualidade',
    icon: 'star',
    sections: []
  },
  {
    id: 'selos-exclusividade',
    title: 'Selos de Exclusividade',
    icon: 'shield',
    sections: []
  },
  {
    id: 'pedidos-postagem-entrega',
    title: 'Pedidos, Postagem e Entrega',
    icon: 'shopping-bag',
    sections: []
  },
  {
    id: 'trocas-devolucoes',
    title: 'Trocas e Devoluções',
    icon: 'rotate-ccw',
    sections: []
  },
  {
    id: 'planos-comissoes-repasses',
    title: 'Planos, Comissões e Repasses',
    icon: 'credit-card',
    sections: []
  },
  {
    id: 'atendimento-avaliacoes',
    title: 'Atendimento ao Cliente e Avaliações',
    icon: 'message-circle',
    sections: []
  },
  {
    id: 'nota-fiscal',
    title: 'Nota Fiscal',
    icon: 'file-text',
    sections: []
  },
  {
    id: 'regras-conduta-sancoes',
    title: 'Regras de Conduta e Sanções',
    icon: 'shield',
    sections: []
  },
  {
    id: 'suporte-modify',
    title: 'Suporte Modify',
    icon: 'help-circle',
    sections: []
  }
];

// Dados do Guia do Consumidor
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
  note?: string;
}

export interface GuideSubsection {
  id: string;
  title: string;
  content: string;
  icon?: string;
}

// Dados completos do Guia do Consumidor
// CONTEÚDO A SER PREENCHIDO POSTERIORMENTE
export const USER_GUIDE_DATA: GuideTopic[] = [
  {
    id: 'sobre-modify',
    title: 'Sobre a Modify',
    icon: 'help-circle',
    sections: [
      {
        id: 'quem-somos',
        title: 'Quem somos',
        content: 'A Modify é um marketplace de moda independente.\n\nConectamos você a marcas brasileiras, oferecendo peças exclusivas e uma experiência de compra transparente e confiável.'
      },
      {
        id: 'nosso-valor',
        title: 'Nosso valor para você',
        content: 'Descoberta com curada: encontre criações únicas de marcas independentes.|Transparência: Temos tags e filtros que explicam sobre o tipo da peça, o caimento e a qualidade, ajudando na comparação e na decisão consciente.|Informação clara: descrições objetivas para que você saiba exatamente o que está comprando.'
      },
      {
        id: 'nossos-principios',
        title: 'Nossos Princípios',
        content: 'Simplicidade e clareza em cada etapa da experiência.|Respeito ao consumidor: informação honesta e útil.|Valorização de marcas brasileiras, celebrando criatividade e autenticidade.'
      },
      {
        id: 'informacoes-empresa',
        title: 'Informações da empresa',
        content: 'MODIFY PLATAFORMA DE MODA E TECNOLOGIA LTDA\n\nCNPJ: 62.671.289/0001-28\n\nAv. Paulista, 1636 - Conj. 4, Pavimento 15\n\nBela Vista, São Paulo/SP - CEP 01310-200'
      }
    ]
  },
  {
    id: 'guia-medidas',
    title: 'Guia de medidas',
    icon: 'ruler',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'sistema-qualidade',
    title: 'Sistema de qualidade',
    icon: 'star',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'pagamentos-parcelas',
    title: 'Pagamentos e parcelas',
    icon: 'credit-card',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'frete-entrega',
    title: 'Frete e entrega',
    icon: 'package',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'troca-devolucao',
    title: 'Troca ou devolução',
    icon: 'rotate-ccw',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'problemas-comuns',
    title: 'Problemas comuns',
    icon: 'alert-octagon',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'dicas-comprar-melhor',
    title: 'Dicas para comprar melhor',
    icon: 'star',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'guia-cuidados',
    title: 'Guia rápido de cuidados',
    icon: 'shield',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'dicas-escolher-roupa',
    title: 'Dicas rápidas para escolher roupa',
    icon: 'shopping-bag',
    sections: [
      // Seções serão adicionadas aqui
    ]
  },
  {
    id: 'suporte',
    title: 'Suporte',
    icon: 'help-circle',
    sections: [
      // Seções serão adicionadas aqui
    ]
  }
];

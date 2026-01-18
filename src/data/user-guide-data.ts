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
      // Seções serão adicionadas aqui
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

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
        content: 'Descoberta com curadoria: encontre criações únicas de marcas independentes.|Transparência: Temos tags e filtros que explicam sobre o tipo da peça, o caimento e a qualidade, ajudando na comparação e na decisão consciente.|Informação clara: descrições objetivas para que você saiba exatamente o que está comprando.'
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
      {
        id: 'como-medir-corretamente',
        title: 'Como medir corretamente',
        content: 'Dicas importantes:\nMeça com fita paralela ao chão, sem apertar.|Faça duas medições e use a maior.\n\nMedidas principais:\nTórax/Busto: fita na parte mais larga, braços relaxados.|Cintura: parte mais fina do abdômen (próximo ao umbigo).|Quadril: parte mais larga do quadril/glúteos.|Ombro a ombro: medida da extremidade de um ombro ao outro, pelas costas.|Comprimento: do topo do ombro (onde começa a costura da manga) até o comprimento desejado.|Pescoço (gola): circunferência na base do pescoço; deixe 1 dedo de folga.|Coxa: circunferência na parte mais larga.|Comprimento do pé: Com um papel no chão, marque calcanhar → dedão e meça.|Circunferência do dedo: meça na articulação mais larga.'
      },
      {
        id: 'medida-corpo-roupa',
        title: 'Medida do corpo x roupa',
        content: 'As tabelas são baseadas no corpo como padrão. Em algumas peças, pode aparecer um complemento de medidas da peça (ex.: comprimento, ombro a ombro) — compare com uma peça sua que sirva bem.'
      },
      {
        id: 'caimento',
        title: 'Caimento',
        content: 'Nossas tabelas usam como padrão o caimento \'Regular\'.|Os vendedores podem personalizar a tabela para refletir a modelagem real de cada peça.|Verifique a tag \'Elástico\' — peças com essa característica oferecem maior conforto e mobilidade.|Pequenas variações são normais na costura: ±1-2 cm.'
      },
      {
        id: 'guia-visual',
        title: 'Guia visual',
        content: 'O guia visual mostra ilustrações das principais medidas do corpo:\n\n1. Ombro a ombro\n2. Tórax/Busto\n3. Cintura\n4. Quadril\n5. Comprimento\n\nUse as ilustrações como referência para entender onde e como medir cada parte do corpo.'
      }
    ],
    tip: 'Salve suas medidas no perfil para sugestões mais precisas.'
  },
  {
    id: 'sistema-qualidade',
    title: 'Sistema de qualidade',
    icon: 'star',
    sections: [
      {
        id: 'tags-qualidade',
        title: 'Tags de qualidade',
        content: '', // Section with subsections doesn't need content
        subsections: [
          {
            id: 'tipos-tags',
            title: 'Tipos de tags',
            content: 'Básico, Qualidade, Premium, Alta Qualidade e Luxo.'
          },
          {
            id: 'o-que-define-tag',
            title: 'O que define a tag?',
            content: 'O vendedor informa até 5 variáveis por peça:\n\nMaterial (ex: algodão pima, lyocell, lã merino e poliéster)|Acabamento (ex: mercerizado, sanforizado, escovado e anti-bolinhas)|Performance (ex: elástico, impermeável e corta-vento)|Confecção (ex: costura reforçada, forro e aviamentos)|Gramatura (GSM/oz) (Impacta qualidade somente em alguns itens)'
          },
          {
            id: 'classificacao-pontuacao',
            title: 'Classificação por pontuação',
            content: 'Com base nas informações que o vendedor indicar sobre seu produto, ele receberá uma pontuação e uma tag visual equivalente.'
          },
          {
            id: 'transparencia',
            title: 'Transparência',
            content: 'Os selos são informativos; a Modify audita periodicamente e pode remover a tag em caso de inconsistência.'
          }
        ]
      },
      {
        id: 'materiais',
        title: 'Materiais',
        content: '', // Section with subsections doesn't need content
        subsections: [
          {
            id: 'sintetico',
            title: 'Sintético',
            content: 'Poliéster: Resistente, não amassa e seca rápido. Menos respirável. Usado em peças do dia a dia.|Couro sintético: Visual de couro por menor preço. Fácil de limpar, esquenta mais e respira menos que o couro natural.|Acrílico: Fibra sintética inspirada na lã. Aquece bem, é leve e acessível. Pode formar bolinhas com o uso.|Polipropileno: Superleve e seca muito rápido. Usado em segunda pele e peças térmicas.|Poliamida: Leve, resistente e de secagem rápida. Comum em moda esportiva e lingerie.|Poliamida 6.6: Versão mais \'nobre\' do nylon: toque melhor e ótima durabilidade.'
          },
          {
            id: 'celulose-regenerada',
            title: 'Celulose Regenerada',
            content: 'Acetato: Toque macio e caimento bonito, com brilho discreto.|Viscose: Leve, fresca e com caimento fluido. Ideal para clima quente.|Lyocell: Toque macio e caimento elegante. Respira bem e é confortável.|Modal: Muito macio, leve e fresco. Conforto premium para o dia a dia.'
          },
          {
            id: 'natural-vegetal',
            title: 'Natural - vegetal',
            content: 'Algodão Comum: Confortável e respirável. Versátil para o uso diário. Pode amassar e encolher um pouco.|Algodão Penteado (processo do fio): Algodão mais macio e uniforme que o comum. Conforto melhor e menos bolinhas.|Cânhamo: Natural, resistente e respirável. Visual rústico; dura muito.|Algodão Egípcio: Algodão fino de fibras longas: maciez e brilho naturais.|Algodão Pima: Algodão de fibra longa: muito macio e mais durável que o comum.|Linho: Fresco, respirável e elegante. Amassa como parte do charme.'
          },
          {
            id: 'natural-animal',
            title: 'Natural - animal',
            content: 'Lã Comum: Esquenta bem e é clássica no frio. Pode pinicar em peles sensíveis.|Lã Merino: Lã mais macia que a comum. Não pinica, regula bem a temperatura e o suor.|Couro Legítimo: Durável, respira e cria pátina com o uso. Visual premium clássico.|Cashmere: Supermacio e muito quente com pouco peso. Sensação de luxo.|Vicuña: Fibra raríssima e finíssima. Maciez e leveza excepcionais.|Seda: Brilho natural, toque suave e caimento nobre. Conforto térmico.'
          }
        ]
      },
      {
        id: 'acabamentos',
        title: 'Acabamentos',
        content: 'Mercerizado: Tratamento no algodão que dá leve brilho e fixa melhor a cor.|Sanforizado: Reduz encolhimento após lavar.|Escovado/Peletizado: Confere toque aveludado e macio (como em moletons e flanelas), melhorando o conforto.|Anti-bolinhas: Minimiza formação de bolinhas.|Lavagem com Efeito: Processos elaborados (stone, acid, enzyme, etc) que realmente diferenciam.|Construção Especial: Tecidos com estrutura trabalhada que adicionam textura ou relevo simples ao tecido. (Ex: Matelassê, Tweed, Jacquard, Piqué).|Construção Premium: Tecidos de alta complexidade, transparência ou tridimensionalidade, que exigem técnica mais cara e elaborada. (Ex: Renda, Tule bordado, Brocado, Crochê, Tricot rendado).|Tingimento na peça: Peça tingida pronta; cor mais viva/estonal e toque macio.|Tratamento anti-amassado: Reduz a necessidade de passar e mantém aparência arrumada.'
      },
      {
        id: 'performance',
        title: 'Performance',
        content: 'Impermeável: Proteção forte contra chuva intensa e prolongada.|Corta-vento: Barreira contra vento; útil em jaquetas corta-vento.|Resistente à Água: Repele respingos e garoa leve; não segura chuva forte.|Proteção UV: Ajuda a bloquear raios solares (UVA/UVB).|Antiodor: Tratamento que reduz odores causados por bactérias.|Secagem Rápida: Tecido que seca mais rápido após uso/lavagem.|Respirável: Permite saída do vapor corporal, reduzindo abafamento.|Elástico: Maior conforto e mobilidade.'
      },
      {
        id: 'confeccao',
        title: 'Confecção',
        content: 'Costura Reforçada: Pespontos duplos e reforços nos pontos de tensão.|Acabamento Interno Limpo: Interior sem fiapos, costuras embutidas ou com viés.|Forro: Segunda camada interna que melhora conforto e caimento.|Entretela: Estrutura que mantém colarinho, lapela ou cós firmes.|Aviamentos Premium: Zíperes e botões de alta qualidade (YKK, madrepérola, corozo).',
        note: 'O sistema está em fase beta, e ele poderá mudar conforme feedback.'
      }
    ]
  },
  {
    id: 'pagamentos-parcelas',
    title: 'Pagamentos e parcelas',
    icon: 'credit-card',
    sections: [
      {
        id: 'informacoes-pagamento',
        title: 'Informações de pagamento',
        content: 'Aceitamos: Pix, débito e crédito.|Parcelamento: disponível com juros; as opções aparecem no checkout.'
      }
    ]
  },
  {
    id: 'frete-entrega',
    title: 'Frete e entrega',
    icon: 'package',
    sections: [
      {
        id: 'informacoes-frete',
        title: 'Informações de frete',
        content: 'Frete é cotado na hora; escolha a melhor opção.|Após aprovado, o vendedor posta em até 7 dias corridos. O rastreamento aparece no pedido assim que a transportadora registra a coleta.'
      }
    ]
  },
  {
    id: 'troca-devolucao',
    title: 'Troca ou devolução',
    icon: 'rotate-ccw',
    sections: [
      {
        id: 'como-fazer',
        title: 'Como fazer (leva poucos minutos):',
        content: 'Como fazer (leva poucos minutos):\n\n1. Abra o pedido e selecione: Devolver/Trocar.\n2. Geramos a etiqueta reversa.\n3. Poste preferencialmente em até 2 dias corridos após a emissão.\n4. Assim que o vendedor receber, fazemos o reembolso no mesmo meio de pagamento ou o vendedor envia a troca.\n5. Em caso de reembolso, ele é realizado após a conferência do produto.'
      }
    ],
    tip: 'Depois de 7 dias: se quiser devolver, o frete de envio é por sua conta.'
  },
  {
    id: 'problemas-comuns',
    title: 'Problemas comuns',
    icon: 'alert-octagon',
    sections: [
      {
        id: 'informacoes-problemas',
        title: 'Informações sobre problemas',
        content: 'Chegou danificado: abra o pedido e anexe fotos (produto, embalagem, etiqueta) preferencialmente em até 48h do recebimento.|Atrasou/extraviou: abra um ticket no pedido; acompanhamos com a transportadora.|Tamanho não serviu: use o fluxo de Devolução/Troca no pedido (até 7 dias).'
      }
    ]
  },
  {
    id: 'dicas-comprar-melhor',
    title: 'Dicas para comprar melhor',
    icon: 'star',
    sections: [
      {
        id: 'dicas-compras',
        title: 'Dicas de compras',
        content: 'Utilize nossos filtros para encontrar o que deseja.|Confira nosso sistema de tags informativas.|Veja avaliações e fotos de outros clientes.|Compare frete vs. prazo no checkout.|Salve suas medidas no perfil para decidir mais rápido.'
      }
    ]
  },
  {
    id: 'guia-cuidados',
    title: 'Guia rápido de cuidados',
    icon: 'heart',
    sections: [
      {
        id: 'antes-de-lavar',
        title: 'Antes de lavar',
        content: 'Separe por cores (brancas / escuras / coloridas).|Vire do avesso camisetas/jeans/estampas.'
      },
      {
        id: 'lavagem',
        title: 'Lavagem',
        content: 'Prefira água fria (menos encolhimento e desbotamento).|Use saco de lavagem para rendas, bordados, paetês e tricôs delicados.|Feche zíper/velcro para não danificar outras peças.|Amaciante: evite em têxteis técnicos e toalhas (piora desempenho/absorção).'
      },
      {
        id: 'secagem',
        title: 'Secagem',
        content: 'Sombra sempre; sol direto amarela brancos e desbota cores.|Evite secadora para algodão, viscose, lyocell, lã e seda (podem encolher/deformar).'
      },
      {
        id: 'passar-vapor',
        title: 'Passar/Vapor',
        content: 'Use steamer ou ferro em temperatura mínima; passe do avesso.'
      },
      {
        id: 'pilling',
        title: 'Pilling (bolinhas)',
        content: 'Lave separado de peças ásperas. Se aparecer, use pente anti-pilling.'
      },
      {
        id: 'manchas-odores',
        title: 'Manchas & odores',
        content: 'Mancha: aja rápido; enxágue com água fria e use detergente neutro.|Perfume/desodorante: aplique na pele e espere secar antes de vestir.'
      },
      {
        id: 'cuidados-por-material',
        title: 'Cuidados por material',
        content: 'Malhas: seque na horizontal; não pendure (deforma).|Lã / Cashmere: molde úmido, seque na horizontal; guardar dobrado.|Seda: ferro morno, do avesso, com pano de proteção; vapor leve.|Jeans: pode soltar tinta nas primeiras lavagens; evite contato com superfícies claras.|Couro legítimo: se molhar, seque à sombra, longe de calor; hidratar periodicamente.|Couro sintético (PU/PVC): limpe com pano úmido; evite solventes e calor alto (pode rachar).'
      }
    ],
    tip: 'Sempre siga as regras na etiqueta da roupa.'
  },
  {
    id: 'dicas-escolher-roupa',
    title: 'Dicas rápidas para escolher roupa',
    icon: 'shopping-bag',
    sections: [
      {
        id: 'dicas-escolha',
        title: 'Dicas de escolha',
        content: 'Calor: linho, viscose, lyocell, modal, algodão claro.|Frio: lã merino, cashmere, poliamida 6.6.|Não curte passar: poliéster, acetato, anti-amassado.|Viagem/mala compacta: poliéster/nylon (secam rápido e amassam pouco).|Treino/academia: poliamida 6.6 (técnico) + secagem rápida.|Praia/piscina: poliamida com elastano (melhor toque/cobertura).|Alfaiataria leve: linho (mais fresco) ou misturas com viscose.|Caimento elegante e frio ao toque: lyocell, modal, seda.|Evitar transparência: GSM/gramatura maior ou peça forrada.|Roupas claras/brancas: tecidos mais encorpados ou forrados.|Alta resistência: cânhamo, algodão pima/egípcio, jeans pesado (>11 oz).|Tem pets: fuja de malhas muito felpudas; sarjas/denims lisos resistem melhor.|Roupa que move com você: elastano (3-8% em malhas; 1-3% em jeans).|Marcas imperceptíveis (sob a roupa): malhas encorpadas (GSM alto), crepe, sarja com elastano.|Anti-Atrito: poliamida 6.6 "second skin" ou similar.'
      }
    ]
  },
  {
    id: 'suporte',
    title: 'Suporte',
    icon: 'help-circle',
    sections: [
      {
        id: 'informacoes-suporte',
        title: 'Informações de suporte',
        content: 'Se precisar de ajuda, fale com a gente:\nPelo próprio pedido (Ajuda → Abrir ticket).|WhatsApp: [(21) 93618-2394](https://wa.me/5521936182394) (seg-sex, 10h-18h).|Ou por e-mail: contato@modifybr.com (seg-sex, 10h-18h).|SLA: Tickets e e-mails normalmente são respondidos em até 2 dias úteis.'
      }
    ]
  }
];

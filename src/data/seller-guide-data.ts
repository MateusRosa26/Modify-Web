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
  note?: string;
}

export interface GuideSubsection {
  id: string;
  title: string;
  content: string;
  icon?: string;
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
    sections: [
      {
        id: 'como-funciona',
        title: 'Como funciona',
        content: 'O guia ajuda o cliente a escolher o tamanho certo e reduz devoluções. Use sempre medidas do corpo do cliente, não da peça.'
      },
      {
        id: 'padrao-modify',
        title: 'Padrão Modify',
        content: 'Tabelas prontas baseadas em pesquisa de mercado:\nBaseadas nas medidas do corpo do cliente|Faixas mínima-máxima por tamanho|Caimento padrão: Regular\nA tabela padrão é uma aproximação. Personalize sempre que possível para garantir precisão.'
      },
      {
        id: 'complemento-peca',
        title: 'Complemento da peça',
        content: 'Adicione medidas específicas da peça para o cliente comparar com roupas que já tem:\nComprimento|Ombro a ombro|Outras dimensões relevantes'
      },
      {
        id: 'personalizacao',
        title: 'Personalização',
        content: 'Por que personalizar:\nMesmo peças regulares variam entre marcas|Tabela fiel = menos devoluções|Fica salva como modelo para reutilizar\n\nComo ajustar:\nRegular: ajuste conforme ficha técnica da sua peça|Slim/justa: reduza as faixas|Oversized/ampla: aumente as faixas\n\n[TIP] Sem ficha técnica agora? Use o padrão temporariamente e personalize depois.'
      },
      {
        id: 'precisao-tolerancia',
        title: 'Precisão e tolerância',
        content: 'Tolerância de confecção: ±1-2 cm|Evite faixas sobrepostas entre tamanhos|Use sempre a ficha técnica do fornecedor\n\nTórax/Cintura/Quadril = medidas do corpo\n\nComprimento/Ombro = medidas da peça'
      }
    ]
  },
  {
    id: 'sistema-qualidade',
    title: 'Sistema de Qualidade',
    icon: 'star',
    sections: [
      {
        id: 'o-que-e',
        title: 'O que é',
        content: 'Um sistema que classifica automaticamente seus produtos em 5 níveis de qualidade, com base nas características técnicas que você informar:\nBásico|Qualidade|Premium|Alta Qualidade|Luxo\n\nObjetivo: Dar ao cliente um sinal rápido e comparável de qualidade dentro de cada categoria, com total transparência sobre as características do produto.'
      },
      {
        id: 'como-funciona',
        title: 'Como funciona',
        content: 'Para o vendedor:\nPreencha as características técnicas da peça com base na ficha técnica do fornecedor|O sistema calcula automaticamente o selo de qualidade|O preenchimento é opcional, mas recomendado\n\nPara o cliente:\nVê o selo de qualidade no card do produto|Acessa informações detalhadas na descrição|Produtos com selo têm maior relevância na busca orgânica da plataforma\n\nTransparência e auditoria:\nA Modify audita periodicamente as informações|Selos inconsistentes podem ser removidos ou alterados|Use sempre dados reais da peça'
      },
      {
        id: 'o-que-define-selo',
        title: 'O que define o selo',
        content: 'O sistema avalia 5 aspectos do produto. Cada um contribui para a pontuação final:\n1. Material (principal peso na pontuação)\n2. Acabamento\n3. Performance\n4. Confecção\n5. Gramatura (GSM/OZ) (impacta apenas em alguns tipos de produto)'
      },
      {
        id: 'como-pontuacao-funciona',
        title: 'Como a pontuação funciona',
        content: 'Cada variável pontua de acordo com sua categoria.|Material tem peso maior na pontuação final.|Nenhuma peça perde pontos por deixar campos em branco.|A partir do preenchimento do material, a peça já recebe um selo equivalente.|Ao adicionar outras variáveis, a pontuação é recalculada e o selo pode melhorar.\n\nExemplo prático:\nPeça com apenas "Algodão Penteado" → recebe selo "Qualidade"|Mesma peça + "Mercerizado" + "Sanforizado" + "Costura Reforçada" e "Forro" → sobe para Premium'
      },
      {
        id: 'como-preencher-corretamente',
        title: 'Como preencher corretamente',
        content: 'Use dados reais da ficha técnica do fornecedor|Marque apenas o que a peça realmente tem|Se não se aplica, deixe em branco (não invente equivalentes)|Múltiplos materiais: marque o predominante (>50%) para o selo; descreva misturas na descrição|Em caso de dúvida: não marque ou consulte o fornecedor\n\nNão marque características que a peça não possui|Não invente equivalentes para campos que não se aplicam'
      },
      {
        id: 'materiais',
        title: 'Materiais',
        content: '',
        subsections: [
          {
            id: 'sinteticos',
            title: 'Sintéticos',
            content: 'Poliéster: Resistente, não amassa e seca rápido. Menos respirável. Excelente para uso do dia a dia.|Couro sintético: Visual de couro com preço menor. Fácil de limpar, esquenta mais e respira menos que couro legítimo.|Acrílico: Fibra sintética inspirada na lã. Quente, leve e acessível. Pode formar bolinhas com o uso.|Polipropileno: Super leve e seca muito rápido. Usado em segunda pele e roupas térmicas.|Poliamida: Leve, resistente e seca rápido. Comum em esportivo e lingerie.|Poliamida 6.6: Versão nobre do nylon. Toque melhor e excelente durabilidade.'
          },
          {
            id: 'celulose-regenerada',
            title: 'Celulose Regenerada',
            content: 'Acetato: Toque macio e caimento bonito, com brilho discreto. Bom para peças mais arrumadas.|Viscose: Leve, fresca e com caimento fluido. Ideal para clima quente.|Lyocell: Toque macio e caimento elegante. Respira bem e é confortável.|Modal: Muito macio, leve e fresco. Conforto premium para o dia a dia.'
          },
          {
            id: 'natural-vegetal',
            title: 'Natural - Vegetal',
            content: 'Algodão Comum: Confortável e respirável. Versátil para o dia a dia. Pode amassar e encolher levemente.|Algodão Penteado: Mais macio e uniforme que o comum. Melhor conforto e menos bolinhas.|Cânhamo: Natural, resistente e respirável. Visual rústico e alta durabilidade.|Algodão Egípcio: Algodão fino e de fibra longa. Maciez natural e brilho.|Algodão Pima: Algodão de fibra longa. Muito macio e mais durável que o comum.|Linho: Fresco, respirável e elegante. Amassar faz parte do charme.'
          },
          {
            id: 'natural-animal',
            title: 'Natural - Animal',
            content: 'Lã Comum: Esquenta bem e é clássica no frio. Pode pinicar em peles sensíveis.|Lã Merino: Lã mais macia que a comum. Não pinica, regula bem a temperatura e o suor.|Couro Legítimo: Durável, respira e cria pátina com o uso. Visual premium clássico.|Cashmere: Supermacio e muito quente com pouco peso. Sensação de luxo.|Vicuña: Fibra raríssima e finíssima. Maciez e leveza excepcionais.|Seda: Brilho natural, toque suave e caimento nobre. Conforto térmico.'
          }
        ]
      },
      {
        id: 'acabamentos',
        title: 'Acabamentos',
        content: 'Mercerizado: Tratamento para algodão que dá leve brilho e melhor fixação de cor.|Sanforizado: Processo que reduz encolhimento após lavagem.|Escovado/Peletizado: Tratamentos que dão toque aveludado e macio (como em moletons e flanela), aumentando conforto.|Anti-bolinhas: Acabamento que minimiza formação de bolinhas no tecido.|Lavagem com Efeito: Processos de lavagem elaborados (stone wash, acid wash, enzyme wash, etc.) que criam efeitos diferenciadores.|Construção Especial: Tecidos com estrutura trabalhada que adicionam textura ou relevo simples ao tecido. Exemplos: Matelassê, Tweed, Jacquard, Piqué.|Construção Premium: Tecidos altamente complexos, muitas vezes com transparência ou tridimensionalidade, que exigem técnicas mais caras e elaboradas. Exemplos: Lace, Tule Bordado, Brocado, Crochê, Renda Tricotada.|Tingimento na peça: Tingimento da peça pronta, resultando em cor mais vibrante/tonal e toque mais macio.|Tratamento anti-amassado: Tratamento que reduz necessidade de passar e ajuda a manter aparência arrumada.'
      },
      {
        id: 'performance',
        title: 'Performance',
        content: 'Impermeável: Proteção forte contra chuva intensa e prolongada.|Corta-vento: Barreira contra vento; útil em jaquetas corta-vento.|Resistente à Água: Repele respingos e garoa leve; não segura chuva forte.|Proteção UV: Ajuda a bloquear raios solares (UVA/UVB).|Antiodor: Tratamento que reduz odores causados por bactérias.|Secagem Rápida: Tecido que seca mais rápido após uso/lavagem.|Respirável: Permite saída do vapor corporal, reduzindo abafamento.|Elástico: Maior conforto e mobilidade.'
      },
      {
        id: 'confeccao',
        title: 'Confecção',
        content: 'Costura Reforçada: Pespontos duplos e reforços nos pontos de tensão.|Acabamento Interno Limpo: Interior sem fiapos, costuras embutidas ou com viés.|Forro: Segunda camada interna que melhora conforto e caimento.|Entretela: Estrutura que mantém colarinho, lapela ou cós firmes.|Aviamentos Premium: Zíperes e botões de alta qualidade (YKK, madrepérola, corozo).'
      },
      {
        id: 'gramatura',
        title: 'Gramatura (GSM/OZ)',
        content: 'Impacta a qualidade somente em alguns tipos de produto. Será solicitada apenas quando relevante.'
      },
      {
        id: 'beneficios-preencher-corretamente',
        title: 'Benefícios de preencher corretamente',
        content: 'Maior conversão: Clientes confiam mais em produtos com informações detalhadas|Menos devoluções: Expectativas alinhadas com a realidade do produto|Melhor posicionamento: Produtos com selo têm prioridade na busca orgânica|Diferenciação: Destaque-se da concorrência com transparência',
        note: 'O sistema está em fase beta, e ele poderá mudar conforme feedback.'
      }
    ]
  },
  {
    id: 'selos-exclusividade',
    title: 'Selos de Exclusividade',
    icon: 'shield',
    sections: [
      {
        id: 'tipos-selo',
        title: 'Tipos de selo',
        content: 'Os selos destacam características especiais e genuínas dos seus produtos, ajudando clientes a identificar peças únicas ou com diferenciais reais.',
        subsections: [
          {
            id: 'peca-unica',
            title: 'Peça Única',
            content: 'Exatamente 1 unidade disponível.|Aparece em destaque no card e na página do produto.',
            icon: 'peca-unica'
          },
          {
            id: 'upcycling',
            title: 'Upcycling',
            content: 'Produtos ressignificados a partir de peças ou materiais pré-existentes.|Use para: roupas reformadas, customizadas ou criadas a partir de reaproveitamento.|Comunica sustentabilidade e unicidade ao cliente.|Pode ter múltiplas unidades, cada uma com variações únicas.',
            icon: 'upcycling'
          },
          {
            id: 'novidade',
            title: 'Novidade',
            content: 'Aplicado automaticamente a produtos cadastrados há menos de 30 dias.|Dá visibilidade extra às suas novidades.',
            icon: 'novidade'
          }
        ]
      },
      {
        id: 'como-usar',
        title: 'Como usar',
        content: 'Marque Peça Única apenas quando houver exatamente 1 unidade|Marque Upcycling para peças genuinamente ressignificadas|Novidade é automático – você não precisa fazer nada'
      }
    ]
  },
  {
    id: 'pedidos-postagem-entrega',
    title: 'Pedidos, Postagem e Entrega',
    icon: 'shopping-bag',
    sections: [
      {
        id: 'como-funciona-frete',
        title: 'Como funciona o frete',
        content: 'Cálculo automático: O frete é cotado em tempo real para o cliente no checkout|Etiqueta gerada automaticamente: Após o pagamento, a etiqueta é criada via integração com Melhor Envio|Você recebe a etiqueta pronta: Basta imprimir e colar no pacote'
      },
      {
        id: 'prazo-postagem',
        title: 'Prazo de postagem',
        content: 'Você tem até 2 dias úteis para postar o pedido após a confirmação do pagamento.\n\nContagem:\nPedido confirmado na segunda-feira → postar até quarta-feira|Pedido confirmado na sexta-feira → postar até terça-feira (pula fim de semana)'
      },
      {
        id: 'rastreamento',
        title: 'Rastreamento',
        content: 'Atualizado automaticamente no sistema|Cliente acompanha diretamente pelo app|Você não precisa lançar código manualmente'
      },
      {
        id: 'atrasos-penalidades',
        title: 'Atrasos e penalidades',
        content: 'Atrasos:\nEm caso de atraso no prazo de 2 dias úteis, entre em contato conosco para explicarmos o motivo ao cliente.|O prazo máximo tolerado para postagem é de 7 dias corridos.\n\nPenalidade:\nApós o prazo de 7 dias corridos a etiqueta será cancelada automaticamente.|O cliente será reembolsado.|Atrasos recorrentes podem resultar em sanções ou desativação da conta.'
      },
      {
        id: 'boas-praticas',
        title: 'Boas práticas',
        content: 'Embale com cuidado para evitar danos no transporte|Poste o quanto antes - clientes satisfeitos compram novamente|Se houver algum imprevisto, comunique imediatamente|Guarde o comprovante de postagem'
      }
    ]
  },
  {
    id: 'trocas-devolucoes',
    title: 'Trocas e Devoluções',
    icon: 'rotate-ccw',
    sections: [
      {
        id: 'tipos-solicitacao',
        title: 'Tipos de solicitação',
        content: 'Arrependimento (até 7 dias):\nDireito garantido por lei (CDC) - cliente pode devolver sem justificativa|Produto deve estar em condições de revenda\n\nDefeito (até 90 dias):\nProduto com problema de fabricação ou qualidade|Vendedor deve consertar, trocar ou reembolsar\n\nTroca por tamanho/cor:\nDentro dos 7 dias: mesmas regras do arrependimento|Após 7 dias: cliente arca com custo da logística reversa'
      },
      {
        id: 'como-funciona-fluxo',
        title: 'Como funciona o fluxo',
        content: '1. Cliente solicita no app\n\n2. Etiqueta de logística reversa\nEtiqueta gerada automaticamente via Melhor Envio\n\nQuem paga:\n→ Arrependimento até 7 dias = Modify\n→ Troca até 7 dias = Modify\n→ Troca após 7 dias = Cliente\n→ Defeito = Vendedor\n\n3. Você recebe o produto\nAvalie em até 2 dias úteis|Não avaliou? Aceite automático após 2 dias\n\n4. Decisões possíveis\n\n\n\nDevolução aceita:\nCliente reembolsado automaticamente pelo Mercado Pago|Produto volta ao estoque\n\nTroca aceita:\nGere etiqueta e envie novo tamanho/cor em até 2 dias úteis\n\nDevolução recusada (produto veio usado/danificado):\nVocê gera a etiqueta e reenvia ao cliente|Dentro dos 7 dias, recuse apenas se impossível revender.'
      },
      {
        id: 'defeitos',
        title: 'Defeitos',
        content: '1. Cliente relata com fotos\n\n2. Você responde em até 2 dias úteis\nAceitar: Você gera a etiqueta de devolução|Contestar: cliente pode enviar por conta própria para análise\n\n3. Ao receber\nReembolse, conserte ou substitua|Se não houver defeito real, gere a etiqueta e reenvie ao cliente',
        note: 'Defeitos são direito legal do consumidor. Conteste apenas se tiver certeza de que não há defeito.'
      },
      {
        id: 'quem-paga-que',
        title: 'Quem paga o quê?',
        content: 'Logística reversa (cliente → vendedor):\nArrependimento até 7 dias: Modify|Troca até 7 dias: Modify|Troca após 7 dias: Cliente|Defeito: Vendedor\n\nEnvio de produto novo (Vendedor → cliente):\nTroca (qualquer prazo): Vendedor|Defeito (substituto ou conserto): Vendedor|Recusa de devolução (reenvio): Vendedor'
      },
      {
        id: 'pagamento-saldo-negativo',
        title: 'Pagamento e saldo negativo',
        content: 'Reembolsos debitam automaticamente da sua conta Mercado Pago|Sem saldo? Fica negativo no MP (eles adiantam ao cliente)|Regularize por novas vendas ou depósito direto|Modify não se envolve nesse processo'
      },
      {
        id: 'prazos-importantes',
        title: 'Prazos importantes',
        content: 'Cliente solicita: até 7 dias (arrependimento) ou 90 dias (defeito)|Etiqueta reversa: válida por 7 dias corridos|Você avalia produto: 2 dias úteis (ou aceite automático)|Você responde defeito: 2 dias úteis'
      },
      {
        id: 'boas-praticas-reduzir-devolucoes',
        title: 'Boas práticas para reduzir devoluções',
        content: 'Fotos reais e detalhadas - cliente vê exatamente o que vai receber|Tabela de medidas precisa - reduz erro de tamanho|Descrição honesta sobre tecido, caimento e modelagem|Responda dúvidas rapidamente - esclarece antes da compra|Embale com cuidado - evita danos no transporte\n\nProdutos bem descritos = menos devoluções = mais lucro'
      }
    ]
  },
  {
    id: 'planos-comissoes-repasses',
    title: 'Planos, Comissões e Repasses',
    icon: 'credit-card',
    sections: [
      {
        id: 'planos-disponiveis',
        title: 'Planos disponíveis',
        content: 'Escolha o plano que melhor se adapta ao seu negócio:\n\nFREE - R$ 0/mês:\nComissão: 15% por venda|Até 20 produtos ativos|Dashboard básico\n\nPLUS - R$ 49,90/mês:\nComissão: 12% por venda|Até 50 produtos ativos|Dashboard básico\n\nPRO - R$ 149,90/mês:\nComissão: 10% por venda|Produtos ativos ilimitados|Dashboard com insights avançados\n\nQuer saber todas as funcionalidades? Consulte a página de planos completa.',
        note: '[TIP] Você pode fazer upgrade a qualquer momento. Ao mudar de plano, os dias pagos do plano anterior são somados ao novo.'
      },
      {
        id: 'como-funcionam-repasses',
        title: 'Como funcionam os repasses',
        content: 'Os valores das suas vendas são repassados após a confirmação da compra:\n\nPix e Débito:\nRepasse imediato (D+0)\n\nCrédito:\nRepasse em 30 dias (D+30)|Quer receber antes? O Mercado Pago oferece antecipação opcional para D+14 ou D+0 mediante taxas adicionais. Configure diretamente no painel do Mercado Pago.\n\nO que é descontado:\nComissão Modify (conforme seu plano)|Taxa do Mercado Pago (PSP) - varia conforme sua conta'
      },
      {
        id: 'pagamento-mensalidade',
        title: 'Pagamento da mensalidade',
        content: 'Planos PLUS e PRO são cobrados mensalmente via cartão de crédito.'
      }
    ]
  },
  {
    id: 'atendimento-avaliacoes',
    title: 'Atendimento ao Cliente e Avaliações',
    icon: 'message-circle',
    sections: [
      {
        id: 'como-funciona-comunicacao',
        title: 'Como funciona a comunicação',
        content: 'A Modify intermedia toda a comunicação entre você e seus clientes através de um sistema de tickets.\n\nFluxo:\nCliente abre ticket no app|Modify analisa e entra em contato com você quando necessário|Você responde à Modify|Modify repassa a resposta ao cliente\n\nImportante:\nMantenha seus dados de contato atualizados|Responda solicitações em até 24 horas úteis|Respostas rápidas melhoram sua reputação na plataforma'
      },
      {
        id: 'sistema-avaliacoes',
        title: 'Sistema de avaliações',
        content: 'Após receber o pedido, o cliente pode avaliar:\n\nCritérios de avaliação:\nCaimento: O produto serviu conforme esperado?|Qualidade: Acabamento, material e confecção atendem o prometido?|Satisfação geral: Experiência completa com o produto\n\nClientes podem anexar fotos nas avaliações.'
      },
      {
        id: 'uso-avaliacoes-fotos',
        title: 'Uso de avaliações e fotos',
        content: 'A Modify pode usar avaliações e fotos em materiais de marketing da plataforma (licença não exclusiva)|Você também pode usar fotos de clientes para divulgar seus produtos (respeitando direitos de imagem)'
      },
      {
        id: 'boas-praticas-atendimento',
        title: 'Boas práticas',
        content: 'Mantenha seus dados de contato atualizados|Responda solicitações dentro do prazo|Use avaliações como feedback para melhorar seus produtos|Seja proativo: descrições claras = menos dúvidas e problemas\n\nVendedores bem avaliados vendem mais e ganham destaque na plataforma.'
      }
    ]
  },
  {
    id: 'nota-fiscal',
    title: 'Nota Fiscal',
    icon: 'file-text',
    sections: [
      {
        id: 'emissao-obrigatoria',
        title: 'Emissão obrigatória',
        content: 'Como vendedor formalizado, você deve emitir Nota Fiscal Eletrônica (NF-e) para cada venda realizada através da Modify.\n\nPrazo de emissão e anexação:\nEmita a NF-e em até 2 dias úteis após a confirmação do pagamento|Anexe a nota no pedido através do dashboard no site|O cliente recebe acesso à nota automaticamente após o anexo\n\n[ALERT] Atrasos recorrentes na emissão ou anexação podem resultar em sanções, incluindo suspensão temporária ou desativação da loja.\n\nComo funciona:\n1. Pedido é confirmado no sistema\n2. Você emite a NF-e no sistema da sua prefeitura/SEFAZ\n3. Anexe o PDF da NF-e no pedido através do dashboard\n4. Cliente recebe acesso à nota automaticamente'
      },
      {
        id: 'nota-fisica-pacote',
        title: 'Nota física no pacote',
        content: 'Incluir uma cópia impressa da nota dentro do pacote é opcional, mas recomendado:\n\nFacilita conferência do cliente|Evita dúvidas e chamados|Alguns clientes preferem ter o documento físico'
      },
      {
        id: 'responsabilidade-fiscal',
        title: 'Responsabilidade fiscal',
        content: 'Você é responsável por:\n\nEmitir NF-e conforme legislação vigente|Anexar a nota fiscal no sistema dentro do prazo|Recolher impostos devidos sobre suas vendas|Manter sua contabilidade em dia|Declarar rendimentos conforme seu regime tributário\n\n[ALERT] A Modify não retém impostos, não presta consultoria fiscal e não emite notas em nome do vendedor. Consulte sempre um contador.'
      }
    ]
  },
  {
    id: 'regras-conduta-sancoes',
    title: 'Regras de Conduta e Sanções',
    icon: 'shield',
    sections: [
      {
        id: 'condutas-proibidas',
        title: 'Condutas proibidas',
        content: 'Fraude: Produtos inexistentes, fotos falsas, manipulação de avaliações|Falsificação: Produtos pirateados, réplicas ou que violem marcas/direitos autorais|Práticas abusivas: Abuso de logística reversa, exploração de bugs, spam|Desvio de vendas: Direcionar clientes para canais externos ou solicitar pagamento fora da plataforma'
      },
      {
        id: 'sancoes',
        title: 'Sanções',
        content: 'Conforme a gravidade, podemos aplicar:\n\nAdvertência|Remoção de selos|Suspensão temporária|Banimento permanente\n\nA Modify avalia cada caso individualmente e pode agir imediatamente para proteger a comunidade.'
      }
    ]
  },
  {
    id: 'suporte-modify',
    title: 'Suporte Modify',
    icon: 'help-circle',
    sections: [
      {
        id: 'canais-atendimento',
        title: 'Canais de atendimento',
        content: 'Estamos aqui para ajudar você a ter sucesso na plataforma!\n\nE-mail:\ncontato@modifybr.com\n\nSistema de tickets:\nAcesse pelo painel do vendedor - organize suas solicitações por tipo de atendimento\n\nWhatsApp:\n(21) 98821-9077\n\nHorário de atendimento:\nSegunda a sexta, 10h às 18h (horário de Brasília)\n\nFora do horário comercial, faremos o possível para atender, mas não garantimos resposta imediata.'
      },
      {
        id: 'informacoes-empresa',
        title: 'Informações da empresa',
        content: 'MODIFY PLATAFORMA DE MODA E TECNOLOGIA LTDA\n\nCNPJ: 62.671.289/0001-28\n\nAv. Paulista, 1636 - Conj. 4, Pavimento 15\n\nBela Vista, São Paulo/SP - CEP 01310-200'
      }
    ]
  }
];

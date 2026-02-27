/**
 * Glossário de termos das Especificações do produto (Acabamento, Performance, Confecção, Tecido).
 * Textos alinhados ao Guia do Consumidor (/user/guide) para tooltips no hover.
 * Chave = termo exibido (normalizado para busca case-insensitive).
 */

const raw: Array<{ key: string; text: string }> = [
  // --- Acabamentos ---
  { key: 'Mercerizado', text: 'Tratamento no algodão que dá leve brilho e fixa melhor a cor.' },
  { key: 'Sanforizado', text: 'Reduz encolhimento após lavar.' },
  { key: 'Escovado/Peletizado', text: 'Confere toque aveludado e macio (como em moletons e flanelas), melhorando o conforto.' },
  { key: 'Anti-bolinhas', text: 'Minimiza formação de bolinhas.' },
  { key: 'Lavagem com Efeito', text: 'Processos elaborados (stone, acid, enzyme, etc) que realmente diferenciam.' },
  { key: 'Construção Especial', text: 'Tecidos com estrutura trabalhada que adicionam textura ou relevo simples ao tecido (ex.: Matelassê, Tweed, Jacquard, Piqué).' },
  { key: 'Construção Premium', text: 'Tecidos de alta complexidade, transparência ou tridimensionalidade (ex.: Renda, Tule bordado, Brocado, Crochê, Tricot rendado).' },
  { key: 'Tingimento na peça', text: 'Peça tingida pronta; cor mais viva/estonal e toque macio.' },
  { key: 'Tratamento anti-amassado', text: 'Reduz a necessidade de passar e mantém aparência arrumada.' },
  // --- Performance ---
  { key: 'Impermeável', text: 'Proteção forte contra chuva intensa e prolongada.' },
  { key: 'Corta-vento', text: 'Barreira contra vento; útil em jaquetas corta-vento.' },
  { key: 'Resistente à Água', text: 'Repele respingos e garoa leve; não segura chuva forte.' },
  { key: 'Proteção UV', text: 'Ajuda a bloquear raios solares (UVA/UVB).' },
  { key: 'Antiodor', text: 'Tratamento que reduz odores causados por bactérias.' },
  { key: 'Secagem Rápida', text: 'Tecido que seca mais rápido após uso/lavagem.' },
  { key: 'Respirável', text: 'Permite saída do vapor corporal, reduzindo abafamento.' },
  { key: 'Elástico', text: 'Maior conforto e mobilidade.' },
  // --- Confecção ---
  { key: 'Costura Reforçada', text: 'Pespontos duplos e reforços nos pontos de tensão.' },
  { key: 'Acabamento Interno Limpo', text: 'Interior sem fiapos, costuras embutidas ou com viés.' },
  { key: 'Forro', text: 'Segunda camada interna que melhora conforto e caimento.' },
  { key: 'Entretela', text: 'Estrutura que mantém colarinho, lapela ou cós firmes.' },
  { key: 'Aviamentos Premium', text: 'Zíperes e botões de alta qualidade (YKK, madrepérola, corozo).' },
  // --- Tecidos (Sintético) ---
  { key: 'Poliéster', text: 'Resistente, não amassa e seca rápido. Menos respirável. Usado em peças do dia a dia.' },
  { key: 'Couro Sintético', text: 'Visual de couro por menor preço. Fácil de limpar, esquenta mais e respira menos que o couro natural.' },
  { key: 'Couro sintético', text: 'Visual de couro por menor preço. Fácil de limpar, esquenta mais e respira menos que o couro natural.' },
  { key: 'Acrílico', text: 'Fibra sintética inspirada na lã. Aquece bem, é leve e acessível. Pode formar bolinhas com o uso.' },
  { key: 'Polipropileno', text: 'Superleve e seca muito rápido. Usado em segunda pele e peças térmicas.' },
  { key: 'Poliamida', text: 'Leve, resistente e de secagem rápida. Comum em moda esportiva e lingerie.' },
  { key: 'Poliamida 6.6', text: "Versão mais 'nobre' do nylon: toque melhor e ótima durabilidade." },
  // --- Tecidos (Celulose Regenerada) ---
  { key: 'Acetato', text: 'Toque macio e caimento bonito, com brilho discreto.' },
  { key: 'Viscose', text: 'Leve, fresca e com caimento fluido. Ideal para clima quente.' },
  { key: 'Lyocell', text: 'Toque macio e caimento elegante. Respira bem e é confortável.' },
  { key: 'Modal', text: 'Muito macio, leve e fresco. Conforto premium para o dia a dia.' },
  // --- Tecidos (Natural vegetal) ---
  { key: 'Algodão Comum', text: 'Confortável e respirável. Versátil para o uso diário. Pode amassar e encolher um pouco.' },
  { key: 'Algodão Penteado', text: 'Algodão mais macio e uniforme que o comum. Conforto melhor e menos bolinhas.' },
  { key: 'Algodão Penteado (processo do fio)', text: 'Algodão mais macio e uniforme que o comum. Conforto melhor e menos bolinhas.' },
  { key: 'Cânhamo', text: 'Natural, resistente e respirável. Visual rústico; dura muito.' },
  { key: 'Algodão Egípcio', text: 'Algodão fino de fibras longas: maciez e brilho naturais.' },
  { key: 'Algodão Pima', text: 'Algodão de fibra longa: muito macio e mais durável que o comum.' },
  { key: 'Linho', text: 'Fresco, respirável e elegante. Amassa como parte do charme.' },
  // --- Tecidos (Natural animal) ---
  { key: 'Lã Comum', text: 'Esquenta bem e é clássica no frio. Pode pinicar em peles sensíveis.' },
  { key: 'Lã Merino', text: 'Lã mais macia que a comum. Não pinica, regula bem a temperatura e o suor.' },
  { key: 'Couro Legítimo', text: 'Durável, respira e cria pátina com o uso. Visual premium clássico.' },
  { key: 'Cashmere', text: 'Supermacio e muito quente com pouco peso. Sensação de luxo.' },
  { key: 'Vicuña', text: 'Fibra raríssima e finíssima. Maciez e leveza excepcionais.' },
  { key: 'Seda', text: 'Brilho natural, toque suave e caimento nobre. Conforto térmico.' },
];

/** Normaliza para busca: lowercase, trim, colapsa espaços em torno de "/" */
function normalize(term: string): string {
  return term.toLowerCase().trim().replace(/\s*\/\s*/g, '/');
}

const mapByKey = new Map<string, string>();
raw.forEach(({ key, text }) => {
  mapByKey.set(normalize(key), text);
});

/**
 * Retorna o texto de tooltip para um termo das especificações (Acabamento, Performance, Confecção ou Tecido).
 * Busca case-insensitive. Retorna undefined se não houver explicação cadastrada.
 */
export function getSpecTooltip(displayName: string): string | undefined {
  if (!displayName || typeof displayName !== 'string') return undefined;
  const normalized = normalize(displayName);
  return mapByKey.get(normalized);
}

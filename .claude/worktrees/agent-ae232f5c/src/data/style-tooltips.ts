/**
 * Glossário de estilos de loja (tags de identidade da marca).
 * Usado para tooltips nos badges de estilo na página da loja e no explorar lojas.
 * Alinhado ao Guia do Vendedor: "Estilos que melhor representam sua marca".
 */

const raw: Array<{ key: string; text: string }> = [
  { key: 'Casual', text: 'Moda do dia a dia, confortável e versátil. Peças fáceis de combinar para trabalho, passeio ou encontros informais.' },
  { key: 'Praia', text: 'Focado em peças para praia, piscina e verão: biquínis, maiôs, sungas, saídas de praia e acessórios de verão.' },
  { key: 'Streetwear', text: 'Estilo urbano influenciado pela cultura de rua: peças descontraídas, tênis, oversized e referências do dia a dia urbano.' },
  { key: 'Minimalista', text: 'Linhas limpas, cores neutras e poucos detalhes. Foco em peças atemporais e versáteis.' },
  { key: 'Fitness', text: 'Moda esportiva e athleisure: peças para treino, corrida, yoga e looks que unem conforto e performance.' },
  { key: 'Alfaiataria', text: 'Cortes estruturados e peças mais formais: blazers, calças de alfaiataria, tailleurs e looks corporativos ou elegantes.' },
  { key: 'Festa', text: 'Peças para ocasiões especiais: vestidos de festa, looks para eventos noturnos e produções que se destacam.' },
  { key: 'Íntima', text: 'Lingerie, moda íntima, pijamas e peças para o dia a dia em casa com conforto e cuidado.' },
  { key: 'Intima', text: 'Lingerie, moda íntima, pijamas e peças para o dia a dia em casa com conforto e cuidado.' },
  { key: 'Boho', text: 'Estilo boêmio: peças fluidas, estampas étnicas, franjas e looks descontraídos com personalidade.' },
  { key: 'Retro', text: 'Inspiração em décadas passadas: cortes, estampas e silhuetas que remetem aos anos 60, 70, 80 ou 90.' },
  { key: 'Homewear', text: 'Moda para ficar em casa: conforto, peças leves e looks que funcionam no home office ou no descanso.' },
  { key: 'Loungewear', text: 'Roupas versáteis que transitam naturalmente entre o estar em casa e as saídas casuais. Tecidos macios, caimentos relaxados e estilo sem esforço para o seu dia a dia.' },
  { key: 'Luxo', text: 'Materiais nobres, acabamentos refinados e peças que transmitem exclusividade e qualidade premium.' },
  { key: 'Sustentável', text: 'Marca com foco em produção consciente: materiais sustentáveis, processos éticos e menor impacto ambiental.' },
  { key: 'Sustentavel', text: 'Marca com foco em produção consciente: materiais sustentáveis, processos éticos e menor impacto ambiental.' },
  { key: 'Dark', text: 'Paleta escura, preto e tons sombrios. Estética marcante e urbana.' },
  { key: 'Y2K', text: 'Estética dos anos 2000: brilho, cores vibrantes, cortes ousados e referências da virada do milênio.' },
];

function normalize(term: string): string {
  return term.toLowerCase().trim();
}

const mapByKey = new Map<string, string>();
raw.forEach(({ key, text }) => {
  mapByKey.set(normalize(key), text);
});

/**
 * Retorna apenas o nome curto do estilo para exibição no badge.
 * Se o label vier no formato "Nome - Descrição" (ex.: Loungewear no banco), retorna só "Nome".
 */
export function getStyleTagDisplayLabel(tag: string): string {
  if (!tag || typeof tag !== 'string') return tag ?? '';
  const idx = tag.indexOf(' - ');
  return idx > 0 ? tag.slice(0, idx).trim() : tag;
}

/**
 * Retorna o texto de tooltip para um estilo de loja (badge).
 * Busca case-insensitive. Retorna undefined se não houver explicação cadastrada.
 */
export function getStyleTooltip(label: string): string | undefined {
  if (!label || typeof label !== 'string') return undefined;
  return mapByKey.get(normalize(label));
}

const fs = require('fs');
const path = require('path');

const POSTS_DIR = path.join(__dirname, '..', 'public', 'blog', 'posts');

const ARTICLES = [
  { file: 'artigo_01_biquini_tipo_corpo.md', slug: 'como-escolher-biquini-para-seu-tipo-de-corpo', title: 'Como Escolher Biquíni para Seu Tipo de Corpo: Guia Completo', description: 'Descubra como escolher o biquíni ideal para seu tipo de corpo. Guia completo com dicas para valorizar silhueta triangular, retângulo, ampulheta, oval e triângulo invertido.', category: 'Moda Praia', tags: ['como escolher biquíni', 'biquíni tipo de corpo', 'biquíni quadril largo', 'biquíni busto grande', 'moda praia'] },
  { file: 'artigo_02_poliamida_elastano_praia.md', slug: 'poliamida-elastano-tecido-moda-praia', title: 'Poliamida com Elastano: O Tecido Ideal para Moda Praia', description: 'Entenda por que poliamida com elastano é o melhor tecido para biquíni e maiô. Saiba a composição ideal, como identificar qualidade e cuidados para durar mais.', category: 'Moda Praia', tags: ['poliamida elastano', 'tecido biquíni', 'moda praia', 'composição biquíni'] },
  { file: 'artigo_03_como_lavar_biquini.md', slug: 'como-lavar-cuidar-biquini-durar-mais', title: 'Como Lavar e Cuidar do Biquíni para Durar Mais Temporadas', description: 'Aprenda como lavar biquíni corretamente e fazer suas peças durarem mais. Dicas de lavagem, secagem, armazenamento e como evitar que o tecido perca elasticidade.', category: 'Moda Praia', tags: ['como lavar biquíni', 'cuidados biquíni', 'conservar biquíni', 'moda praia'] },
  { file: 'artigo_04_cortininha_tomara_bojo.md', slug: 'biquini-cortininha-tomara-que-caia-ou-com-bojo', title: 'Biquíni Cortininha, Tomara Que Caia ou com Bojo: Qual Escolher?', description: 'Cortininha, tomara que caia ou com bojo? Descubra as diferenças entre os modelos de biquíni mais populares e qual é o ideal para seu tipo de busto e atividades.', category: 'Moda Praia', tags: ['biquíni cortininha', 'biquíni bojo', 'biquíni tomara que caia', 'tipos de biquíni'] },
  { file: 'artigo_05_poliamida_vs_poliester_academia.md', slug: 'poliamida-vs-poliester-tecido-academia', title: 'Poliamida vs Poliéster: Qual o Melhor Tecido para Academia', description: 'Poliamida ou poliéster para academia? Entenda as diferenças entre os tecidos, qual seca mais rápido, qual é mais confortável e como escolher roupa de treino ideal.', category: 'Moda Fitness', tags: ['poliamida poliéster', 'tecido academia', 'roupa treino', 'moda fitness'] },
  { file: 'artigo_06_legging_nao_marca_transparece.md', slug: 'como-escolher-legging-nao-marca-nao-transparece', title: 'Como Escolher Legging de Academia que Não Marca e Não Transparece', description: 'Cansada de legging que transparece ou marca tudo? Descubra como escolher a legging de academia ideal: gramatura, tecido, cor e modelagem para treinar com confiança.', category: 'Moda Fitness', tags: ['legging não transparece', 'legging academia', 'legging gramatura', 'moda fitness'] },
  { file: 'artigo_07_tecnologia_antiodor.md', slug: 'roupa-academia-tecnologia-antiodor-funciona', title: 'Roupa de Academia com Tecnologia Antiodor: Funciona Mesmo?', description: 'Tecnologia antiodor em roupa de academia funciona de verdade? Entenda como funcionam os tratamentos antibacterianos, quanto duram e se vale o investimento.', category: 'Moda Fitness', tags: ['tecnologia antiodor', 'roupa academia', 'roupa treino', 'moda fitness'] },
  { file: 'artigo_08_top_esportivo_suporte.md', slug: 'top-esportivo-como-escolher-suporte-certo', title: 'Top Esportivo: Como Escolher o Suporte Certo para Cada Treino', description: 'Aprenda a escolher o top esportivo ideal para seu treino. Entenda níveis de suporte, como medir, qual modelo para cada atividade e erros comuns a evitar.', category: 'Moda Fitness', tags: ['top esportivo', 'suporte top', 'top academia', 'moda fitness'] },
  { file: 'artigo_09_tags_qualidade_modify.md', slug: 'tags-qualidade-modify-basico-premium-luxo', title: 'O Que Significam as Tags de Qualidade da Modify: Básico, Premium e Luxo', description: 'Entenda o sistema de tags de qualidade da Modify: o que define cada nível, quais critérios são avaliados e como usar essas informações para escolher melhor.', category: 'Geral', tags: ['tags qualidade', 'Modify', 'qualidade roupa', 'sistema qualidade'] },
  { file: 'artigo_10_guia_tecidos_qualidade.md', slug: 'guia-tecidos-como-saber-roupa-qualidade', title: 'Guia de Tecidos: Como Saber Se Uma Roupa é de Qualidade', description: 'Aprenda a identificar roupas de qualidade pelo tecido. Guia completo sobre fibras naturais, sintéticas, acabamentos e o que observar antes de comprar.', category: 'Geral', tags: ['qualidade roupa', 'tecidos', 'guia tecidos', 'como escolher roupa'] },
];

function extractBody(content) {
  const afterFirstDivider = content.indexOf('\n---\n\n## ');
  if (afterFirstDivider === -1) return content;
  const start = content.indexOf('## ', afterFirstDivider);
  const endMarker = '\n\n---\n\n**Links internos';
  const end = content.indexOf(endMarker);
  if (end === -1) return content.substring(start);
  return content.substring(start, end).trim();
}

function replaceLinks(body) {
  return body
    .replace(/https:\/\/www\.modifybr\.com/g, 'https://modify.com.br')
    .replace(/www\.modifybr\.com/g, 'https://modify.com.br');
}

function frontmatter(art) {
  return `---
title: "${art.title.replace(/"/g, '\\"')}"
slug: "${art.slug}"
description: "${art.description.replace(/"/g, '\\"')}"
author: "Modify"
date: "2026-02-05"
category: "${art.category}"
tags: ${JSON.stringify(art.tags)}
---
`;
}

ARTICLES.forEach(art => {
  const filePath = path.join(POSTS_DIR, art.file);
  const raw = fs.readFileSync(filePath, 'utf8');
  const body = replaceLinks(extractBody(raw));
  const out = frontmatter(art) + '\n' + body + '\n';
  const outPath = path.join(POSTS_DIR, art.slug + '.md');
  fs.writeFileSync(outPath, out, 'utf8');
  console.log('Written', art.slug + '.md');
});

console.log('Done. Created 10 blog post files.');

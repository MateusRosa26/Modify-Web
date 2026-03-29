/**
 * Script para gerar sitemap.xml dinâmico
 * Busca produtos e lojas do Supabase e gera URLs
 * 
 * Executar: node scripts/generate-sitemap.js
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuração Supabase (usar variáveis de ambiente)
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://ubbihsxoyvkprmtaqile.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InViYmloc3hveXZrcHJtdGFxaWxlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMzOTMzNTcsImV4cCI6MjA2ODk2OTM1N30.4_A_O953f8tOV5kpYA4DWjru44sfJZi9RIwHNlYL1DM';
const BASE_URL = 'https://www.modifybr.com.br';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Data de build para lastmod das páginas estáticas
const BUILD_DATE = new Date().toISOString().split('T')[0];

// URLs estáticas do site (sem páginas de auth que não geram ranking)
const STATIC_URLS = [
  { url: '/', changefreq: 'daily', priority: '1.0', lastmod: BUILD_DATE },
  { url: '/moda-feminina', changefreq: 'daily', priority: '0.9', lastmod: BUILD_DATE },
  { url: '/moda-masculina', changefreq: 'daily', priority: '0.9', lastmod: BUILD_DATE },
  { url: '/moda-unisex', changefreq: 'daily', priority: '0.9', lastmod: BUILD_DATE },
  { url: '/lojas', changefreq: 'weekly', priority: '0.9', lastmod: BUILD_DATE },
  { url: '/novidades', changefreq: 'daily', priority: '0.8', lastmod: BUILD_DATE },
  { url: '/tendencias', changefreq: 'daily', priority: '0.8', lastmod: BUILD_DATE },
  { url: '/promocoes', changefreq: 'weekly', priority: '0.8', lastmod: BUILD_DATE },
  { url: '/blog', changefreq: 'weekly', priority: '0.8', lastmod: BUILD_DATE },
  { url: '/sobre', changefreq: 'monthly', priority: '0.7', lastmod: BUILD_DATE },
  { url: '/faq', changefreq: 'monthly', priority: '0.7', lastmod: BUILD_DATE },
  { url: '/contato', changefreq: 'monthly', priority: '0.6', lastmod: BUILD_DATE },
  { url: '/politica-de-trocas', changefreq: 'monthly', priority: '0.6', lastmod: BUILD_DATE },
];

/**
 * Formatar data para sitemap (YYYY-MM-DD)
 */
function formatDate(date) {
  if (!date) return new Date().toISOString().split('T')[0];
  return new Date(date).toISOString().split('T')[0];
}

/**
 * Gerar XML do sitemap
 */
function generateSitemapXML(urls) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  
  urls.forEach(({ url, lastmod, changefreq, priority }) => {
    xml += '  <url>\n';
    xml += `    <loc>${BASE_URL}${url}</loc>\n`;
    if (lastmod) xml += `    <lastmod>${formatDate(lastmod)}</lastmod>\n`;
    if (changefreq) xml += `    <changefreq>${changefreq}</changefreq>\n`;
    if (priority) xml += `    <priority>${priority}</priority>\n`;
    xml += '  </url>\n';
  });
  
  xml += '</urlset>';
  return xml;
}

/**
 * Buscar produtos publicados do Supabase (apenas ACTIVE para evitar soft 404 no GSC)
 */
async function fetchProducts() {
  console.log('📦 Buscando produtos publicados...');

  const { data: products, error } = await supabase
    .from('products')
    .select('id, slug, short_id, updated_at, published_at, status')
    .eq('status', 'ACTIVE')
    .order('updated_at', { ascending: false })
    .limit(1000); // Limitar a 1000 para não sobrecarregar

  if (error) {
    console.error('❌ Erro ao buscar produtos:', error);
    return [];
  }

  console.log(`✅ ${products?.length || 0} produtos encontrados`);

  return (products || []).map(product => {
    const shortId = product.short_id || product.id.slice(0, 8);
    const slug = product.slug || product.id;
    return {
      url: `/produto/${slug}-${shortId}`,
      lastmod: product.updated_at || product.published_at,
      changefreq: 'weekly',
      priority: '0.8',
    };
  });
}

/**
 * Buscar posts do blog do blog-index.json estático
 */
function fetchBlogPosts() {
  console.log('📝 Buscando posts do blog...');
  const indexPath = path.join(__dirname, '..', 'public', 'blog', 'blog-index.json');

  if (!fs.existsSync(indexPath)) {
    console.warn('⚠️  blog-index.json não encontrado, pulando posts do blog');
    return [];
  }

  const raw = fs.readFileSync(indexPath, 'utf8');
  const { posts } = JSON.parse(raw);

  console.log(`✅ ${posts.length} posts do blog encontrados`);

  return posts.map(post => ({
    url: `/blog/${post.slug}`,
    lastmod: post.updated || post.date,
    changefreq: 'monthly',
    priority: '0.7',
  }));
}

/**
 * Buscar lojas ativas do Supabase
 */
async function fetchStores() {
  console.log('🏪 Buscando lojas ativas...');

  const { data: stores, error } = await supabase
    .from('seller_profiles')
    .select('id, slug, updated_at, created_at')
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('❌ Erro ao buscar lojas:', error);
    return [];
  }

  console.log(`✅ ${stores?.length || 0} lojas encontradas`);

  return (stores || []).map(store => ({
    url: `/loja/${store.slug || store.id}`,
    lastmod: store.updated_at || store.created_at,
    changefreq: 'weekly',
    priority: '0.8',
  }));
}

/**
 * Gerar sitemap completo
 */
async function generateSitemap() {
  console.log('🚀 Iniciando geração do sitemap...\n');
  
  try {
    // Buscar URLs dinâmicas e estáticas do blog
    const blogUrls = fetchBlogPosts();
    const [productUrls, storeUrls] = await Promise.all([
      fetchProducts(),
      fetchStores(),
    ]);

    // Combinar todas as URLs
    const allUrls = [
      ...STATIC_URLS,
      ...blogUrls,
      ...productUrls,
      ...storeUrls,
    ];

    console.log(`\n📊 Total de URLs: ${allUrls.length}`);
    console.log(`   - Estáticas: ${STATIC_URLS.length}`);
    console.log(`   - Blog: ${blogUrls.length}`);
    console.log(`   - Produtos: ${productUrls.length}`);
    console.log(`   - Lojas: ${storeUrls.length}`);
    
    // Gerar XML
    const sitemapXML = generateSitemapXML(allUrls);
    
    // Salvar arquivo
    const outputPath = path.join(__dirname, '..', 'public', 'sitemap.xml');
    fs.writeFileSync(outputPath, sitemapXML, 'utf8');
    
    console.log(`\n✅ Sitemap gerado com sucesso!`);
    console.log(`📁 Arquivo: ${outputPath}`);
    console.log(`🔗 URL: ${BASE_URL}/sitemap.xml\n`);
    
    // Avisar se passar do limite do Google (50.000 URLs)
    if (allUrls.length > 50000) {
      console.warn('⚠️  AVISO: Sitemap tem mais de 50.000 URLs!');
      console.warn('   Considere dividir em múltiplos sitemaps com sitemap-index.xml\n');
    }
    
  } catch (error) {
    console.error('\n❌ Erro ao gerar sitemap:', error);
    process.exit(1);
  }
}

// Executar
generateSitemap();

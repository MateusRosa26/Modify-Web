/**
 * Script para gerar sitemaps dinâmicos (split por tipo)
 * Gera sitemap-index.xml + sitemaps separados para cada seção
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

const BUILD_DATE = new Date().toISOString().split('T')[0];
const PRODUCTS_PER_SITEMAP = 5000;

// Mapeamento de gender enum → slug de URL
const GENDER_TO_SLUG = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda-unisex',
};

const GENDER_SLUGS = ['moda-feminina', 'moda-masculina', 'moda-unisex'];

// ---------------------------------------------------------------------------
// URLs estáticas
// ---------------------------------------------------------------------------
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
  { url: '/politica-de-privacidade', changefreq: 'monthly', priority: '0.5', lastmod: BUILD_DATE },
  { url: '/termos-de-uso', changefreq: 'monthly', priority: '0.5', lastmod: BUILD_DATE },
  { url: '/termos-de-uso-vendedor', changefreq: 'monthly', priority: '0.5', lastmod: BUILD_DATE },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatDate(date) {
  if (!date) return BUILD_DATE;
  return new Date(date).toISOString().split('T')[0];
}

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

function generateSitemapIndex(sitemapFiles) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  sitemapFiles.forEach(({ filename, lastmod }) => {
    xml += '  <sitemap>\n';
    xml += `    <loc>${BASE_URL}/${filename}</loc>\n`;
    xml += `    <lastmod>${formatDate(lastmod)}</lastmod>\n`;
    xml += '  </sitemap>\n';
  });
  xml += '</sitemapindex>';
  return xml;
}

function writeFile(filename, content) {
  const outputPath = path.join(__dirname, '..', 'public', filename);
  fs.writeFileSync(outputPath, content, 'utf8');
  console.log(`  -> ${filename}`);
}

// ---------------------------------------------------------------------------
// Data fetchers
// ---------------------------------------------------------------------------
async function fetchCategories() {
  console.log('Buscando categorias e subcategorias...');
  const { data: categories, error } = await supabase
    .from('product_categories')
    .select('id, slug, gender, updated_at')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('Erro ao buscar categorias:', error);
    return [];
  }

  const { data: subcategories, error: subError } = await supabase
    .from('product_subcategories')
    .select('id, slug, category_id, updated_at')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (subError) {
    console.error('Erro ao buscar subcategorias:', subError);
  }

  const urls = [];

  // URLs de categoria: /{gender}/{category}
  for (const cat of categories || []) {
    const genderSlug = GENDER_TO_SLUG[cat.gender];
    if (!genderSlug) continue;
    urls.push({
      url: `/${genderSlug}/${cat.slug}`,
      lastmod: cat.updated_at,
      changefreq: 'weekly',
      priority: '0.8',
    });

    // URLs de subcategoria: /{gender}/{category}/{subcategory}
    const catSubs = (subcategories || []).filter(s => s.category_id === cat.id);
    for (const sub of catSubs) {
      urls.push({
        url: `/${genderSlug}/${cat.slug}/${sub.slug}`,
        lastmod: sub.updated_at,
        changefreq: 'weekly',
        priority: '0.7',
      });
    }
  }

  console.log(`  ${urls.length} URLs de categoria/subcategoria`);
  return urls;
}

async function fetchProducts() {
  console.log('Buscando produtos publicados...');
  const { data: products, error } = await supabase
    .from('products')
    .select(`
      id, slug, short_id, gender, updated_at, published_at, status,
      categories:category_id(slug),
      subcategories:product_subcategories!subcategory_id(slug)
    `)
    .eq('status', 'ACTIVE')
    .eq('seller_approved', true)
    .order('updated_at', { ascending: false })
    .limit(50000);

  if (error) {
    console.error('Erro ao buscar produtos:', error);
    return [];
  }

  console.log(`  ${products?.length || 0} produtos encontrados`);

  return (products || []).map(product => {
    const shortId = product.short_id || product.id.slice(0, 8);
    const slug = product.slug || product.id;
    const genderSlug = GENDER_TO_SLUG[product.gender] || 'moda-feminina';
    const categorySlug = product.categories?.slug || 'categoria';
    const subcategorySlug = product.subcategories?.slug || 'subcategoria';
    return {
      url: `/${genderSlug}/${categorySlug}/${subcategorySlug}/${slug}-${shortId}`,
      lastmod: product.updated_at || product.published_at,
      changefreq: 'weekly',
      priority: '0.8',
    };
  });
}

function fetchBlogPosts() {
  console.log('Buscando posts do blog...');
  const indexPath = path.join(__dirname, '..', 'public', 'blog', 'blog-index.json');

  if (!fs.existsSync(indexPath)) {
    console.warn('  blog-index.json nao encontrado, pulando posts do blog');
    return [];
  }

  const raw = fs.readFileSync(indexPath, 'utf8');
  const { posts } = JSON.parse(raw);
  console.log(`  ${posts.length} posts do blog`);

  return posts.map(post => ({
    url: `/blog/${post.slug}`,
    lastmod: post.updated || post.date,
    changefreq: 'monthly',
    priority: '0.7',
  }));
}

async function fetchStores() {
  console.log('Buscando lojas ativas...');
  // View seller_profiles_visible já filtra approval_status='approved' AND is_active=true
  const { data: stores, error } = await supabase
    .from('seller_profiles_visible')
    .select('id, slug, updated_at, created_at')
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('Erro ao buscar lojas:', error);
    return [];
  }

  console.log(`  ${stores?.length || 0} lojas encontradas`);

  return (stores || []).map(store => ({
    url: `/loja/${store.slug || store.id}`,
    lastmod: store.updated_at || store.created_at,
    changefreq: 'weekly',
    priority: '0.8',
  }));
}

async function fetchCampaigns() {
  console.log('Buscando campanhas ativas...');
  const now = new Date().toISOString();
  const { data: campaigns, error } = await supabase
    .from('campaigns')
    .select('slug, updated_at')
    .eq('is_active', true)
    .lte('starts_at', now)
    .gte('ends_at', now);

  if (error) {
    console.error('Erro ao buscar campanhas:', error);
    return [];
  }

  console.log(`  ${campaigns?.length || 0} campanhas ativas encontradas`);

  return (campaigns || []).map(c => ({
    url: `/campanha/${c.slug}`,
    lastmod: c.updated_at,
    changefreq: 'daily',
    priority: '0.8',
  }));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function generateSitemap() {
  console.log('Iniciando geracao do sitemap...\n');

  try {
    // Buscar tudo em paralelo
    const [categoryUrls, productUrls, blogUrls, storeUrls, campaignUrls] = await Promise.all([
      fetchCategories(),
      fetchProducts(),
      Promise.resolve(fetchBlogPosts()),
      fetchStores(),
      fetchCampaigns(),
    ]);

    // Gerar sitemaps individuais
    const sitemapFiles = [];

    // 1. Static
    writeFile('sitemap-static.xml', generateSitemapXML(STATIC_URLS));
    sitemapFiles.push({ filename: 'sitemap-static.xml', lastmod: BUILD_DATE });

    // 2. Categories
    if (categoryUrls.length > 0) {
      writeFile('sitemap-categories.xml', generateSitemapXML(categoryUrls));
      sitemapFiles.push({ filename: 'sitemap-categories.xml', lastmod: BUILD_DATE });
    }

    // 3. Products (paginado em lotes de 5000)
    if (productUrls.length > 0) {
      const totalPages = Math.ceil(productUrls.length / PRODUCTS_PER_SITEMAP);
      for (let i = 0; i < totalPages; i++) {
        const chunk = productUrls.slice(i * PRODUCTS_PER_SITEMAP, (i + 1) * PRODUCTS_PER_SITEMAP);
        const filename = totalPages === 1 ? 'sitemap-products.xml' : `sitemap-products-${i + 1}.xml`;
        writeFile(filename, generateSitemapXML(chunk));
        sitemapFiles.push({ filename, lastmod: BUILD_DATE });
      }
    }

    // 4. Stores
    if (storeUrls.length > 0) {
      writeFile('sitemap-stores.xml', generateSitemapXML(storeUrls));
      sitemapFiles.push({ filename: 'sitemap-stores.xml', lastmod: BUILD_DATE });
    }

    // 5. Blog
    if (blogUrls.length > 0) {
      writeFile('sitemap-blog.xml', generateSitemapXML(blogUrls));
      sitemapFiles.push({ filename: 'sitemap-blog.xml', lastmod: BUILD_DATE });
    }

    // 6. Campaigns
    if (campaignUrls.length > 0) {
      writeFile('sitemap-campaigns.xml', generateSitemapXML(campaignUrls));
      sitemapFiles.push({ filename: 'sitemap-campaigns.xml', lastmod: BUILD_DATE });
      console.log(`Added ${campaignUrls.length} campaigns to sitemap`);
    }

    // 7. Sitemap Index
    writeFile('sitemap.xml', generateSitemapIndex(sitemapFiles));

    // Resumo
    const totalUrls = STATIC_URLS.length + categoryUrls.length + productUrls.length + storeUrls.length + blogUrls.length + campaignUrls.length;
    console.log(`\nSitemap gerado com sucesso!`);
    console.log(`  Total de URLs: ${totalUrls}`);
    console.log(`  - Estaticas: ${STATIC_URLS.length}`);
    console.log(`  - Categorias: ${categoryUrls.length}`);
    console.log(`  - Produtos: ${productUrls.length}`);
    console.log(`  - Lojas: ${storeUrls.length}`);
    console.log(`  - Blog: ${blogUrls.length}`);
    console.log(`  - Campanhas: ${campaignUrls.length}`);
    console.log(`  Sitemaps gerados: ${sitemapFiles.length + 1} (index + ${sitemapFiles.length} filhos)`);
    console.log(`  URL: ${BASE_URL}/sitemap.xml\n`);

  } catch (error) {
    console.error('\nErro ao gerar sitemap:', error);
    process.exit(1);
  }
}

generateSitemap();

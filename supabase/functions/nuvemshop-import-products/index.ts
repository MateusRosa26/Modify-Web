/**
 * Edge Function: nuvemshop-import-products
 * Imports a batch of up to 5 products from Nuvemshop into Modify.
 * Downloads images, uploads to Storage, inserts via RPC.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const MAX_BATCH = 5;

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function generateSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "produto"
  );
}

function sanitizeHtml(html: string): string {
  // Simple HTML sanitizer: allow only safe tags
  const allowedTags = ["b", "i", "strong", "em", "ul", "ol", "li", "p", "br", "h2", "h3"];
  const tagPattern = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;
  return html.replace(tagPattern, (match, tag) => {
    return allowedTags.includes(tag.toLowerCase()) ? match : "";
  }).replace(/<(img|iframe|script|style|link|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(img|iframe|script|style|link|object|embed)[^>]*\/?>/gi, "");
}

interface ImportProduct {
  nuvemshop_id: number;
  name: string;
  description: string;
  price: string;
  promotional_price: string | null;
  images: Array<{ src: string; position: number }>;
  variants: Array<{
    values: string[];
    stock: number;
    sku: string | null;
    price: string;
    weight: string | null;
    depth: string | null;
    width: string | null;
    height: string | null;
  }>;
  attributes: string[];
  brand: string;
}

interface Enrichment {
  gender: string;
  category_id: string;
  subcategory_id: string;
  size_chart_id?: string | null;
  subcategory_size_chart_id?: string | null;
}

interface ColorMapping {
  modify_color_id: string;
  hex: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  // Track integration ID for cleanup in catch block
  let lockedIntegrationId: string | null = null;
  let adminClient: ReturnType<typeof createClient> | null = null;

  try {
    // 1. Authenticate
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    adminClient = supabaseAdmin;

    const { data: seller } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!seller) return jsonResponse({ error: "Perfil de vendedor não encontrado" }, 404);

    // 2. Get integration
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) return jsonResponse({ error: "Encryption key not configured" }, 500);

    const { data: integration } = await supabaseAdmin.rpc("get_seller_integration", {
      p_seller_id: seller.id,
      p_platform: "nuvemshop",
      p_key: encKey,
    });

    if (!integration || integration.length === 0) {
      return jsonResponse({ error: "Integração Nuvemshop não encontrada" }, 404);
    }

    const integrationData = integration[0];

    // 3. Lock import status
    const { data: locked } = await supabaseAdmin
      .from("seller_integrations")
      .update({ import_status: "in_progress", updated_at: new Date().toISOString() })
      .eq("id", integrationData.id)
      .neq("import_status", "in_progress")
      .select("id");

    if (!locked || locked.length === 0) {
      return jsonResponse({ error: "Importação já em andamento" }, 409);
    }

    lockedIntegrationId = integrationData.id;

    // 4. Parse body
    const body = await req.json();
    const products: ImportProduct[] = (body.products || []).slice(0, MAX_BATCH);
    const enrichment: Enrichment = body.enrichment;
    const colorMappings: Record<string, ColorMapping> = body.color_mappings || {};
    const sizeMappings: Record<string, string> = body.size_mappings || {};

    if (!products.length || !enrichment) {
      await resetImportStatus(supabaseAdmin, integrationData.id, "idle");
      return jsonResponse({ error: "Produtos e enrichment obrigatórios" }, 400);
    }

    const imported: Array<{ nuvemshop_id: number; modify_id: string; status: string }> = [];
    const drafts: Array<{ nuvemshop_id: number; modify_id: string; status: string; reason: string }> = [];
    const errors: Array<{ nuvemshop_id: number; error: string }> = [];

    // 5. Process each product
    for (const product of products) {
      try {
        const result = await importSingleProduct(
          supabaseAdmin, seller.id, integrationData.id,
          product, enrichment, colorMappings, sizeMappings,
        );

        if (result.status === "ACTIVE") {
          imported.push({ nuvemshop_id: product.nuvemshop_id, modify_id: result.productId, status: "ACTIVE" });
        } else {
          drafts.push({ nuvemshop_id: product.nuvemshop_id, modify_id: result.productId, status: "DRAFT", reason: result.reason || "" });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro desconhecido";
        console.error(`Failed to import NS product ${product.nuvemshop_id}:`, msg);
        errors.push({ nuvemshop_id: product.nuvemshop_id, error: msg });
      }
    }

    // 6. Update import status
    await supabaseAdmin
      .from("seller_integrations")
      .update({
        import_status: errors.length === products.length ? "failed" : "idle",
        last_import_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", integrationData.id);

    return jsonResponse({ imported, drafts, errors }, 200);

  } catch (error) {
    console.error("Erro em nuvemshop-import-products:", error);
    // Reset import_status so future imports aren't permanently locked
    if (lockedIntegrationId && adminClient) {
      try {
        await adminClient
          .from("seller_integrations")
          .update({ import_status: "failed", updated_at: new Date().toISOString() })
          .eq("id", lockedIntegrationId);
      } catch (resetErr) {
        console.error("Failed to reset import_status:", resetErr);
      }
    }
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});

async function resetImportStatus(admin: ReturnType<typeof createClient>, integrationId: string, status: string) {
  await admin
    .from("seller_integrations")
    .update({ import_status: status, updated_at: new Date().toISOString() })
    .eq("id", integrationId);
}

async function importSingleProduct(
  admin: ReturnType<typeof createClient>,
  sellerId: string,
  integrationId: string,
  product: ImportProduct,
  enrichment: Enrichment,
  colorMappings: Record<string, ColorMapping>,
  sizeMappings: Record<string, string>,
): Promise<{ productId: string; status: string; reason?: string }> {

  let status = "ACTIVE";
  let draftReason = "";

  // Validate required fields
  const name = product.name?.trim();
  if (!name || name.length < 3) throw new Error(`Nome muito curto: "${name}"`);

  const description = sanitizeHtml(product.description || "");
  if (description.length < 10) {
    status = "DRAFT";
    draftReason = "Descricao muito curta";
  }

  // Calculate price (lowest variant price)
  const variantPrices = product.variants
    .map((v) => parseFloat(v.price))
    .filter((p) => p > 0);
  const price = variantPrices.length > 0 ? Math.min(...variantPrices) : parseFloat(product.price) || 0;
  if (price <= 0) throw new Error("Preco invalido");

  const promoPrice = product.promotional_price ? parseFloat(product.promotional_price) : null;
  const salePrice = promoPrice && promoPrice > 0 && promoPrice < price ? promoPrice : null;

  // Calculate weight/dimensions (max across variants)
  let weight = 0, pkgLength = 0, pkgWidth = 0, pkgHeight = 0;
  for (const v of product.variants) {
    weight = Math.max(weight, parseFloat(v.weight || "0") || 0);
    pkgLength = Math.max(pkgLength, parseFloat(v.depth || "0") || 0);
    pkgWidth = Math.max(pkgWidth, parseFloat(v.width || "0") || 0);
    pkgHeight = Math.max(pkgHeight, parseFloat(v.height || "0") || 0);
  }
  // Defaults if missing
  if (weight <= 0) weight = 300;
  if (pkgLength <= 0) pkgLength = 20;
  if (pkgWidth <= 0) pkgWidth = 15;
  if (pkgHeight <= 0) pkgHeight = 5;

  // Generate slug
  const baseSlug = generateSlug(name);
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  // SKU
  const sku = product.variants[0]?.sku || `NS-${product.nuvemshop_id}`;

  // Determine attribute indices
  const attrs = product.attributes.map((a) => a.toLowerCase());
  const colorIndex = attrs.findIndex((a) => a.includes("cor") || a.includes("color") || a.includes("colour"));
  const sizeIndex = attrs.findIndex((a) => a.includes("tamanho") || a.includes("size") || a.includes("talle"));

  // Build inventory and extract colors/sizes
  const colorIds = new Set<string>();
  const sizeNames = new Set<string>();
  const inventory: Array<{
    size_name: string;
    color_name: string;
    standard_color_id: string | null;
    quantity: number;
  }> = [];

  for (const variant of product.variants) {
    const values = variant.values || [];
    const nsColor = colorIndex >= 0 ? values[colorIndex] || null : null;
    const nsSize = sizeIndex >= 0 ? values[sizeIndex] || null : null;

    const colorMapping = nsColor ? colorMappings[nsColor] : null;
    const colorName = nsColor || "Unica";
    const colorId = colorMapping?.modify_color_id || null;
    const sizeName = nsSize ? (sizeMappings[nsSize] || nsSize) : "Tamanho Unico";

    if (colorId) colorIds.add(colorId);
    sizeNames.add(sizeName);

    // Stock from variant
    let stock = variant.stock;
    if (stock === null || stock === undefined || (stock as unknown) === "") stock = 999;

    inventory.push({
      size_name: sizeName,
      color_name: colorName,
      standard_color_id: colorId,
      quantity: Number(stock) || 0,
    });
  }

  // If no variants at all
  if (inventory.length === 0) {
    sizeNames.add("Tamanho Unico");
    inventory.push({
      size_name: "Tamanho Unico",
      color_name: "Unica",
      standard_color_id: null,
      quantity: 999,
    });
  }

  // Download and upload images
  const imageRecords: Array<{ image: string; alt_text: string; is_primary: boolean; order: number }> = [];
  let imageFailed = false;

  for (let i = 0; i < product.images.length; i++) {
    const img = product.images[i];
    try {
      const imgRes = await fetch(img.src);
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);

      const contentType = imgRes.headers.get("content-type") || "image/jpeg";
      const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
      const blob = await imgRes.arrayBuffer();
      const productId = crypto.randomUUID();
      const path = `seller/${sellerId}/products/ns-${product.nuvemshop_id}/${i}_${Date.now()}.${ext}`;

      const { error: uploadErr } = await admin.storage
        .from("product-images")
        .upload(path, blob, { contentType, upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = admin.storage.from("product-images").getPublicUrl(path);

      imageRecords.push({
        image: urlData.publicUrl,
        alt_text: name,
        is_primary: i === 0,
        order: img.position || i,
      });
    } catch (err) {
      console.error(`Image download failed for product ${product.nuvemshop_id}, image ${i}:`, err);
      imageFailed = true;
    }
  }

  if (imageRecords.length === 0) {
    throw new Error("Todas as imagens falharam no download");
  }

  if (imageFailed) {
    status = "DRAFT";
    draftReason = draftReason || "Algumas imagens falharam no download";
  }

  // Build color_data and size_data
  const colorData = Array.from(colorIds);
  const sizeData = Array.from(sizeNames);

  // Build color_variants (color_name -> hex mapping for display)
  const colorVariants: Record<string, { hex: string }> = {};
  for (const [nsName, mapping] of Object.entries(colorMappings)) {
    if (colorIds.has(mapping.modify_color_id)) {
      colorVariants[nsName] = { hex: mapping.hex };
    }
  }

  // Call RPC to insert everything transactionally
  const { data: productId, error: rpcError } = await admin.rpc("import_nuvemshop_product", {
    p_seller_id: sellerId,
    p_integration_id: integrationId,
    p_nuvemshop_product_id: product.nuvemshop_id,
    p_name: name,
    p_description: description,
    p_price: price,
    p_sale_price: salePrice,
    p_gender: enrichment.gender,
    p_category_id: enrichment.category_id,
    p_subcategory_id: enrichment.subcategory_id,
    p_weight: weight,
    p_package_length: pkgLength,
    p_package_width: pkgWidth,
    p_package_height: pkgHeight,
    p_sku: sku,
    p_slug: slug,
    p_status: status,
    p_color_data: colorData,
    p_size_data: sizeData,
    p_color_variants: colorVariants,
    p_images: imageRecords,
    p_inventory: inventory,
    p_size_chart_id: enrichment.size_chart_id || null,
    p_subcategory_size_chart_id: enrichment.subcategory_size_chart_id || null,
  });

  if (rpcError) {
    console.error("RPC import error:", rpcError);
    throw new Error(`Erro ao salvar produto: ${rpcError.message}`);
  }

  return { productId: productId as string, status, reason: draftReason };
}

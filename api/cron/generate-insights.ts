import { createClient } from '@supabase/supabase-js';

export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  // Verify Vercel Cron secret
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const startTime = Date.now();
  let sellersProcessed = 0;

  try {
    // Get all sellers with recent metrics data
    const { data: sellers, error: sellersError } = await supabase
      .from('analytics_daily_metrics')
      .select('seller_id')
      .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

    if (sellersError) throw sellersError;

    const uniqueSellers = [...new Set(sellers.map(s => s.seller_id))];

    for (const sellerId of uniqueSellers) {
      // TODO: Task 22 will implement the full insight generation logic here
      // For now, this skeleton confirms the Vercel Cron infrastructure works
      sellersProcessed++;
    }

    // Clean expired insights
    await supabase
      .from('analytics_insights')
      .delete()
      .lt('expires_at', new Date().toISOString());

    // Log success
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      rows_processed: sellersProcessed,
      status: 'success',
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ success: true, sellersProcessed }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    // Log error
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      status: 'error',
      error_msg: error.message,
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

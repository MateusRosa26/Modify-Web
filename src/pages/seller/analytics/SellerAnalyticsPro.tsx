import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FiDollarSign,
  FiShoppingCart,
  FiPercent,
  FiTag,
  FiEye,
  FiPackage,
  FiHeart,
  FiBarChart2,
  FiUsers,
  FiClock,
  FiGift,
  FiTrendingUp,
  FiSmartphone,
  FiMonitor,
  FiTablet,
  FiRefreshCw,
  FiLink,
  FiSearch,
  FiGrid,
  FiGlobe,
} from 'react-icons/fi';
import { RiInstagramLine } from 'react-icons/ri';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';
import { useDashboardKpis } from '@hooks/dashboard/use-dashboard-kpis';
import { useDashboardChart, type ChartTab } from '@hooks/dashboard/use-dashboard-chart';
import { useDashboardFunnel } from '@hooks/dashboard/use-dashboard-funnel';
import { useDashboardInsights } from '@hooks/dashboard/use-dashboard-insights';
import { useDashboardProducts } from '@hooks/dashboard/use-dashboard-products';
import { useDashboardCustomers } from '@hooks/dashboard/use-dashboard-customers';
import { useDashboardOperations } from '@hooks/dashboard/use-dashboard-operations';
import { useDashboardCoupons } from '@hooks/dashboard/use-dashboard-coupons';
import { useDashboardBehavior } from '@hooks/dashboard/use-dashboard-behavior';
import type { DashboardPeriod } from '@hooks/dashboard/constants';
import { SEGMENT_CAMPAIGN_PRESETS, INSIGHT_CAMPAIGN_PRESETS } from '@hooks/dashboard/constants';
import { CampaignModal } from '@components/seller/CampaignModal';
import type { CampaignPreset } from '../../../types/campaign';
import { KpiCard } from '@components/dashboard/KpiCard';
import { SectionNav } from '@components/dashboard/SectionNav';
import { DashboardSection } from '@components/dashboard/DashboardSection';
import { DashboardChart } from '@components/dashboard/DashboardChart';
import { FunnelVisualization } from '@components/dashboard/FunnelVisualization';
import { InsightCard } from '@components/dashboard/InsightCard';
import { ProductPerformanceTable } from '@components/dashboard/ProductPerformanceTable';
import { CustomerSegmentation } from '@components/dashboard/CustomerSegmentation';
import { StockAlertList } from '@components/dashboard/StockAlertList';
import { CouponPerformance } from '@components/dashboard/CouponPerformance';
import { PeakDaysChart } from '@components/dashboard/PeakDaysChart';
import { useDemoData } from '@hooks/dashboard/use-demo-data';
import { OnboardingChecklist } from '@components/dashboard/OnboardingChecklist';
import { useSellerId } from '@hooks/dashboard/use-seller-id';
import s from './SellerAnalyticsPro.module.css';

const PERIODS: { value: DashboardPeriod; label: string }[] = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '60d', label: '60d' },
  { value: '90d', label: '90d' },
];

const SECTIONS = [
  { id: 'visao-geral', label: 'Visão Geral' },
  { id: 'funil', label: 'Funil' },
  { id: 'insights', label: 'Insights' },
  { id: 'produtos', label: 'Produtos' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'comportamento', label: 'Comportamento' },
  { id: 'operacional', label: 'Operacional' },
  { id: 'cupons', label: 'Cupons' },
];

const TRAFFIC_ICONS: Record<string, React.ReactNode> = {
  instagram: <RiInstagramLine size={14} />,
  'busca modify': <FiSearch size={14} />,
  direto: <FiLink size={14} />,
  google: <FiGlobe size={14} />,
};

function getTrafficIcon(source: string): React.ReactNode {
  return TRAFFIC_ICONS[source.toLowerCase()] || <FiGlobe size={14} />;
}

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `há ${diffDays}d`;
}

export function SellerAnalyticsPro() {
  const [period, setPeriod] = useState<DashboardPeriod>('30d');
  const [activeSection, setActiveSection] = useState('visao-geral');
  const [chartTab, setChartTab] = useState<ChartTab>('product_views');
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [campaignModal, setCampaignModal] = useState<{ open: boolean; preset: CampaignPreset | null }>({ open: false, preset: null });

  const queryClient = useQueryClient();
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch real last aggregation time from job log
  useEffect(() => {
    supabase
      .from('analytics_job_log')
      .select('ran_at')
      .eq('job_name', 'aggregate_daily_metrics')
      .eq('status', 'success')
      .order('ran_at', { ascending: false })
      .limit(1)
      .single()
      .then(({ data }) => {
        if (data?.ran_at) setLastUpdated(new Date(data.ran_at));
      });
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    // Aggregate today's events before refreshing dashboard
    const today = new Date().toISOString().split('T')[0];
    await supabase.rpc('aggregate_daily_metrics', {
      p_start_date: today,
      p_end_date: today,
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-chart'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-funnel'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-products'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-customers'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-behavior'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-operations'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-coupons'] }),
    ]);
    setLastUpdated(new Date());
    setIsRefreshing(false);
  }, [queryClient]);

  // Update relative time display every minute
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  // Demo mode: ?demo in URL, ?demo&insights=all for all insight types
  const [searchParams] = useSearchParams();
  const isDemo = searchParams.has('demo');
  const showAllInsights = searchParams.get('insights') === 'all';
  const demo = useDemoData(chartTab, period);

  // Lazy loading — track which sections have entered the viewport
  const [loadedSections, setLoadedSections] = useState(new Set<string>());

  // Hooks — immediate sections (disabled in demo mode)
  const kpisReal = useDashboardKpis(period);
  const chartReal = useDashboardChart(period, chartTab, compareEnabled);
  const funnelReal = useDashboardFunnel(period);

  // Hooks — lazy sections (disabled in demo mode)
  const insightsReal = useDashboardInsights(period, !isDemo && loadedSections.has('insights'));
  const productsReal = useDashboardProducts(period, !isDemo && loadedSections.has('produtos'));
  const customersReal = useDashboardCustomers(period, !isDemo && loadedSections.has('clientes'));
  const behaviorReal = useDashboardBehavior(period, !isDemo && loadedSections.has('comportamento'));
  const operationsReal = useDashboardOperations(period, !isDemo && loadedSections.has('operacional'));
  const couponsReal = useDashboardCoupons(period, !isDemo && loadedSections.has('cupons'));

  // Use demo or real data
  const kpis = isDemo ? demo.kpis : kpisReal;
  const chart = isDemo ? demo.chart : chartReal;
  const funnel = isDemo ? demo.funnel : funnelReal;
  const insights = isDemo ? demo.insights : insightsReal;
  const products = isDemo ? demo.products : productsReal;
  const customers = isDemo ? demo.customers : customersReal;
  const behavior = isDemo ? demo.behavior : behaviorReal;
  const operations = isDemo ? demo.operations : operationsReal;
  const coupons = isDemo ? demo.coupons : couponsReal;

  // Scroll spy — track which sections are visible, pick the topmost one
  const visibleSections = useRef(new Set<string>());

  const handleScrollSpy = useCallback(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleSections.current.add(entry.target.id);
          } else {
            visibleSections.current.delete(entry.target.id);
          }
        });

        // Pick the first visible section in DOM order
        const topmost = SECTIONS.find(({ id }) => visibleSections.current.has(id));
        if (topmost) {
          setActiveSection(topmost.id);
        }
      },
      { threshold: 0.1, rootMargin: '-140px 0px -40% 0px' }
    );

    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return observer;
  }, []);

  useEffect(() => {
    const observer = handleScrollSpy();
    return () => observer.disconnect();
  }, [handleScrollSpy]);

  // Lazy loading — mark sections as loaded when they enter the viewport (200px ahead)
  useEffect(() => {
    const lazyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setLoadedSections((prev) => new Set(prev).add(entry.target.id));
            lazyObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '200px' }
    );

    // Only observe lazy sections
    const lazySectionIds = ['insights', 'produtos', 'clientes', 'comportamento', 'operacional', 'cupons'];
    lazySectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) lazyObserver.observe(el);
    });

    return () => lazyObserver.disconnect();
  }, []);

  // Chart value formatter
  const formatChartValue = useCallback(
    (value: number) => {
      switch (chartTab) {
        case 'revenue':
          return formatCurrency(value);
        case 'conversion':
          return formatPercentage(value);
        default:
          return formatNumber(value);
      }
    },
    [chartTab]
  );

  const handleInsightCampaign = (insightKey: string) => {
    const presetData = INSIGHT_CAMPAIGN_PRESETS[insightKey];
    if (!presetData) return;
    setCampaignModal({
      open: true,
      preset: { ...presetData, sourceType: 'insight', sourceKey: insightKey },
    });
  };

  const handleSegmentCampaign = (segmentKey: string) => {
    const presetData = SEGMENT_CAMPAIGN_PRESETS[segmentKey];
    if (!presetData) return;
    setCampaignModal({
      open: true,
      preset: { ...presetData, sourceType: 'segment', sourceKey: segmentKey, targetSegmentKeys: [segmentKey] },
    });
  };

  const kpiData = kpis.data;

  const { slug, hasProducts, sellerProfileId } = useSellerId();
  const { data: hasAnySales } = useQuery({
    queryKey: ['seller-has-any-sales', sellerProfileId],
    queryFn: async () => {
      if (!sellerProfileId) return false;
      const { count } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', sellerProfileId)
        .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
        .limit(1);
      return (count ?? 0) > 0;
    },
    enabled: !!sellerProfileId,
    staleTime: Infinity,
  });
  const hasSales = hasAnySales ?? false;
  const showOnboarding = !isDemo && hasProducts !== null && (!hasProducts || !hasSales);
  const storeUrl = slug ? `https://www.modifybr.com.br/loja/${slug}` : '';

  return (
    <div className={s.page}>
      {/* Header */}
      <header className={s.header}>
        <div className={s.headerLeft}>
          <h1 className={s.headerTitle}>Dashboard</h1>
          <p className={s.headerSubtitle}>Acompanhe o desempenho da sua marca</p>
        </div>
        <div className={s.headerControls}>
          <div className={s.freshness}>
            <span className={s.freshnessText}>
              Atualizado {lastUpdated ? formatRelativeTime(lastUpdated) : '...'}
            </span>
            <button
              type="button"
              className={`${s.refreshBtn} ${isRefreshing ? s.refreshing : ''}`}
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Atualizar dados"
            >
              <FiRefreshCw size={14} />
            </button>
          </div>
          <div className={s.periodSelector}>
            {PERIODS.map((p) => (
              <button
                key={p.value}
                className={`${s.periodBtn} ${period === p.value ? s.periodBtnActive : ''}`}
                onClick={() => setPeriod(p.value)}
                type="button"
                aria-pressed={period === p.value}
              >
                {p.label}
              </button>
            ))}
          </div>
          {/* TODO: Exportar será implementado na v2 */}
        </div>
      </header>

      {/* Section Nav */}
      <SectionNav
        sections={SECTIONS}
        activeSection={activeSection}
        onSectionClick={setActiveSection}
      />

      {/* Dashboard Body */}
      <div className={s.body}>
        {showOnboarding && (
          <OnboardingChecklist
            hasProducts={hasProducts ?? false}
            storeUrl={storeUrl}
            hasSales={hasSales}
          />
        )}

        {/* Visão Geral */}
        <DashboardSection
          id="visao-geral"
          title="Visão Geral"
          subtitle="Métricas principais do período selecionado"
          isLoading={kpis.isLoading}
          error={kpis.isError}
        >
          {/* Primary KPIs */}
          <div className={s.kpiGrid}>
            <KpiCard
              icon={<FiDollarSign />}
              label="Receita"
              value={formatCurrency(kpiData?.revenue)}
              trend={kpiData ? { value: kpiData.revenueChange, label: 'vs período ant.' } : undefined}
              sparklineData={kpiData?.revenueSeries}
              sparklineColor="#e6a57e"
              tooltip="Soma do valor total dos pedidos confirmados no período"
            />
            <KpiCard
              icon={<FiShoppingCart />}
              label="Vendas"
              value={formatNumber(kpiData?.sales)}
              trend={kpiData ? { value: kpiData.salesChange, label: 'vs período ant.' } : undefined}
              sparklineData={kpiData?.salesSeries}
              sparklineColor="#c28358"
              tooltip="Quantidade de pedidos com pagamento confirmado"
            />
            <KpiCard
              icon={<FiPercent />}
              label="Taxa de Conversão"
              value={formatPercentage(kpiData?.conversionRate)}
              trend={kpiData ? { value: kpiData.conversionChange } : undefined}
              sparklineData={kpiData?.conversionSeries}
              sparklineColor="#a67245"
              tooltip="Pedidos ÷ visitas à loja × 100"
            />
            <KpiCard
              icon={<FiTag />}
              label="Ticket Médio"
              value={formatCurrency(kpiData?.avgTicket)}
              trend={kpiData ? { value: kpiData.avgTicketChange } : undefined}
              sparklineData={kpiData?.avgTicketSeries}
              sparklineColor="#d4946b"
              tooltip="Receita total ÷ número de vendas"
            />
          </div>

          {/* Main Chart */}
          <DashboardChart
            currentSeries={chart.data?.currentSeries || []}
            previousSeries={chart.data?.previousSeries}
            activeTab={chartTab}
            onTabChange={(tab) => setChartTab(tab as ChartTab)}
            compareEnabled={compareEnabled}
            onCompareToggle={() => setCompareEnabled((prev) => !prev)}
            isLoading={chart.isLoading}
            formatValue={formatChartValue}
          />

          {/* Secondary KPIs */}
          <div className={`${s.kpiGrid} ${s.kpiGridSecondary}`}>
            <KpiCard
              icon={<FiGrid />}
              label="Impressões"
              value={formatNumber(kpiData?.impressions)}
              trend={kpiData ? { value: kpiData.impressionsChange } : undefined}
              tooltip="Vezes que seus produtos apareceram na tela de alguém"
            />
            <KpiCard
              icon={<FiEye />}
              label="Visitas à Loja"
              value={formatNumber(kpiData?.storeViews)}
              trend={kpiData ? { value: kpiData.storeViewsChange } : undefined}
              tooltip="Visualizações da página da sua loja"
            />
            <KpiCard
              icon={<FiPackage />}
              label="Visitas a Produtos"
              value={formatNumber(kpiData?.productViews)}
              trend={kpiData ? { value: kpiData.productViewsChange } : undefined}
              tooltip="Visualizações de páginas de produtos individuais"
            />
            <KpiCard
              icon={<FiShoppingCart />}
              label="Adições ao Carrinho"
              value={formatNumber(kpiData?.cartAdds)}
              trend={kpiData ? { value: kpiData.cartAddsChange } : undefined}
              tooltip="Vezes que seus produtos foram adicionados ao carrinho"
            />
            <KpiCard
              icon={<FiHeart />}
              label="Favoritos"
              value={formatNumber(kpiData?.favorites)}
              tooltip="Total de vezes que seus produtos foram favoritados"
            />
          </div>
        </DashboardSection>

        {/* Funil de Vendas */}
        <DashboardSection
          id="funil"
          title="Funil de Vendas"
          subtitle="Jornada do cliente da visita até a compra"
          tooltip="Acompanhe como os visitantes avançam pelo processo de compra"
          isLoading={funnel.isLoading}
          error={funnel.isError}
          isEmpty={!funnel.data?.stages.length}
          emptyIcon={<FiBarChart2 />}
          emptyTitle="Sem dados de funil"
          emptyText="Dados aparecerão quando sua loja receber visitas"
        >
          {funnel.data && (
            <FunnelVisualization stages={funnel.data.stages} rates={funnel.data.rates} />
          )}
        </DashboardSection>

        {/* Produtos */}
        <DashboardSection
          id="produtos"
          title="Performance de Produtos"
          subtitle="Ranking e análise detalhada dos seus produtos"
          isLoading={products.isLoading}
          error={products.isError}
          isEmpty={!products.data?.products.length}
          emptyIcon={<FiPackage />}
          emptyTitle="Sem dados de produtos"
          emptyText="Dados aparecerão quando você tiver produtos ativos com atividade"
        >
          {products.data && (
            <ProductPerformanceTable data={products.data} />
          )}
        </DashboardSection>

        {/* Insights */}
        <DashboardSection
          id="insights"
          title={showAllInsights ? 'Todos os Insights (24 tipos)' : 'Insights da Semana'}
          subtitle={showAllInsights ? 'Preview de todos os tipos de insight disponíveis no sistema' : 'Recomendações baseadas nos seus dados'}
          isLoading={insights.isLoading}
          error={insights.isError}
          isEmpty={!insights.data?.length}
          emptyIcon={<FiTrendingUp />}
          emptyTitle="Nenhum insight no momento"
          emptyText="Insights serão gerados automaticamente conforme sua loja recebe atividade"
        >
          {insights.data && insights.data.length > 0 && (
            <div className={s.insightsGrid}>
              {insights.data.map((insight) => (
                <InsightCard
                  key={insight.id}
                  insight={insight}
                  onResolve={insights.resolveInsight}
                  onCampaignAction={handleInsightCampaign}
                />
              ))}
            </div>
          )}
        </DashboardSection>

        {/* Clientes */}
        <DashboardSection
          id="clientes"
          title="Clientes"
          subtitle="Segmentação e comportamento da sua base"
          tooltip="Classificação dos clientes por recência e frequência de compra"
          isLoading={customers.isLoading}
          error={customers.isError}
          isEmpty={!customers.data?.totalCustomers}
          emptyIcon={<FiUsers />}
          emptyTitle="Sem dados de clientes"
          emptyText="Dados aparecerão quando sua loja tiver vendas confirmadas"
        >
          {customers.data && (
            <CustomerSegmentation data={customers.data} onCampaignAction={handleSegmentCampaign} />
          )}
        </DashboardSection>

        {/* Comportamento */}
        <DashboardSection
          id="comportamento"
          title="Comportamento"
          subtitle="Como e quando seus clientes interagem"
          isLoading={loadedSections.has('comportamento') && behavior.isLoading}
          error={behavior.isError}
          isEmpty={behavior.data && behavior.data.peakDays.every((d) => d.count === 0)}
          emptyIcon={<FiClock />}
          emptyTitle="Sem dados de comportamento"
          emptyText="Dados aparecerão conforme sua loja recebe visitas"
          headerRight={
            behavior.data?.hasVisitorData ? (
              <div className={s.visitorsHeader}>
                <span className={s.vhStat}>
                  <span className={s.vhDot} style={{ background: '#e6a57e' }} />
                  Novos <span className={s.vhNum}>{behavior.data.visitorData.newVisitors.toLocaleString('pt-BR')}</span>
                  <span className={s.vhPct}>({behavior.data.visitorData.newPct.toFixed(0)}%)</span>
                </span>
                <span className={s.vhSep}>|</span>
                <span className={s.vhStat}>
                  <span className={s.vhDot} style={{ background: '#7FBFE6' }} />
                  Recorrentes <span className={s.vhNum}>{behavior.data.visitorData.returning.toLocaleString('pt-BR')}</span>
                  <span className={s.vhPct}>({behavior.data.visitorData.returningPct.toFixed(0)}%)</span>
                </span>
              </div>
            ) : undefined
          }
        >
          {behavior.data && (
            <>
              <PeakDaysChart peakDays={behavior.data.peakDays} />

              {/* Dispositivos */}
              {behavior.data.hasDeviceData && (
                <div className={s.behaviorSubsection}>
                  <h3 className={s.subsectionTitle}>Dispositivos</h3>
                  <div className={s.deviceBars}>
                    <div className={s.deviceBarRow}>
                      <span className={s.deviceBarIcon}><FiSmartphone size={20} color="#c28358" /></span>
                      <span className={s.deviceBarName}>Mobile</span>
                      <div className={s.deviceBarTrack}>
                        <div className={s.deviceBarFill} style={{ width: `${behavior.data.deviceData.mobile.toFixed(0)}%`, background: '#e6a57e' }} />
                      </div>
                      <span className={s.deviceBarPct}>{behavior.data.deviceData.mobile.toFixed(0)}%</span>
                    </div>
                    <div className={s.deviceBarRow}>
                      <span className={s.deviceBarIcon}><FiMonitor size={20} color="#a67245" /></span>
                      <span className={s.deviceBarName}>Desktop</span>
                      <div className={s.deviceBarTrack}>
                        <div className={s.deviceBarFill} style={{ width: `${behavior.data.deviceData.desktop.toFixed(0)}%`, background: '#c28358' }} />
                      </div>
                      <span className={s.deviceBarPct}>{behavior.data.deviceData.desktop.toFixed(0)}%</span>
                    </div>
                    <div className={s.deviceBarRow}>
                      <span className={s.deviceBarIcon}><FiTablet size={20} color="#d4b59e" /></span>
                      <span className={s.deviceBarName}>Tablet</span>
                      <div className={s.deviceBarTrack}>
                        <div className={s.deviceBarFill} style={{ width: `${behavior.data.deviceData.tablet.toFixed(0)}%`, background: '#d4b59e' }} />
                      </div>
                      <span className={s.deviceBarPct}>{behavior.data.deviceData.tablet.toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Origem do Tráfego */}
              {behavior.data.hasTrafficData && (
                <div className={s.behaviorSubsection}>
                  <h3 className={s.subsectionTitle}>Origem do Tráfego</h3>
                  {behavior.data.trafficData.map((source, i) => (
                    <div key={source.source} className={s.trafficRow}>
                      <span className={s.trafficIcon}>{getTrafficIcon(source.source)}</span>
                      <span className={s.trafficLabel}>{source.source}</span>
                      <div className={s.trafficBarBg}>
                        <div
                          className={s.trafficBarFill}
                          style={{
                            width: `${source.percentage}%`,
                            background: `rgba(230, 165, 126, ${Math.max(0.2, 1 - i * 0.2)})`,
                          }}
                        />
                      </div>
                      <span className={s.trafficPct}>{source.percentage.toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </DashboardSection>

        {/* Operacional */}
        <DashboardSection
          id="operacional"
          title="Métricas Operacionais"
          subtitle="Estoque, avaliações e logística"
          isLoading={loadedSections.has('operacional') && operations.isLoading}
          error={operations.isError}
        >
          {operations.data && (
            <>
              <div className={s.miniKpiGrid}>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Avaliação Média</span>
                  <span className={s.miniKpiValue}>
                    {operations.data.avgRating > 0 ? operations.data.avgRating.toFixed(1) : '—'}
                  </span>
                  <span className={s.miniKpiSub}>últimos 90 dias</span>
                </div>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Cancelamentos</span>
                  <span className={s.miniKpiValue}>{operations.data.cancelCount}</span>
                  <span className={s.miniKpiSub}>{operations.data.cancelRate.toFixed(1)}% dos pedidos</span>
                </div>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Produtos Ativos</span>
                  <span className={s.miniKpiValue}>{operations.data.activeProducts}</span>
                </div>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Estoque Total</span>
                  <span className={s.miniKpiValue}>{operations.data.totalStock.toLocaleString('pt-BR')}</span>
                  <span className={s.miniKpiSub}>unidades</span>
                </div>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Valor em Estoque</span>
                  <span className={s.miniKpiValue}>{formatCurrency(operations.data.stockValue)}</span>
                  <span className={s.miniKpiSub}>estimado</span>
                </div>
                <div className={s.miniKpi}>
                  <span className={s.miniKpiLabel}>Aguardando Envio</span>
                  <span className={s.miniKpiValue}>{operations.data.awaitingShipment}</span>
                  <span className={s.miniKpiSub}>pedidos</span>
                </div>
              </div>
              <StockAlertList alerts={operations.data.stockAlerts} />
            </>
          )}
        </DashboardSection>

        {/* Cupons */}
        <DashboardSection
          id="cupons"
          title="Cupons & Promoções"
          subtitle="Performance dos seus cupons de desconto"
          isLoading={loadedSections.has('cupons') && coupons.isLoading}
          error={coupons.isError}
          isEmpty={coupons.data && coupons.data.coupons.length === 0}
          emptyIcon={<FiGift />}
          emptyTitle="Nenhum cupom ativo"
          emptyText="Crie cupons de desconto para atrair mais clientes"
        >
          {coupons.data && (coupons.data.coupons.length > 0 || coupons.data.campaigns.length > 0) && (
            <CouponPerformance coupons={coupons.data.coupons} campaigns={coupons.data.campaigns} />
          )}
        </DashboardSection>
      </div>

      <CampaignModal
        open={campaignModal.open}
        preset={campaignModal.preset}
        onClose={() => setCampaignModal({ open: false, preset: null })}
      />
    </div>
  );
}

# Behavior Section Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Comportamento section of SellerAnalyticsPro with improved peak days visualization, device bars, traffic icons with opacity, visitors new/returning in the section header, and first_visit tracking.

**Architecture:** Modify existing components (PeakDaysChart, DashboardSection) and hook (use-dashboard-behavior). Add `headerRight` prop to DashboardSection for visitor stats. Add `is_first_visit` localStorage flag in analytics tracking. Update inline rendering in SellerAnalyticsPro for devices (bars) and traffic (icons + opacity).

**Tech Stack:** React 19, TypeScript, CSS Modules, react-icons/fi, Supabase analytics_events (JSONB event_data)

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `src/components/dashboard/DashboardSection.tsx` | Add `headerRight` prop |
| Modify | `src/components/dashboard/DashboardSection.module.css` | Style header with flex + right slot |
| Modify | `src/components/dashboard/PeakDaysChart.tsx` | Wider color range, badge "Pico", tooltip |
| Modify | `src/components/dashboard/PeakDaysChart.module.css` | Badge + tooltip styles |
| Modify | `src/utils/collect/init.ts` | Add `is_first_visit` to enrichment |
| Modify | `src/hooks/dashboard/use-dashboard-behavior.ts` | Add visitor data (new vs returning) |
| Modify | `src/hooks/dashboard/use-demo-data.ts` | Add visitor demo data |
| Modify | `src/pages/seller/analytics/SellerAnalyticsPro.tsx` | Rewrite behavior section rendering |
| Modify | `src/pages/seller/analytics/SellerAnalyticsPro.module.css` | Replace device grid with bars, update traffic styles |

---

### Task 1: Add `headerRight` prop to DashboardSection

**Files:**
- Modify: `src/components/dashboard/DashboardSection.tsx`
- Modify: `src/components/dashboard/DashboardSection.module.css`

- [ ] **Step 1: Add `headerRight` prop to DashboardSectionProps**

In `src/components/dashboard/DashboardSection.tsx`, add the prop and render it:

```tsx
// Add to DashboardSectionProps interface:
headerRight?: React.ReactNode;

// In the JSX, change the header div:
<div className={styles.header}>
  <div>
    <h2 className={styles.title}>
      {title}
      {tooltip && (
        <Tooltip text={tooltip}>
          <span className={styles.infoTip}>?</span>
        </Tooltip>
      )}
    </h2>
    {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
  </div>
  {headerRight && <div className={styles.headerRight}>{headerRight}</div>}
</div>
```

- [ ] **Step 2: Add headerRight styles**

In `src/components/dashboard/DashboardSection.module.css`, update `.header` and add `.headerRight`:

```css
.header {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.headerRight {
  flex-shrink: 0;
  margin-left: 16px;
}
```

- [ ] **Step 3: Verify no regressions**

Run: `npx tsc --noEmit`
Expected: No errors. The prop is optional so existing usages are unaffected.

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/DashboardSection.tsx src/components/dashboard/DashboardSection.module.css
git commit -m "feat(dashboard): add headerRight prop to DashboardSection"
```

---

### Task 2: Upgrade PeakDaysChart (color range + badge + tooltip)

**Files:**
- Modify: `src/components/dashboard/PeakDaysChart.tsx`
- Modify: `src/components/dashboard/PeakDaysChart.module.css`

- [ ] **Step 1: Update color interpolation and add badge + tooltip**

Replace the full content of `src/components/dashboard/PeakDaysChart.tsx`:

```tsx
import type { PeakDay } from '@hooks/dashboard/use-dashboard-behavior';
import styles from './PeakDaysChart.module.css';

interface PeakDaysChartProps {
  peakDays: PeakDay[];
}

function interpolateColor(ratio: number): string {
  // From warm white #fefaf7 to strong peach #c28358
  const r1 = 0xfe, g1 = 0xfa, b1 = 0xf7;
  const r2 = 0xc2, g2 = 0x83, b2 = 0x58;
  const r = Math.round(r1 + (r2 - r1) * ratio);
  const g = Math.round(g1 + (g2 - g1) * ratio);
  const b = Math.round(b1 + (b2 - b1) * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

export function PeakDaysChart({ peakDays }: PeakDaysChartProps) {
  const maxCount = Math.max(...peakDays.map((d) => d.count), 1);
  const avgCount = peakDays.reduce((sum, d) => sum + d.count, 0) / (peakDays.length || 1);

  return (
    <div className={styles.grid}>
      {peakDays.map((day) => {
        const ratio = day.count / maxCount;
        const isMax = day.count === maxCount && maxCount > 0;
        const diffPct = avgCount > 0 ? ((day.count - avgCount) / avgCount) * 100 : 0;
        const sign = diffPct >= 0 ? '+' : '';

        return (
          <div
            key={day.day}
            className={styles.day}
            style={{
              backgroundColor: interpolateColor(ratio),
              boxShadow: isMax ? '0 2px 8px rgba(194, 131, 88, 0.3)' : undefined,
            }}
          >
            {isMax && <span className={styles.peakBadge}>Pico</span>}
            <span className={styles.tooltip}>
              {day.day}: {day.count.toLocaleString('pt-BR')} visitas ({sign}{diffPct.toFixed(0)}% da média)
            </span>
            <span className={styles.dayLabel} style={{ color: isMax ? '#fff' : '#525252' }}>
              {day.day}
            </span>
            <span className={styles.dayValue} style={{ color: isMax ? '#fff' : '#171717' }}>
              {day.count.toLocaleString('pt-BR')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Add badge and tooltip styles**

In `src/components/dashboard/PeakDaysChart.module.css`, add after `.dayValue` block (before the `@media` queries):

```css
/* Add position: relative to the EXISTING .day rule (merge into it, don't duplicate) */

.peakBadge {
  position: absolute;
  top: -6px;
  right: -6px;
  background: #c28358;
  color: #fff;
  font-size: 8px;
  font-weight: 700;
  padding: 2px 5px;
  border-radius: 6px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  box-shadow: 0 2px 6px rgba(194, 131, 88, 0.4);
}

.tooltip {
  display: none;
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: #171717;
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  padding: 6px 10px;
  border-radius: 6px;
  white-space: nowrap;
  z-index: 10;
}

.tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: #171717;
}

.day:hover .tooltip {
  display: block;
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/PeakDaysChart.tsx src/components/dashboard/PeakDaysChart.module.css
git commit -m "feat(dashboard): improve PeakDaysChart with wider color range, peak badge, and tooltip"
```

---

### Task 3: Add `is_first_visit` tracking to analytics enrichment

**Files:**
- Modify: `src/utils/collect/init.ts`

- [ ] **Step 1: Add first-visit detection**

In `src/utils/collect/init.ts`, add a constant after the imports and add a module-level variable:

```ts
const VISITOR_KEY = 'modify_visitor_id';
let isFirstVisit = false;
```

Then replace the full `initAnalytics()` and `getAnalyticsEnrichment()` functions:

```ts
let isFirstVisit = false;

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;

  // 1. Generate/recover session ID
  getSessionId();

  // 2. Detect first visit (persistent visitor ID in localStorage)
  if (!localStorage.getItem(VISITOR_KEY)) {
    localStorage.setItem(VISITOR_KEY, crypto.randomUUID());
    isFirstVisit = true;
  }

  // 3. Capture UTM params from URL
  captureUtmParams();

  // 4. Detect device info (cache it)
  cachedDeviceInfo = getDeviceInfo();

  // 5. Start flush timer for event queue
  startFlushTimer();
}

export function getAnalyticsEnrichment(): Record<string, unknown> {
  const device = cachedDeviceInfo || getDeviceInfo();
  const utm = getUtmData();

  return {
    session_id: getSessionId(),
    device_type: device.device_type,
    browser: device.browser,
    os: device.os,
    screen_size: device.screen_size,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
    is_first_visit: isFirstVisit,
    ...utm,
  };
}
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/utils/collect/init.ts
git commit -m "feat(tracking): add is_first_visit flag via persistent localStorage visitor ID"
```

---

### Task 4: Update behavior hook with visitor data

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-behavior.ts`

- [ ] **Step 1: Add visitor fields to DashboardBehavior interface**

Add to the `DashboardBehavior` interface:

```ts
export interface DashboardBehavior {
  peakDays: PeakDay[];
  hasDeviceData: boolean;
  deviceData: { mobile: number; desktop: number; tablet: number };
  hasTrafficData: boolean;
  trafficData: { source: string; percentage: number }[];
  hasVisitorData: boolean;
  visitorData: { newVisitors: number; returning: number; newPct: number; returningPct: number };
}
```

- [ ] **Step 2: Add visitor aggregation to queryFn**

In the `queryFn`, add visitor counting variables alongside the existing ones (after the `trafficCounts` declaration):

```ts
      let hasVisitorData = false;
      let newVisitorCount = 0;
      let returningVisitorCount = 0;
      const countedSessions = new Set<string>();
```

Inside the `forEach` loop, add after the traffic source block:

```ts
        // Count unique sessions as new or returning
        const sessionId = eventData?.session_id as string | undefined;
        const isFirst = eventData?.is_first_visit as boolean | undefined;
        if (sessionId && isFirst !== undefined && !countedSessions.has(sessionId)) {
          countedSessions.add(sessionId);
          hasVisitorData = true;
          if (isFirst) newVisitorCount++;
          else returningVisitorCount++;
        }
```

In the return statement, add:

```ts
      const totalVisitors = newVisitorCount + returningVisitorCount;
      const visitorData = {
        newVisitors: newVisitorCount,
        returning: returningVisitorCount,
        newPct: totalVisitors > 0 ? (newVisitorCount / totalVisitors) * 100 : 0,
        returningPct: totalVisitors > 0 ? (returningVisitorCount / totalVisitors) * 100 : 0,
      };

      return { peakDays, hasDeviceData, deviceData, hasTrafficData, trafficData, hasVisitorData, visitorData };
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-behavior.ts
git commit -m "feat(dashboard): add new vs returning visitor aggregation to behavior hook"
```

---

### Task 5: Update demo data with visitor fields

**Files:**
- Modify: `src/hooks/dashboard/use-demo-data.ts`

- [ ] **Step 1: Add visitor data to demoBehavior**

In `src/hooks/dashboard/use-demo-data.ts`, find the `demoBehavior` object (around line 519) and add the visitor fields:

```ts
const demoBehavior: DashboardBehavior = {
  peakDays: demoPeakDays,
  hasDeviceData: true,
  deviceData: { mobile: 68, desktop: 28, tablet: 4 },
  hasTrafficData: true,
  trafficData: [
    { source: 'Instagram', percentage: 45 },
    { source: 'Busca Modify', percentage: 25 },
    { source: 'Direto', percentage: 18 },
    { source: 'Google', percentage: 12 },
  ],
  hasVisitorData: true,
  visitorData: { newVisitors: 847, returning: 475, newPct: 64, returningPct: 36 },
};
```

- [ ] **Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-demo-data.ts
git commit -m "feat(dashboard): add visitor demo data to behavior section"
```

---

### Task 6: Rewrite behavior section in SellerAnalyticsPro

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css`

- [ ] **Step 1: Add visitor header imports and helper**

In `src/pages/seller/analytics/SellerAnalyticsPro.tsx`, the icons `FiSmartphone`, `FiMonitor`, `FiTablet` are already imported (line 15-16). Add these additional icons to the existing import from `react-icons/fi`:

```ts
import { FiLink, FiSearch, FiGlobe } from 'react-icons/fi';
```

Note: `FiInstagram` doesn't exist in react-icons/fi. Use `RiInstagramLine` from react-icons/ri instead:

```ts
import { RiInstagramLine } from 'react-icons/ri';
```

Add a traffic icon map after the `SECTIONS` array:

```tsx
const TRAFFIC_ICONS: Record<string, React.ReactNode> = {
  instagram: <RiInstagramLine size={14} />,
  'busca modify': <FiSearch size={14} />,
  direto: <FiLink size={14} />,
  google: <FiGlobe size={14} />,
};

function getTrafficIcon(source: string): React.ReactNode {
  return TRAFFIC_ICONS[source.toLowerCase()] || <FiGlobe size={14} />;
}
```

- [ ] **Step 2: Replace the Comportamento section JSX (lines 472-535)**

Replace the entire `{/* Comportamento */}` block with:

```tsx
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
```

- [ ] **Step 3: Update CSS — replace device and traffic styles**

In `src/pages/seller/analytics/SellerAnalyticsPro.module.css`, find the `/* Behavior Subsections */` block (around line 193) and replace everything from `.behaviorSubsection` through `.trafficPct` (lines 193-267) with:

```css
/* Behavior Subsections (Dispositivos, Tráfego) */
.behaviorSubsection {
  margin-top: 20px;
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  border: 1px solid #e5e7eb;
}

.subsectionTitle {
  font-size: 14px;
  font-weight: 600;
  color: #171717;
  margin: 0 0 12px;
}

/* Visitors in header */
.visitorsHeader {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #737373;
  margin-top: 4px;
}

.vhStat {
  display: flex;
  align-items: center;
  gap: 5px;
}

.vhDot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-block;
}

.vhNum {
  font-weight: 700;
  color: #525252;
}

.vhPct {
  color: #a3a3a3;
}

.vhSep {
  color: #d4d4d4;
}

/* Device Bars */
.deviceBars {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0;
}

.deviceBarRow {
  display: flex;
  align-items: center;
  gap: 12px;
}

.deviceBarIcon {
  flex: 0 0 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.deviceBarName {
  flex: 0 0 60px;
  font-size: 12px;
  color: #525252;
}

.deviceBarTrack {
  flex: 1;
  height: 8px;
  background: #f3f4f6;
  border-radius: 4px;
  overflow: hidden;
}

.deviceBarFill {
  height: 100%;
  border-radius: 4px;
}

.deviceBarPct {
  flex: 0 0 36px;
  font-size: 13px;
  font-weight: 700;
  color: #171717;
  text-align: right;
}

/* Traffic Rows */
.trafficRow {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.trafficIcon {
  flex: 0 0 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a3a3a3;
}

.trafficLabel {
  flex: 0 0 90px;
  font-size: 12px;
  color: #525252;
}

.trafficBarBg {
  flex: 1;
  height: 8px;
  background: #f3f4f6;
  border-radius: 4px;
  overflow: hidden;
}

.trafficBarFill {
  height: 100%;
  border-radius: 4px;
}

.trafficPct {
  font-size: 12px;
  font-weight: 600;
  width: 36px;
  text-align: right;
  color: #171717;
}
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx src/pages/seller/analytics/SellerAnalyticsPro.module.css
git commit -m "feat(dashboard): redesign behavior section with device bars, traffic icons, and visitor stats in header"
```

---

### Task 7: Verify and clean up

- [ ] **Step 1: Run full build**

Run: `npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 2: Run linter**

Run: `npm run lint`
Expected: No new lint errors.

- [ ] **Step 3: Remove unused imports**

In `src/pages/seller/analytics/SellerAnalyticsPro.tsx`, check if `FiSmartphone`, `FiMonitor`, `FiTablet` are still needed (they are — used in device bars). Remove any imports that are no longer referenced.

- [ ] **Step 4: Delete mockup file**

```bash
rm mockup-comportamento.html
git add mockup-comportamento.html
```

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore(dashboard): clean up unused imports and remove mockup file"
```

---

### Task 8: Visual checkpoint

- [ ] **Step 1: Start dev server and verify visually**

Run: `npm run dev`

Open the seller dashboard analytics page and verify:
1. Peak days show warm gradient (white → peach), "Pico" badge on highest day, tooltip on hover
2. Visitors "Novos" and "Recorrentes" display in the header right of the Comportamento section
3. Devices show as icon + name + progress bar + percentage
4. Traffic shows icon + name + opacity-decreasing bar + percentage
5. All sections remain responsive on mobile

- [ ] **Step 2: Test with demo data toggle**

Verify the demo data mode shows all subsections correctly with the mock values.

---

## Rollback notes

**Original traffic colors** (in case user wants to revert traffic style):
```tsx
style={{
  background: `linear-gradient(90deg, ${['#e6a57e', '#c28358', '#a67245', '#8a6132', '#d4b59e'][i % 5]}, ${['#e6a57e60', '#c2835860', '#a6724560', '#8a613260', '#d4b59e60'][i % 5]})`,
}}
```

**Original device grid** was three centered `deviceItem` divs with icon + large percentage + label text. CSS classes: `.deviceGrid`, `.deviceItem`, `.deviceValue`, `.deviceLabel`.

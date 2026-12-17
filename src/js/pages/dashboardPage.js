import {
  GLEC_FACTORS,
  calculateUncertaintyRange,
  formatDisplayDate,
} from '../emissions.js';
import { downloadTraceableReportPdf } from '../pdfReport.js';
import {
  getState,
  navigate,
  selectShipmentForSimulator,
  toast,
} from '../store.js';
import {
  bindSegmented,
  deltaHtml,
  equaliserHtml,
  esc,
  gaugeHtml,
  icon,
  infoDotHtml,
  miniBarsHtml,
  miniRingHtml,
  miniSparkHtml,
  openSheet,
  runCountUps,
  segmentedHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const MONTHS = [
  { key: '2026-07', label: 'Jul', full: 'Jul 2026' },
  { key: '2026-08', label: 'Aug', full: 'Aug 2026' },
  { key: '2026-09', label: 'Sep', full: 'Sep 2026' },
  { key: '2026-10', label: 'Oct', full: 'Oct 2026' },
  { key: '2026-11', label: 'Nov', full: 'Nov 2026' },
  { key: '2026-12', label: 'Dec', full: 'Dec 2026' },
];

const HEAT_MODES = ['Heavy Truck', 'Light Truck', 'Rail Freight', 'Sea Freight'];

export function renderDashboardPage(container) {
  let scope = 'all';
  let activeMonthIdx = MONTHS.length - 1;
  let pinnedMonthIdx = MONTHS.length - 1;
  let donutFocus = -1;

  mountWorkspaceShell(container, {
    activeRoute: 'dashboard',
    title: 'Carbon Dashboard',
    renderContent: (contentEl) => {
      function computeStats() {
        const { shipments } = getState();
        const scopedShipments =
          scope === 'all' ? shipments : shipments.filter((s) => s.dataSource === scope);

        const totalCo2e = scopedShipments.reduce((acc, s) => acc + s.co2eKg, 0);
        const totalTons = scopedShipments.reduce((acc, s) => acc + s.weightTons, 0);
        const aiCount = shipments.filter((s) => s.dataSource === 'AI-Extracted').length;
        const aiPct = shipments.length > 0 ? Math.round((aiCount / shipments.length) * 100) : 0;

        const monthlyTotals = MONTHS.map((m) => {
          const items = scopedShipments.filter((s) => s.date.startsWith(m.key));
          const sum = items.reduce((acc, s) => acc + s.co2eKg, 0);
          return { ...m, value: Number(sum.toFixed(1)), count: items.length };
        });

        const maxRaw = Math.max(...monthlyTotals.map((m) => m.value), 120);
        const chartMax = Math.ceil((maxRaw * 1.15) / 50) * 50;
        const avgMonth =
          monthlyTotals.reduce((acc, m) => acc + m.value, 0) / monthlyTotals.length;

        const roadSum = scopedShipments
          .filter((s) => s.transportMode === 'Truck')
          .reduce((acc, s) => acc + s.co2eKg, 0);
        const railSum = scopedShipments
          .filter((s) => s.transportMode === 'Train')
          .reduce((acc, s) => acc + s.co2eKg, 0);
        const seaSum = scopedShipments
          .filter((s) => s.transportMode === 'Ship' || s.transportMode === 'Plane')
          .reduce((acc, s) => acc + s.co2eKg, 0);

        const modeTotal = roadSum + railSum + seaSum || 1;
        const roadPct = Math.round((roadSum / modeTotal) * 100);
        const railPct = Math.round((railSum / modeTotal) * 100);
        const parts = [
          { label: 'Road (Truck)', value: Number(roadSum.toFixed(1)), pct: roadPct },
          { label: 'Rail Freight', value: Number(railSum.toFixed(1)), pct: railPct },
          { label: 'Sea & Air', value: Number(seaSum.toFixed(1)), pct: Math.max(0, 100 - roadPct - railPct) },
        ];

        const heatMatrix = HEAT_MODES.map((vt) =>
          MONTHS.map((m) => {
            const sum = scopedShipments
              .filter((s) => s.vehicleType === vt && s.date.startsWith(m.key))
              .reduce((acc, s) => acc + s.co2eKg, 0);
            return Number(sum.toFixed(1));
          })
        );
        const maxHeat = Math.max(...heatMatrix.flat(), 1);

        return {
          shipments,
          scopedShipments,
          totalCo2e,
          totalTons,
          shipmentCount: scopedShipments.length,
          aiPct,
          monthlyTotals,
          chartMax,
          avgMonth,
          parts,
          modeTotal,
          heatMatrix,
          maxHeat,
          last3: monthlyTotals.slice(-3).map((m) => m.value),
          latestMonthVal: monthlyTotals[monthlyTotals.length - 1]?.value ?? 0,
        };
      }

      function openShipmentSheet(s) {
        const { organization, verifiedReports } = getState();
        const range = calculateUncertaintyRange(s.co2eKg);
        openSheet({
          title: `${s.id} · ${s.supplier}`,
          bodyHtml: `
            <div class="cb-well grid gap-2 rounded-[16px] p-4">
              <div class="flex items-center justify-between">
                <span class="cb-faint text-xs font-semibold uppercase tracking-wider">GLEC v3 Footprint (±12%)</span>
                <span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold" style="background:${s.verification === 'Verified' ? 'var(--cb-up-soft)' : 'var(--cb-warn-soft)'};color:${s.verification === 'Verified' ? 'var(--cb-up)' : 'var(--cb-warn)'}">${esc(s.verification)}</span>
              </div>
              <p class="text-[28px] font-bold tracking-[-0.03em]">${s.co2eKg.toFixed(1)} kg CO₂e</p>
              <p class="cb-muted text-xs">Uncertainty band: ${range.min.toFixed(1)} – ${range.max.toFixed(1)} kg CO₂e</p>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="cb-well rounded-[14px] p-3.5">
                <h3 class="cb-faint mb-1 text-xs font-semibold">Route</h3>
                <p class="text-[13px] font-semibold">${esc(s.origin)} → ${esc(s.destination)}</p>
                <small class="cb-muted text-xs">${s.distanceKm} km via OSRM</small>
              </div>
              <div class="cb-well rounded-[14px] p-3.5">
                <h3 class="cb-faint mb-1 text-xs font-semibold">Load &amp; Cost</h3>
                <p class="text-[13px] font-semibold">${s.weightTons.toFixed(1)} tons · ${esc(s.vehicleType)}</p>
                <small class="cb-muted text-xs">₹${s.costInr.toLocaleString('en-IN')}</small>
              </div>
            </div>
            <div class="border-t border-[var(--cb-line)] pt-4">
              <h3 class="mb-2 text-sm font-semibold flex items-center gap-1.5">${icon('truck', 15)}Deterministic Formula Audit</h3>
              <div class="cb-well rounded-[14px] p-3.5 font-mono text-xs leading-relaxed">
                ${s.weightTons.toFixed(1)} t × ${s.distanceKm} km × ${GLEC_FACTORS[s.vehicleType]} kg/t-km = <strong>${s.co2eKg.toFixed(1)} kg CO₂e</strong>
              </div>
              <p class="cb-faint mt-2 text-xs">Source: ${esc(s.dataSource)} ${s.invoiceFileName ? `(${esc(s.invoiceFileName)})` : ''}</p>
            </div>
          `,
          footerHtml: `
            <button type="button" data-sheet-pdf class="cb-btn">${icon('fileCheck', 15)}Download PDF</button>
            <button type="button" data-sheet-sim class="cb-btn cb-btn-ink">${icon('sliders', 15)}Open in Simulator</button>
          `,
          onMount: (sheetEl, close) => {
            sheetEl.querySelector('[data-sheet-pdf]')?.addEventListener('click', () => {
              const baseReport = verifiedReports[0];
              downloadTraceableReportPdf(
                {
                  ...baseReport,
                  organization: organization.companyName,
                  industry: organization.industry,
                  periodStart: s.date,
                  periodEnd: s.date,
                  totalCo2eKg: s.co2eKg,
                  shipmentCount: 1,
                  aiPct: s.dataSource === 'AI-Extracted' ? 100 : 0,
                  manualPct: s.dataSource === 'Manual' ? 100 : 0,
                  shipmentId: s.id,
                },
                [s],
                `CarbonTrack_${s.id}.pdf`
              );
              toast(`Downloaded PDF for ${s.id}`);
            });
            sheetEl.querySelector('[data-sheet-sim]')?.addEventListener('click', () => {
              close();
              selectShipmentForSimulator(s.id);
            });
          },
        });
      }

      function renderBody() {
        const { organization } = getState();
        const stats = computeStats();
        const scoreValue = scope === 'AI-Extracted' ? 89 : scope === 'Manual' ? 78 : 85;
        const scoreDelta = scope === 'Manual' ? -2 : 4;
        const recentShipments = stats.scopedShipments.slice(0, 6);

        // Donut segments
        let acc = 0;
        const donutSegs = stats.parts.map((p) => {
          const len = (p.value / stats.modeTotal) * 100;
          const seg = { start: acc, len };
          acc += len;
          return seg;
        });

        const avgY = 232 * (1 - Math.min(1, stats.avgMonth / stats.chartMax));
        const heatLevel = (v) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / stats.maxHeat) * 4)));

        const circumference = 2 * Math.PI * 62;

        contentEl.innerHTML = `
          <div class="flex flex-col gap-4">
            <!-- Top Filter & Export Bar -->
            <div class="flex flex-wrap items-center justify-between gap-2.5">
              <div class="max-sm:flex-1 max-sm:[&>div]:w-full">
                ${segmentedHtml({
                  id: 'cb-dash-scope',
                  tabs: true,
                  label: 'Data provenance filter',
                  items: [
                    { id: 'all', label: 'All Shipments' },
                    { id: 'AI-Extracted', label: 'AI-Extracted' },
                    { id: 'Manual', label: 'Manual' },
                  ],
                  value: scope,
                })}
              </div>

              <p class="cb-faint flex items-center gap-1.5 text-[12.5px] max-md:hidden">
                ${icon('clock', 15)}
                Scope 3 Cat 4 &amp; 9 · Jul – Dec 2026 · GLEC v3
              </p>

              <div class="flex gap-2 max-sm:w-full">
                <button type="button" id="cb-dash-add" class="cb-btn max-sm:flex-1">${icon('plus', 16)}Add Shipment</button>
                <button type="button" id="cb-dash-export" class="cb-btn cb-btn-ink max-sm:flex-1"><span id="cb-export-icon" class="inline-flex">${icon('download', 16)}</span>Export CSV</button>
              </div>
            </div>

            <!-- Bento Grid -->
            <div class="grid grid-cols-12 gap-4 max-sm:gap-3">
              <!-- 4 Colored KPI Tiles -->
              <section aria-label="Key carbon metrics" class="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 lg:grid-cols-4">
                <article class="cb-tile cb-sky cb-land grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5" style="--cb-i:0">
                  <h2 class="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">Total Emissions ${infoDotHtml('Total WTW Scope 3 logistics emissions with ±12% GLEC v3 uncertainty.')}</h2>
                  <div class="flex items-end justify-between gap-3">
                    <div class="grid min-w-0 gap-2">
                      <p class="whitespace-nowrap text-[25px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]" data-count="${stats.totalCo2e.toFixed(1)}" data-decimals="1" data-suffix=" kg">${stats.totalCo2e.toFixed(1)} kg</p>
                      <p class="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">${deltaHtml(0.1, '±12% GLEC v3')}</p>
                    </div>
                    <div class="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">${miniBarsHtml(stats.last3)}</div>
                  </div>
                  <button type="button" data-dash-nav="shipments" class="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">See shipments</button>
                </article>

                <article class="cb-tile cb-mint cb-land grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5" style="--cb-i:1">
                  <h2 class="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">December Footprint ${infoDotHtml('Emissions logged in the latest reporting month across active lanes.')}</h2>
                  <div class="flex items-end justify-between gap-3">
                    <div class="grid min-w-0 gap-2">
                      <p class="whitespace-nowrap text-[25px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]" data-count="${stats.latestMonthVal.toFixed(1)}" data-decimals="1" data-suffix=" kg">${stats.latestMonthVal.toFixed(1)} kg</p>
                      <p class="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">${deltaHtml(-0.142, '14.2% reduction')}</p>
                    </div>
                    <div class="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">${miniSparkHtml(stats.monthlyTotals.map((m) => m.value))}</div>
                  </div>
                  <button type="button" data-dash-nav="simulator" class="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">Try simulator</button>
                </article>

                <article class="cb-tile cb-lemon cb-land grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5" style="--cb-i:2">
                  <h2 class="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">AI Data Quality ${infoDotHtml('Share of ledger shipments extracted directly from freight invoices.')}</h2>
                  <div class="flex items-end justify-between gap-3">
                    <div class="grid min-w-0 gap-2">
                      <p class="whitespace-nowrap text-[25px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]" data-count="${stats.aiPct}" data-decimals="0" data-suffix="%">${stats.aiPct}%</p>
                      <p class="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">${deltaHtml(0.1, `${100 - stats.aiPct}% manual`)}</p>
                    </div>
                    <div class="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">${miniRingHtml(stats.aiPct / 100)}</div>
                  </div>
                  <button type="button" data-dash-nav="add-shipment" class="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">Upload receipt</button>
                </article>

                <article class="cb-tile cb-coral cb-land grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5" style="--cb-i:3">
                  <h2 class="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">Shipments Tracked ${infoDotHtml('Total freight dispatches and cumulative tonnage across routes.')}</h2>
                  <div class="flex items-end justify-between gap-3">
                    <div class="grid min-w-0 gap-2">
                      <p class="whitespace-nowrap text-[25px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]" data-count="${stats.shipmentCount}" data-decimals="0">${stats.shipmentCount}</p>
                      <p class="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">${deltaHtml(0.1, `${stats.totalTons.toFixed(1)} tons`)}</p>
                    </div>
                    <div class="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">${equaliserHtml([0.45, 0.6, 0.52, 0.72, 0.65, 0.85, 0.74, 0.92])}</div>
                  </div>
                  <button type="button" data-dash-nav="reports" class="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">Sealed reports</button>
                </article>
              </section>

              <!-- Sustainability Gauge (cb-ocean) -->
              <section class="cb-ocean cb-land col-span-12 flex flex-col p-5 max-sm:p-4 lg:col-span-4" style="--cb-i:1" aria-label="Sustainability indicator">
                <header class="mb-3.5 flex min-h-8 items-center justify-between">
                  <h2 class="flex items-center gap-1.5 text-[15px] font-semibold">Sustainability Score ${infoDotHtml(`Compared against 15 ${organization.industry} SMEs. Formula: Total CO₂e ÷ Total Tons Shipped.`)}</h2>
                  <span class="text-xs font-semibold opacity-80">Peer-relative</span>
                </header>
                ${gaugeHtml(scoreValue, scoreDelta)}
                <div class="mt-4 grid gap-1">
                  <h3 class="text-sm font-semibold">Top 20% of 15 ${esc(organization.industry.split(' ')[0])} SMEs</h3>
                  <p class="cb-muted text-[12.5px]">Rail shift recommendations on heavy Mumbai–Pune lanes can reduce CO₂e by up to 44%.</p>
                </div>
                <button type="button" data-dash-nav="simulator" class="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current">
                  Improve your score in Simulator ${icon('arrowRight', 14)}
                </button>
              </section>

              <!-- Monthly Emissions Interactive Hatched + Lens Bar Chart -->
              <section class="cb-pane cb-land col-span-12 p-5 max-sm:p-4 lg:col-span-8" style="--cb-i:2" aria-label="Monthly logistics emissions">
                <header class="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 class="flex items-center gap-1.5 text-[15px] font-semibold">Emissions Over Time ${infoDotHtml('Monthly Scope 3 logistics footprint in kg CO₂e. Hover or click bars to inspect.')}</h2>
                  <span class="cb-faint text-[12.5px]">${stats.totalCo2e.toFixed(1)} kg total · Jul – Dec 2026</span>
                </header>

                <div class="relative pb-7 pt-4">
                  <div id="cb-bar-plot" class="relative h-[232px] max-sm:h-[200px]">
                    <div class="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
                      ${Array.from(
                        { length: 5 },
                        (_, i) => `
                        <div class="relative h-0 pl-12 max-sm:pl-10">
                          <i class="block border-t border-dashed border-[var(--cb-line-2)]"></i>
                          <span class="cb-faint absolute left-0 -top-2 w-10 text-right text-[11px]">${Math.round(stats.chartMax * (1 - i / 4))}</span>
                        </div>
                      `
                      ).join('')}
                    </div>

                    <div class="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-10" style="transform:translateY(${avgY.toFixed(1)}px)" aria-hidden="true">
                      <span class="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">avg ${stats.avgMonth.toFixed(0)} kg</span>
                    </div>

                    <div id="cb-bar-cols" role="group" aria-label="Monthly CO2e emissions" class="absolute inset-y-0 left-12 right-0 grid grid-cols-6 max-sm:left-10">
                      <div id="cb-bar-lens-wrap" class="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center transition-transform duration-300 ease-out" style="width:calc(100% / 6)" aria-hidden="true">
                        <span class="relative h-full w-[min(36px,56%)] overflow-hidden rounded-full">
                          <span id="cb-bar-lens-fill" class="cb-lens absolute inset-0 rounded-full transition-transform duration-300 ease-out">
                            <span class="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]"></span>
                          </span>
                        </span>
                      </div>

                      ${stats.monthlyTotals
                        .map((m, i) => {
                          const fillPct = (1 - Math.min(1, m.value / stats.chartMax)) * 100;
                          return `
                          <button type="button" data-month-idx="${i}" aria-label="${esc(m.full)}: ${m.value.toFixed(1)} kg CO2e across ${m.count} shipments" class="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]">
                            <span class="relative h-full w-[min(36px,56%)] overflow-hidden rounded-full">
                              <span class="cb-hatch absolute inset-0 rounded-full transition-transform duration-700 ease-out" style="transform:translateY(${fillPct}%)"></span>
                            </span>
                            <span data-month-lbl="${i}" class="absolute -bottom-[24px] text-[11px] transition-colors ${i === activeMonthIdx ? 'font-semibold' : 'cb-faint'}">${esc(m.label)}</span>
                          </button>
                        `;
                        })
                        .join('')}

                      <div id="cb-bar-tip-wrap" class="pointer-events-none absolute left-0 top-0 z-[3] transition-transform duration-300 ease-out" style="width:calc(100% / 6)" aria-hidden="true">
                        <div id="cb-bar-tip" class="cb-tip absolute left-1/2 top-0 min-w-[158px] rounded-xl px-3 py-2 text-xs transition-transform duration-300 ease-out"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <!-- Mode x Month Carbon Matrix Heatmap -->
              <section id="cb-heat-card" class="cb-pane cb-land col-span-12 p-5 max-sm:p-4 lg:col-span-7" style="--cb-i:3" aria-label="Mode emissions heatmap">
                <div class="relative">
                  <header class="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-2">
                    <h2 class="flex items-center gap-1.5 text-[15px] font-semibold">Mode × Month Carbon Matrix ${infoDotHtml('Intensity of kg CO₂e emitted by each freight vehicle type per month.')}</h2>
                    <div class="cb-faint flex items-center gap-1.5 text-[11px]">
                      <span>Low</span>
                      ${[0, 1, 2, 3, 4].map((lvl) => `<span class="h-2.5 w-2.5 rounded-[3px]" style="background:var(--cb-heat-${lvl})"></span>`).join('')}
                      <span>Peak</span>
                    </div>
                  </header>

                  <div id="cb-heat-grid" class="grid gap-1.5">
                    <div class="grid grid-cols-[96px_repeat(6,minmax(0,1fr))] items-center gap-1.5 pb-1">
                      <span class="cb-faint text-[11px] font-semibold tracking-wider">Vehicle</span>
                      ${MONTHS.map((m) => `<span class="cb-faint text-center text-[11px] font-semibold">${esc(m.label)}</span>`).join('')}
                    </div>
                    ${HEAT_MODES.map(
                      (modeName, r) => `
                      <div class="grid grid-cols-[96px_repeat(6,minmax(0,1fr))] items-center gap-1.5">
                        <span class="cb-muted truncate text-[12px] font-medium">${esc(modeName)}</span>
                        ${MONTHS.map((m, c) => {
                          const val = stats.heatMatrix[r]?.[c] ?? 0;
                          const lvl = heatLevel(val);
                          return `<button type="button" data-heat-r="${r}" data-heat-c="${c}" data-heat-val="${val.toFixed(1)}" aria-label="${esc(modeName)} in ${esc(m.full)}: ${val.toFixed(1)} kg CO2e" class="h-9 rounded-[10px] transition-transform hover:scale-[1.03] focus:outline-none" style="background:var(--cb-heat-${lvl})"></button>`;
                        }).join('')}
                      </div>
                    `
                    ).join('')}
                  </div>

                  <div id="cb-heat-tip" class="hidden cb-tip pointer-events-none absolute left-0 top-0 z-[5] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs" style="transform:translateX(-50%)" aria-hidden="true"></div>
                </div>
              </section>

              <!-- Transport Mode Donut Breakdown -->
              <section class="cb-pane cb-land col-span-12 p-5 max-sm:p-4 lg:col-span-5" style="--cb-i:4" aria-label="Transport mode breakdown">
                <header class="mb-3.5 flex min-h-8 items-center">
                  <h2 class="flex items-center gap-1.5 text-[15px] font-semibold">Breakdown by Mode ${infoDotHtml('Share of total CO₂e emitted by Road, Rail, and Maritime/Air corridors.')}</h2>
                </header>

                <div class="grid grid-cols-[minmax(0,1fr)_164px] items-center gap-4 max-sm:grid-cols-1">
                  <div class="min-w-0">
                    <p class="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]" data-count="${stats.totalCo2e.toFixed(1)}" data-decimals="1" data-suffix=" kg">${stats.totalCo2e.toFixed(1)} kg</p>
                    <p class="cb-faint mt-1.5 flex items-center gap-1.5 text-[12.5px]">Active lanes ${deltaHtml(0.14, '±12% band')}</p>

                    <ul id="cb-donut-legend" class="m-0 mt-3.5 grid list-none gap-0.5 p-0">
                      ${stats.parts
                        .map(
                          (part, i) => `
                        <li>
                          <button type="button" data-donut-idx="${i}" class="-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)]">
                            <i class="h-2.5 w-2.5 flex-none rounded-[3px]" style="background:var(--cb-c${i + 1})"></i>
                            <span class="cb-muted flex-1 text-left text-[12.5px]">${esc(part.label)}</span>
                            <b class="text-[12.5px] font-semibold">${part.value.toFixed(0)} kg</b>
                          </button>
                        </li>
                      `
                        )
                        .join('')}
                    </ul>
                  </div>

                  <div class="relative aspect-square w-[164px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
                    <svg id="cb-donut-svg" viewBox="0 0 160 160" class="block h-full w-full overflow-visible" role="img" aria-label="Emissions by transport mode">
                      <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" stroke-width="20"/>
                      ${donutSegs
                        .map((s, i) => {
                          const segLen = (Math.max(0.01, s.len - 1.5) / 100) * circumference;
                          const rot = -90 + (s.start + 0.75) * 3.6;
                          return `<circle data-donut-seg="${i}" cx="80" cy="80" r="62" fill="none" stroke-width="20" stroke="var(--cb-c${i + 1})" stroke-dasharray="${segLen.toFixed(2)} ${circumference.toFixed(2)}" transform="rotate(${rot.toFixed(2)} 80 80)" class="cursor-pointer transition-opacity duration-200"/>`;
                        })
                        .join('')}
                    </svg>
                    <div id="cb-donut-center" class="pointer-events-none absolute inset-0 grid place-content-center text-center">
                      <b class="text-[24px] font-semibold leading-[1.1] tracking-[-0.03em]">${stats.parts[0]?.pct ?? 0}%</b>
                      <small class="cb-faint text-[11px]">${esc(stats.parts[0]?.label)}</small>
                    </div>
                  </div>
                </div>
              </section>

              <!-- Recent Shipments Table -->
              <section class="cb-pane cb-land col-span-12 overflow-hidden" style="--cb-i:5" aria-label="Recent shipments">
                <div class="flex items-center justify-between border-b border-[var(--cb-line)] px-5 py-4">
                  <div>
                    <h2 class="text-[15px] font-semibold">Recent Shipments</h2>
                    <p class="cb-faint text-xs">Click any dispatch to inspect GLEC v3 formula math or switch transport modes.</p>
                  </div>
                  <button type="button" data-dash-nav="shipments" class="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--cb-primary-ink)] hover:underline">
                    View all ${stats.shipments.length} ${icon('arrowRight', 14)}
                  </button>
                </div>

                <div class="cb-scroll overflow-x-auto">
                  <table class="w-full border-collapse text-[13.5px]">
                    <thead>
                      <tr class="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">Date</th>
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Supplier &amp; Lane</th>
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">Weight</th>
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Mode</th>
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">CO₂e</th>
                        <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold max-sm:hidden">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recentShipments
                        .map(
                          (s) => `
                        <tr tabindex="0" data-shipment-row="${esc(s.id)}" class="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]">
                          <td class="whitespace-nowrap py-3 pl-5 pr-3.5 font-mono text-xs cb-muted">${esc(formatDisplayDate(s.date))}</td>
                          <td class="px-3.5 py-3">
                            <b class="block font-semibold">${esc(s.supplier)}</b>
                            <small class="cb-faint block text-xs">${esc(s.origin)} → ${esc(s.destination)} (${s.distanceKm} km)</small>
                          </td>
                          <td class="whitespace-nowrap px-3.5 py-3 text-right font-mono text-xs max-md:hidden">${s.weightTons.toFixed(1)} t</td>
                          <td class="whitespace-nowrap px-3.5 py-3">${esc(s.vehicleType)}</td>
                          <td class="whitespace-nowrap px-3.5 py-3 text-right font-semibold">${s.co2eKg.toFixed(1)} kg</td>
                          <td class="whitespace-nowrap py-3 pl-3.5 pr-5 text-right max-sm:hidden">
                            <span class="text-[12px] font-semibold" style="color:${s.dataSource === 'AI-Extracted' ? 'var(--cb-up)' : 'var(--cb-muted)'}">${esc(s.dataSource)}</span>
                          </td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        `;

        runCountUps(contentEl);

        // Bind Segmented Scope
        bindSegmented(contentEl.querySelector('#cb-dash-scope'), (nextScope) => {
          scope = nextScope;
          renderBody();
        });

        contentEl.querySelector('#cb-dash-add')?.addEventListener('click', () => navigate('add-shipment'));
        contentEl.querySelectorAll('[data-dash-nav]').forEach((el) => {
          el.addEventListener('click', () => navigate(el.dataset.dashNav));
        });

        // CSV Export
        contentEl.querySelector('#cb-dash-export')?.addEventListener('click', () => {
          const rows = [
            ['CarbonTrack Export', organization.companyName, `Scope: ${scope}`],
            [],
            ['ID', 'Date', 'Supplier', 'Origin', 'Destination', 'Weight (t)', 'Distance (km)', 'Mode', 'CO2e (kg)', 'Source'],
            ...stats.scopedShipments.map((s) => [
              s.id, s.date, s.supplier, s.origin, s.destination,
              s.weightTons, s.distanceKm, s.vehicleType, s.co2eKg, s.dataSource,
            ]),
          ];
          const csv = rows
            .map((r) =>
              r
                .map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c)))
                .join(',')
            )
            .join('\n');
          try {
            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `carbontrack-${scope.toLowerCase()}-2026.csv`;
            a.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch {
            // ignore
          }
          const ico = contentEl.querySelector('#cb-export-icon');
          if (ico) ico.innerHTML = icon('check', 16);
          window.setTimeout(() => {
            if (ico) ico.innerHTML = icon('download', 16);
          }, 1500);
          toast(`Exported ${stats.scopedShipments.length} shipments to CSV`);
        });

        // Interactive Bar Chart Lens & Tooltip
        const colsEl = contentEl.querySelector('#cb-bar-cols');
        const plotEl = contentEl.querySelector('#cb-bar-plot');
        const lensWrap = contentEl.querySelector('#cb-bar-lens-wrap');
        const lensFill = contentEl.querySelector('#cb-bar-lens-fill');
        const tipWrap = contentEl.querySelector('#cb-bar-tip-wrap');
        const tipEl = contentEl.querySelector('#cb-bar-tip');

        function syncBarChart() {
          const m = stats.monthlyTotals[activeMonthIdx] || stats.monthlyTotals[0];
          const plotH = plotEl?.clientHeight || 232;
          const barRatio = Math.min(1, m.value / stats.chartMax);
          const barTop = plotH * (1 - barRatio);
          const tipY = Math.max(-10, barTop - 88);

          if (lensWrap) lensWrap.style.transform = `translateX(${activeMonthIdx * 100}%)`;
          if (lensFill) lensFill.style.transform = `translateY(${(1 - barRatio) * 100}%)`;
          if (tipWrap) tipWrap.style.transform = `translate(${activeMonthIdx * 100}%, ${tipY.toFixed(1)}px)`;
          if (tipEl) {
            tipEl.style.transform = `translateX(-${15 + (activeMonthIdx / (MONTHS.length - 1)) * 70}%)`;
            const diff = m.value - stats.avgMonth;
            tipEl.innerHTML = `
              <p class="mb-1.5 flex items-center justify-between gap-2 font-semibold">
                <span>${esc(m.full)}</span>
                <span class="rounded-[5px] bg-white/15 px-1.5 py-px text-[10px]">${m.count} logs</span>
              </p>
              <dl class="m-0 grid gap-1">
                <div class="flex justify-between gap-4"><dt class="opacity-70">CO₂e</dt><dd class="m-0 font-semibold">${m.value.toFixed(1)} kg</dd></div>
                <div class="flex justify-between gap-4"><dt class="opacity-70">vs Avg</dt><dd class="m-0 font-semibold ${diff <= 0 ? 'is-up' : 'is-down'}">${diff <= 0 ? '−' : '+'}${Math.abs(diff).toFixed(0)} kg</dd></div>
              </dl>
            `;
          }
          contentEl.querySelectorAll('[data-month-lbl]').forEach((lbl) => {
            const idx = Number(lbl.dataset.monthLbl);
            lbl.classList.toggle('font-semibold', idx === activeMonthIdx);
            lbl.classList.toggle('cb-faint', idx !== activeMonthIdx);
          });
        }
        syncBarChart();

        const nearestMonth = (clientX) => {
          const box = colsEl?.getBoundingClientRect();
          if (!box || !box.width) return activeMonthIdx;
          return Math.max(
            0,
            Math.min(MONTHS.length - 1, Math.floor(((clientX - box.left) / box.width) * MONTHS.length))
          );
        };

        colsEl?.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const idx = nearestMonth(e.clientX);
          if (idx !== activeMonthIdx) {
            activeMonthIdx = idx;
            syncBarChart();
          }
        });
        colsEl?.addEventListener('pointerleave', (e) => {
          if (e.pointerType === 'mouse' && activeMonthIdx !== pinnedMonthIdx) {
            activeMonthIdx = pinnedMonthIdx;
            syncBarChart();
          }
        });
        colsEl?.addEventListener('click', (e) => {
          const idx = nearestMonth(e.clientX);
          pinnedMonthIdx = idx;
          activeMonthIdx = idx;
          syncBarChart();
        });
        colsEl?.querySelectorAll('[data-month-idx]').forEach((btn) => {
          btn.addEventListener('focus', () => {
            activeMonthIdx = Number(btn.dataset.monthIdx);
            syncBarChart();
          });
          btn.addEventListener('blur', () => {
            activeMonthIdx = pinnedMonthIdx;
            syncBarChart();
          });
        });

        // Interactive Heatmap Tooltip
        const heatCard = contentEl.querySelector('#cb-heat-card');
        const heatGrid = contentEl.querySelector('#cb-heat-grid');
        const heatTip = contentEl.querySelector('#cb-heat-tip');
        heatGrid?.querySelectorAll('[data-heat-r]').forEach((btn) => {
          const show = () => {
            const cardRect = heatCard?.getBoundingClientRect();
            const rc = btn.getBoundingClientRect();
            if (!cardRect || !heatTip) return;
            const r = Number(btn.dataset.heatR);
            const c = Number(btn.dataset.heatC);
            const val = btn.dataset.heatVal;
            heatTip.innerHTML = `<b class="font-semibold">${esc(val)} kg CO₂e</b><span class="opacity-75">${esc(HEAT_MODES[r])} · ${esc(MONTHS[c]?.full)}</span>`;
            heatTip.style.left = `${(rc.left - cardRect.left + rc.width / 2).toFixed(1)}px`;
            heatTip.style.top = `${(rc.top - cardRect.top - 52).toFixed(1)}px`;
            heatTip.classList.remove('hidden');
            heatGrid.querySelectorAll('[data-heat-r]').forEach((b) => (b.style.boxShadow = ''));
            btn.style.boxShadow = '0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)';
          };
          btn.addEventListener('pointerenter', show);
          btn.addEventListener('focus', show);
        });
        heatGrid?.addEventListener('pointerleave', () => {
          heatTip?.classList.add('hidden');
          heatGrid.querySelectorAll('[data-heat-r]').forEach((b) => (b.style.boxShadow = ''));
        });

        // Interactive Donut Sync
        const donutCenter = contentEl.querySelector('#cb-donut-center');
        const syncDonut = () => {
          const idx = donutFocus < 0 ? 0 : donutFocus;
          const part = stats.parts[idx] || stats.parts[0];
          if (donutCenter && part) {
            donutCenter.innerHTML = `<b class="text-[24px] font-semibold leading-[1.1] tracking-[-0.03em]">${part.pct}%</b><small class="cb-faint text-[11px]">${esc(part.label)}</small>`;
          }
          contentEl.querySelectorAll('[data-donut-idx]').forEach((btn) => {
            const bi = Number(btn.dataset.donutIdx);
            btn.classList.toggle('opacity-40', donutFocus >= 0 && donutFocus !== bi);
          });
          contentEl.querySelectorAll('[data-donut-seg]').forEach((seg) => {
            const si = Number(seg.dataset.donutSeg);
            seg.style.opacity = donutFocus < 0 || donutFocus === si ? '1' : '0.32';
          });
        };
        contentEl.querySelectorAll('[data-donut-idx]').forEach((btn) => {
          const i = Number(btn.dataset.donutIdx);
          btn.addEventListener('pointerenter', () => { donutFocus = i; syncDonut(); });
          btn.addEventListener('pointerleave', () => { donutFocus = -1; syncDonut(); });
          btn.addEventListener('focus', () => { donutFocus = i; syncDonut(); });
          btn.addEventListener('blur', () => { donutFocus = -1; syncDonut(); });
          btn.addEventListener('click', () => { donutFocus = donutFocus === i ? -1 : i; syncDonut(); });
        });
        contentEl.querySelectorAll('[data-donut-seg]').forEach((seg) => {
          const i = Number(seg.dataset.donutSeg);
          seg.addEventListener('pointerenter', () => { donutFocus = i; syncDonut(); });
          seg.addEventListener('pointerleave', () => { donutFocus = -1; syncDonut(); });
        });

        // Table Row Click -> Sheet Drawer
        contentEl.querySelectorAll('[data-shipment-row]').forEach((row) => {
          const openRow = () => {
            const s = stats.shipments.find((x) => x.id === row.dataset.shipmentRow);
            if (s) openShipmentSheet(s);
          };
          row.addEventListener('click', openRow);
          row.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openRow();
            }
          });
        });
      }

      renderBody();
    },
  });
}

import {
  GLEC_FACTORS,
  calculateUncertaintyRange,
  formatDisplayDate,
} from '../emissions.js';
import { downloadTraceableReportPdf } from '../pdfReport.js';
import {
  getState,
  goBack,
  navigate,
  selectShipmentForSimulator,
  toast,
} from '../store.js';
import {
  bindSegmented,
  esc,
  icon,
  openSheet,
  runCountUps,
  segmentedHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const VEHICLE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'Heavy Truck', label: 'Heavy Truck' },
  { id: 'Light Truck', label: 'Light Truck' },
  { id: 'Rail Freight', label: 'Rail Freight' },
  { id: 'Sea Freight', label: 'Sea Freight' },
  { id: 'Air Freight', label: 'Air Freight' },
];

export function renderShipmentsListPage(container) {
  let dateRange = 'ytd';
  let filterMode = 'all';
  let filterSource = 'all';
  let query = '';

  mountWorkspaceShell(container, {
    activeRoute: 'shipments',
    title: 'Shipments Ledger',
    renderContent: (contentEl) => {
      const { shipments, organization, verifiedReports } = getState();

      const counts = { all: shipments.length };
      VEHICLE_TABS.slice(1).forEach((t) => {
        counts[t.id] = shipments.filter((s) => s.vehicleType === t.id).length;
      });

      function getFiltered() {
        const cutoff = new Date();
        if (dateRange === '30d') cutoff.setDate(cutoff.getDate() - 30);
        else if (dateRange === '90d') cutoff.setDate(cutoff.getDate() - 90);
        else cutoff.setTime(0);
        const cutoffDate = cutoff.toISOString().slice(0, 10);
        const q = query.trim().toLowerCase();

        return shipments.filter((s) => {
          const matchDate = dateRange === 'ytd' || s.date >= cutoffDate;
          const matchMode = filterMode === 'all' || s.vehicleType === filterMode;
          const matchSource = filterSource === 'all' || s.dataSource === filterSource;
          const matchQ =
            !q ||
            `${s.id} ${s.supplier} ${s.origin} ${s.destination} ${s.vehicleType}`
              .toLowerCase()
              .includes(q);
          return matchDate && matchMode && matchSource && matchQ;
        });
      }

      function openShipmentSheet(s) {
        const range = calculateUncertaintyRange(s.co2eKg);
        openSheet({
          title: s.id,
          bodyHtml: `
            <div class="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
              <span class="inline-flex items-center gap-1.5 font-semibold text-[var(--cb-text)]">
                <span class="h-2 w-2 rounded-full" style="background:${s.verification === 'Verified' ? 'var(--cb-up)' : 'var(--cb-warn)'}"></span>
                ${esc(s.verification)}
              </span>
              <span>· ${esc(formatDisplayDate(s.date))}</span>
              <span>· ${esc(s.dataSource)}</span>
            </div>

            <div class="cb-ocean grid gap-1.5 p-4">
              <span class="text-xs font-semibold opacity-75">Total Calculated Emissions</span>
              <p class="text-[30px] font-bold leading-tight tracking-[-0.03em]">${s.co2eKg.toFixed(1)} kg CO₂e</p>
              <span class="text-xs opacity-80">±12% Range: ${range.min.toFixed(1)} – ${range.max.toFixed(1)} kg CO₂e</span>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="cb-well rounded-[14px] p-3.5">
                <h3 class="cb-faint mb-1 text-xs font-semibold">Supplier &amp; Origin</h3>
                <p class="text-[13.5px] font-semibold">${esc(s.supplier)}</p>
                <small class="cb-muted text-xs">${esc(s.origin || 'Origin not specified')}</small>
              </div>
              <div class="cb-well rounded-[14px] p-3.5">
                <h3 class="cb-faint mb-1 text-xs font-semibold">Destination</h3>
                <p class="text-[13.5px] font-semibold">${esc(s.destination || 'Destination not specified')}</p>
                <small class="cb-muted text-xs">${s.distanceKm} km distance</small>
              </div>
            </div>

            <div class="border-t border-[var(--cb-line)] pt-4">
              <h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                ${icon('truck', 15)}
                GLEC_v3 Audit Equation
              </h3>
              <div class="cb-well rounded-[14px] p-3.5 font-mono text-xs leading-relaxed">
                ${s.weightTons.toFixed(1)} tons × ${s.distanceKm} km × ${GLEC_FACTORS[s.vehicleType] ?? ''} kg/t-km =
                <strong>${s.co2eKg.toFixed(1)} kg CO₂e</strong>
              </div>
              <dl class="mt-3 grid gap-1.5 text-[13px]">
                <div class="cb-muted flex justify-between">
                  <dt>Vehicle Type</dt>
                  <dd class="font-semibold text-[var(--cb-text)]">${esc(s.vehicleType)}</dd>
                </div>
                <div class="cb-muted flex justify-between">
                  <dt>Freight Spend</dt>
                  <dd class="font-semibold text-[var(--cb-text)]">${s.costInr > 0 ? `₹${s.costInr.toLocaleString('en-IN')}` : 'Not recorded'}</dd>
                </div>
                ${
                  s.invoiceFileName
                    ? `<div class="cb-muted flex justify-between"><dt>Attached Invoice</dt><dd class="font-mono text-xs text-[var(--cb-text)]">${esc(s.invoiceFileName)}</dd></div>`
                    : ''
                }
              </dl>
            </div>
          `,
          footerHtml: `
            <button type="button" data-sheet-pdf class="cb-btn">${icon('fileCheck', 15)}Download PDF</button>
            <button type="button" data-sheet-sim class="cb-btn cb-btn-ink">${icon('sliders', 15)}Simulate Mode Switch</button>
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
              toast(`Downloaded traceable PDF for ${s.id}`);
            });
            sheetEl.querySelector('[data-sheet-sim]')?.addEventListener('click', () => {
              close();
              selectShipmentForSimulator(s.id);
            });
          },
        });
      }

      contentEl.innerHTML = `
        <div class="flex flex-col gap-4">
          <section id="cb-ledger-kpis" aria-label="Ledger summary" class="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4"></section>

          <div class="grid gap-3">
            <div class="cb-noscroll -m-[3px] overflow-x-auto p-[3px]">
              <div id="cb-ledger-seg-wrap" class="min-w-max"></div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" id="cb-ledger-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
              <div id="cb-ledger-sources" class="flex flex-wrap gap-1.5" role="group" aria-label="Provenance"></div>
              <div id="cb-ledger-dates" class="flex flex-wrap gap-1.5" role="group" aria-label="Date window"></div>

              <label class="relative ml-auto min-w-0 flex-[1_1_220px] sm:max-w-[300px]">
                <span class="sr-only">Search shipments</span>
                <span class="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2">${icon('search', 16)}</span>
                <input id="cb-ledger-search" class="cb-input rounded-full pl-9" placeholder="ID, supplier, origin or city" value="${esc(query)}"/>
              </label>

              <button type="button" id="cb-ledger-add" class="cb-btn cb-btn-ink">
                ${icon('plus', 16)}
                Add Shipment
              </button>
            </div>
          </div>

          <section id="cb-ledger-table-card" class="cb-pane cb-land overflow-hidden" style="--cb-i:3" aria-label="Shipments table"></section>
        </div>
      `;

      const kpisEl = contentEl.querySelector('#cb-ledger-kpis');
      const segWrapEl = contentEl.querySelector('#cb-ledger-seg-wrap');
      const sourcesEl = contentEl.querySelector('#cb-ledger-sources');
      const datesEl = contentEl.querySelector('#cb-ledger-dates');
      const searchEl = contentEl.querySelector('#cb-ledger-search');
      const tableCardEl = contentEl.querySelector('#cb-ledger-table-card');

      function renderControls() {
        segWrapEl.innerHTML = segmentedHtml({
          id: 'cb-ledger-mode-seg',
          tabs: true,
          label: 'Vehicle mode filter',
          items: VEHICLE_TABS,
          value: filterMode,
          counts,
        });
        bindSegmented(segWrapEl.querySelector('#cb-ledger-mode-seg'), (next) => {
          filterMode = next;
          renderControls();
          renderResults();
        });

        sourcesEl.innerHTML = ['all', 'AI-Extracted', 'Manual']
          .map((src) => {
            const on = filterSource === src;
            return `<button type="button" data-src="${esc(src)}" aria-pressed="${on}" class="h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${
              on
                ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                : 'cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]'
            }">${src === 'all' ? 'All Sources' : esc(src)}</button>`;
          })
          .join('');
        sourcesEl.querySelectorAll('[data-src]').forEach((btn) => {
          btn.addEventListener('click', () => {
            filterSource = btn.dataset.src;
            renderControls();
            renderResults();
          });
        });

        datesEl.innerHTML = [
          ['ytd', 'All dates'],
          ['90d', 'Last 90d'],
          ['30d', 'Last 30d'],
        ]
          .map(([id, lbl]) => {
            const on = dateRange === id;
            return `<button type="button" data-range="${id}" aria-pressed="${on}" class="h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${
              on
                ? 'bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] shadow-[inset_0_0_0_1px_var(--cb-line-2)]'
                : 'cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]'
            }">${esc(lbl)}</button>`;
          })
          .join('');
        datesEl.querySelectorAll('[data-range]').forEach((btn) => {
          btn.addEventListener('click', () => {
            dateRange = btn.dataset.range;
            renderControls();
            renderResults();
          });
        });
      }

      function renderResults() {
        const filtered = getFiltered();
        const totalCo2e = filtered.reduce((acc, s) => acc + s.co2eKg, 0);
        const totalTons = filtered.reduce((acc, s) => acc + s.weightTons, 0);
        const aiShare =
          filtered.length > 0
            ? Math.round(
                (filtered.filter((s) => s.dataSource === 'AI-Extracted').length / filtered.length) *
                  100
              )
            : 0;
        const verifiedCount = filtered.filter((s) => s.verification === 'Verified').length;

        const statCards = [
          {
            label: 'Tracked Emissions',
            val: totalCo2e,
            decimals: 1,
            suffix: ' kg',
            text: filtered.length ? `${totalCo2e.toFixed(1)} kg` : '0.0 kg',
            meta: `${filtered.length} matching shipments`,
          },
          {
            label: 'Freight Tonnage',
            val: totalTons,
            decimals: 1,
            suffix: ' t',
            text: filtered.length ? `${totalTons.toFixed(1)} t` : '0.0 t',
            meta: 'Activity-based GLEC_v3',
          },
          {
            label: 'AI-Extracted Share',
            val: aiShare,
            decimals: 0,
            suffix: '%',
            text: filtered.length ? `${aiShare}%` : '0%',
            meta: 'Backed by invoice uploads',
          },
          {
            label: 'Verified Dispatches',
            val: verifiedCount,
            decimals: 0,
            suffix: '',
            text: `${verifiedCount}`,
            meta: 'Cross-checked receipts',
          },
        ];

        kpisEl.innerHTML = statCards
          .map(
            (s, i) => `
          <div class="${i === 0 ? 'cb-tile cb-sky' : 'cb-pane'} cb-land grid min-w-0 content-start gap-1.5 rounded-[22px] px-5 py-[18px] max-sm:p-4" style="--cb-i:${i}">
            <p class="cb-muted text-[12.5px] font-semibold">${esc(s.label)}</p>
            <p class="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px] tabular-nums" data-count="${s.val}" data-decimals="${s.decimals}" data-suffix="${s.suffix}">${esc(s.text)}</p>
            <p class="cb-faint truncate text-[12px]">${esc(s.meta)}</p>
          </div>
        `
          )
          .join('');
        runCountUps(kpisEl);

        if (filtered.length > 0) {
          tableCardEl.innerHTML = `
            <div class="cb-scroll overflow-x-auto">
              <table class="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr class="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">ID &amp; Date</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Supplier &amp; Route</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">Weight</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-lg:hidden">Distance</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">Mode</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">CO₂e (±12%)</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-sm:hidden">Source</th>
                    <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map(
                      (s) => {
                        const routeText =
                          s.origin || s.destination
                            ? `${esc(s.origin || 'Origin')} → ${esc(s.destination || 'Destination')}`
                            : 'Corridor not specified';
                        return `
                    <tr tabindex="0" data-ledger-row="${esc(s.id)}" class="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]">
                      <td class="whitespace-nowrap py-3 pl-5 pr-3.5">
                        <b class="block font-semibold">${esc(s.id)}</b>
                        <small class="cb-faint font-mono text-[11px]">${esc(formatDisplayDate(s.date))}</small>
                      </td>
                      <td class="px-3.5 py-3">
                        <b class="block font-semibold">${esc(s.supplier)}</b>
                        <small class="cb-faint block text-xs">${routeText}</small>
                      </td>
                      <td class="whitespace-nowrap px-3.5 py-3 text-right font-mono text-xs max-md:hidden">${s.weightTons.toFixed(1)} t</td>
                      <td class="whitespace-nowrap px-3.5 py-3 text-right font-mono text-xs max-lg:hidden">${s.distanceKm} km</td>
                      <td class="whitespace-nowrap px-3.5 py-3">${esc(s.vehicleType)}</td>
                      <td class="whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums">${s.co2eKg.toFixed(1)} kg</td>
                      <td class="whitespace-nowrap px-3.5 py-3 max-sm:hidden">
                        <span class="text-[12px] font-semibold" style="color:${s.dataSource === 'AI-Extracted' ? 'var(--cb-up)' : 'var(--cb-muted)'}">${esc(s.dataSource)}</span>
                      </td>
                      <td class="whitespace-nowrap py-3 pl-3.5 pr-5 text-right">
                        <span class="inline-flex items-center gap-1.5 text-[12.5px] font-medium">
                          <span class="h-2 w-2 rounded-full" style="background:${s.verification === 'Verified' ? 'var(--cb-up)' : 'var(--cb-warn)'}" aria-hidden="true"></span>
                          ${esc(s.verification)}
                        </span>
                      </td>
                    </tr>
                  `;
                      }
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
          tableCardEl.querySelectorAll('[data-ledger-row]').forEach((row) => {
            const openRow = () => {
              const s = shipments.find((x) => x.id === row.dataset.ledgerRow);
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
        } else {
          tableCardEl.innerHTML = `
            <div class="cb-muted grid place-items-center gap-2 px-4 py-14 text-center">
              ${icon('packageCheck', 28)}
              <b class="font-semibold text-[var(--cb-text)]">${shipments.length ? 'No matching shipments' : 'No shipments recorded yet'}</b>
              <span class="text-xs">${shipments.length ? 'Try clearing filters or search terms.' : 'Upload a freight invoice or log your first shipment to build your Scope 3 ledger.'}</span>
              ${
                shipments.length
                  ? '<button type="button" id="cb-ledger-reset" class="cb-btn cb-btn-sm mt-2">Reset Filters</button>'
                  : `<button type="button" id="cb-ledger-empty-add" class="cb-btn cb-btn-sm cb-btn-ink mt-2">${icon('plus', 14)}Add Shipment</button>`
              }
            </div>
          `;
          tableCardEl.querySelector('#cb-ledger-reset')?.addEventListener('click', () => {
            filterMode = 'all';
            filterSource = 'all';
            dateRange = 'ytd';
            query = '';
            if (searchEl) searchEl.value = '';
            renderControls();
            renderResults();
          });
          tableCardEl.querySelector('#cb-ledger-empty-add')?.addEventListener('click', () => navigate('add-shipment'));
        }
      }

      contentEl.querySelector('#cb-ledger-back')?.addEventListener('click', () => goBack('dashboard'));
      searchEl?.addEventListener('input', (e) => {
        query = e.target.value;
        renderResults();
      });
      contentEl.querySelector('#cb-ledger-add')?.addEventListener('click', () => navigate('add-shipment'));

      renderControls();
      renderResults();
    },
  });
}

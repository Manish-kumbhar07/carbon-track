import { formatDisplayDate } from '../emissions.js';
import { downloadTraceableReportPdf } from '../pdfReport.js';
import { generateVerifiedReport, getState, goBack, openVerification, toast } from '../store.js';
import { esc, icon } from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

export function renderReportsPage(container) {
  const initialState = getState();
  const initialDates = initialState.shipments.map((s) => s.date).filter(Boolean).sort();
  const todayIso = new Date().toISOString().slice(0, 10);
  let startDate = initialDates[0] || `${todayIso.slice(0, 7)}-01`;
  let endDate = initialDates[initialDates.length - 1] || todayIso;
  let copied = false;
  let generating = false;
  let latestHash = initialState.verifiedReports[0]?.hash || '';

  mountWorkspaceShell(container, {
    activeRoute: 'reports',
    title: 'Traceable Reports',
    renderContent: (contentEl) => {
      function computeReportSummary() {
        const { shipments, verifiedReports } = getState();
        const filtered =
          startDate && endDate
            ? shipments.filter((s) => s.date >= startDate && s.date <= endDate)
            : shipments;
        const matching = filtered.length > 0 ? filtered : shipments;
        const totalCo2e = matching.length
          ? matching.reduce((acc, s) => acc + s.co2eKg, 0)
          : null;
        const aiCount = matching.filter((s) => s.dataSource === 'AI-Extracted').length;
        const aiPct = matching.length > 0 ? Math.round((aiCount / matching.length) * 100) : null;
        const manualPct = aiPct == null ? null : 100 - aiPct;
        const activeReport =
          verifiedReports.find((r) => r.hash === latestHash) || verifiedReports[0];
        return {
          shipments,
          verifiedReports,
          matching,
          totalCo2e,
          aiPct,
          manualPct,
          activeReport,
        };
      }

      contentEl.innerHTML = `
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" id="cb-rep-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
              <div class="flex flex-wrap items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 py-1.5 shadow-[inset_0_0_0_1px_var(--cb-line-2)]">
                <span class="cb-muted inline-flex">${icon('calendar', 15)}</span>
                <input id="cb-rep-start" type="date" value="${esc(startDate)}" aria-label="Start date" class="bg-transparent text-xs font-semibold focus:outline-none"/>
                <span class="cb-faint">–</span>
                <input id="cb-rep-end" type="date" value="${esc(endDate)}" aria-label="End date" class="bg-transparent text-xs font-semibold focus:outline-none"/>
              </div>
            </div>

            <button type="button" id="cb-rep-gen-btn" class="cb-btn cb-btn-ink">
              ${icon('fileCheck', 16)}
              <span id="cb-rep-gen-lbl">Generate &amp; Seal PDF</span>
            </button>
          </div>

          <div id="cb-rep-cards" class="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch"></div>
          <div id="cb-rep-history"></div>

          <div class="cb-pane px-4 py-3 flex items-center gap-2.5 text-[13px] cb-muted">
            ${icon('info', 16, 'flex-none')}
            <span>This is a traceable emissions report, not a certified third-party audit. Verification link confirms SHA-256 document integrity.</span>
          </div>
        </div>
      `;

      const startInput = contentEl.querySelector('#cb-rep-start');
      const endInput = contentEl.querySelector('#cb-rep-end');
      const genBtn = contentEl.querySelector('#cb-rep-gen-btn');
      const genLbl = contentEl.querySelector('#cb-rep-gen-lbl');
      const cardsEl = contentEl.querySelector('#cb-rep-cards');
      const historyEl = contentEl.querySelector('#cb-rep-history');

      function renderCards() {
        const { organization } = getState();
        const {
          verifiedReports,
          matching,
          totalCo2e,
          aiPct,
          manualPct,
          activeReport,
        } = computeReportSummary();
        const shortHash = activeReport?.shortHash || '';
        const verifyUrl = `${window.location.origin}/#/verify?hash=${activeReport?.hash || ''}`;
        const displayVerifyUrl = activeReport ? verifyUrl : '';
        const hasPeriod = Boolean(startDate && endDate);

        cardsEl.innerHTML = `
          <section class="cb-pane cb-land lg:col-span-7 p-6 flex flex-col gap-4" style="--cb-i:0" aria-label="Report specification">
            <div class="flex items-center justify-between">
              <h2 class="text-[16px] font-semibold">Report Metadata</h2>
              <span class="font-mono text-xs font-semibold text-[var(--cb-primary-ink)]">${esc(activeReport?.factorVersion || 'GLEC_v3')}</span>
            </div>

            <dl class="divide-y divide-[var(--cb-line)] text-[13.5px]">
              <div class="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="cb-muted font-medium">Reporting Period</dt>
                <dd class="font-mono font-semibold">${hasPeriod ? `${esc(formatDisplayDate(startDate))} – ${esc(formatDisplayDate(endDate))}` : 'All recorded dates'}</dd>
              </div>
              <div class="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="cb-muted font-medium">Accounting Methodology</dt>
                <dd class="font-semibold">GLEC Framework v3 · ISO 14083</dd>
              </div>
              <div class="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="cb-muted font-medium">Shipments Included</dt>
                <dd class="font-mono font-semibold">${matching.length} dispatches</dd>
              </div>
              <div class="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="cb-muted font-medium">Data Provenance</dt>
                <dd class="font-mono font-semibold">${aiPct == null ? 'No dispatches logged yet' : `${aiPct}% AI-Extracted · ${manualPct}% Manual`}</dd>
              </div>
              <div class="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="cb-muted font-medium">Uncertainty Band</dt>
                <dd><span class="font-mono text-xs font-semibold" style="color:var(--cb-warn)">±12%</span></dd>
              </div>
              <div class="pt-3 flex flex-col gap-2">
                <dt class="cb-muted font-medium">Cryptographic Verification Link</dt>
                <dd class="flex items-center gap-2">
                  <input type="text" readonly value="${esc(displayVerifyUrl)}" placeholder="Seal a report to generate a shareable SHA-256 verification link" aria-label="Verification link" class="cb-input font-mono text-xs flex-1"/>
                  <button type="button" id="cb-rep-copy-btn" ${activeReport ? '' : 'disabled'} aria-label="Copy verification link" class="cb-btn ${activeReport ? '' : 'opacity-50 cursor-not-allowed'}">
                    ${icon(copied ? 'check' : 'copy', 15)}
                    <span>${copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </dd>
              </div>
            </dl>
          </section>

          <section class="cb-ocean cb-land lg:col-span-5 p-6 flex flex-col justify-between gap-5" style="--cb-i:1" aria-label="Certificate preview">
            <div class="flex items-center justify-between">
              <h2 class="text-[16px] font-semibold">Sealed PDF Preview</h2>
              <button type="button" id="cb-rep-verify-btn" ${activeReport ? '' : 'disabled'} class="text-xs font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current ${activeReport ? '' : 'opacity-50 cursor-not-allowed'}">
                Open Public Check →
              </button>
            </div>

            <div class="rounded-[18px] bg-white/10 p-5 backdrop-blur-sm border border-white/15 flex flex-col gap-4">
              <div class="flex items-center justify-between border-b border-white/15 pb-3">
                <div class="flex items-center gap-2">${icon('leaf', 16)}<span class="font-semibold">CarbonTrack</span></div>
                <span class="font-mono text-xs opacity-80">${activeReport ? 'SHA-256 SEALED' : 'DRAFT PREVIEW'}</span>
              </div>

              <div>
                <p class="font-mono text-[11px] uppercase tracking-wider opacity-75">TRACEABLE EMISSIONS REPORT</p>
                <p class="text-[18px] font-bold mt-0.5">${esc(organization.companyName || 'Organization')}</p>
              </div>

              <div class="grid grid-cols-2 gap-3 rounded-[14px] bg-black/20 p-3.5 text-white">
                <div>
                  <p class="font-mono text-[10px] text-white/75">TOTAL CO₂e</p>
                  <p class="text-lg font-bold tabular-nums">${totalCo2e == null ? '0.0 kg' : `${totalCo2e.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`}</p>
                </div>
                <div>
                  <p class="font-mono text-[10px] text-white/75">BAND</p>
                  <p class="text-lg font-bold">±12%</p>
                </div>
              </div>

              <div class="pt-2 border-t border-white/15 flex items-center justify-between font-mono text-xs">
                <span class="opacity-85">${shortHash ? `sha256:${esc(shortHash)}...` : 'Seal PDF to stamp SHA-256 hash'}</span>
                ${icon('shieldCheck', 18)}
              </div>
            </div>

            <p class="cb-muted text-xs">Buyers can paste the document hash or 12-char short seal on the Verification page to confirm authenticity.</p>
          </section>
        `;

        if (historyEl) {
          historyEl.innerHTML =
            verifiedReports.length > 0
              ? `
            <section class="cb-pane cb-land p-5" style="--cb-i:2" aria-label="Sealed reports archive">
              <div class="flex items-center justify-between mb-3">
                <h2 class="text-sm font-semibold">Sealed Reports Archive (${verifiedReports.length})</h2>
                <span class="cb-faint text-xs">Stored in ledger for buyer verification</span>
              </div>
              <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                ${verifiedReports
                  .slice(0, 9)
                  .map((rep) => {
                    const isSelected = rep.hash === activeReport?.hash;
                    return `
                    <div class="cb-well rounded-[14px] p-3.5 flex flex-col gap-2 ${isSelected ? 'shadow-[inset_0_0_0_1.5px_var(--cb-primary)]' : ''}">
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="font-mono font-semibold">sha256:${esc(rep.shortHash)}</span>
                        <span class="font-semibold tabular-nums">${Number(rep.totalCo2eKg || 0).toFixed(1)} kg</span>
                      </div>
                      <p class="cb-muted text-xs">${esc(formatDisplayDate(rep.periodStart))} – ${esc(formatDisplayDate(rep.periodEnd))} · ${rep.shipmentCount} dispatches</p>
                      <div class="flex items-center gap-2 pt-1">
                        <button type="button" data-rep-select="${esc(rep.hash)}" class="cb-btn cb-btn-sm flex-1">${isSelected ? 'Selected' : 'Preview'}</button>
                        <button type="button" data-rep-download="${esc(rep.hash)}" class="cb-btn cb-btn-sm cb-btn-ink">${icon('download', 13)}PDF</button>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>
            </section>
          `
              : '';

          historyEl.querySelectorAll('[data-rep-select]').forEach((btn) => {
            btn.addEventListener('click', () => {
              latestHash = btn.dataset.repSelect;
              renderCards();
            });
          });
          historyEl.querySelectorAll('[data-rep-download]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const rep = verifiedReports.find((r) => r.hash === btn.dataset.repDownload);
              if (!rep) return;
              const { shipments } = getState();
              const sub = shipments.filter(
                (s) => s.date >= rep.periodStart && s.date <= rep.periodEnd
              );
              downloadTraceableReportPdf(rep, sub.length ? sub : shipments);
              toast(`Downloaded PDF (${rep.shortHash})`);
            });
          });
        }

        cardsEl.querySelector('#cb-rep-copy-btn')?.addEventListener('click', () => {
          if (!activeReport) return;
          if (navigator.clipboard) navigator.clipboard.writeText(verifyUrl).catch(() => {});
          copied = true;
          toast('Copied SHA-256 verification URL');
          renderCards();
          window.setTimeout(() => {
            copied = false;
            if (cardsEl.isConnected) renderCards();
          }, 2000);
        });

        cardsEl.querySelector('#cb-rep-verify-btn')?.addEventListener('click', () => {
          if (!activeReport) return;
          openVerification(activeReport.hash);
        });
      }

      contentEl.querySelector('#cb-rep-back')?.addEventListener('click', () => goBack('dashboard'));

      startInput?.addEventListener('change', (e) => {
        startDate = e.target.value;
        renderCards();
      });
      endInput?.addEventListener('change', (e) => {
        endDate = e.target.value;
        renderCards();
      });

      genBtn?.addEventListener('click', async () => {
        if (generating) return;
        if (getState().shipments.length === 0) {
          toast('Add a shipment before generating a report.');
          return;
        }
        generating = true;
        genBtn.disabled = true;
        if (genLbl) genLbl.textContent = 'Sealing PDF...';
        try {
          const report = await generateVerifiedReport(startDate, endDate);
          latestHash = report.hash;
          const { matching } = computeReportSummary();
          downloadTraceableReportPdf(report, matching);
          toast(`Sealed PDF report (sha256:${report.shortHash}...)`);
          renderCards();
        } catch (err) {
          toast(err?.message || 'Failed to seal report.');
        } finally {
          generating = false;
          genBtn.disabled = false;
          if (genLbl) genLbl.textContent = 'Generate & Seal PDF';
        }
      });

      renderCards();
    },
  });
}

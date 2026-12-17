import { getState, getSuppliers, goBack, navigate, toast } from '../store.js';
import {
  avatarHtml,
  bindSiteFooter,
  esc,
  gaugeHtml,
  icon,
  initialsOf,
  miniRingHtml,
  openSheet,
  renderSiteFooterHtml,
  runCountUps,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

export function renderSupplierProfilePage(container) {
  const { selectedSupplierId, isAuthenticated } = getState();
  const suppliers = getSuppliers();
  const supplier = suppliers.find((s) => s.id === selectedSupplierId) || suppliers[0] || {
    name: '',
    industry: '',
    location: '',
    verificationStatus: '',
    peerCohort: '',
    score: null,
    intensitySeries: null,
    aiExtractedPct: null,
    verifiedDocsCount: null,
  };

  const series = [];
  const maxVal = 0;

  function openRequestSheet() {
    if (!supplier.name) {
      toast('Select a supplier before requesting data.');
      return;
    }
    let buyerEmail = '';
    let buyerNote = '';

    openSheet({
      title: 'Request Scope 3 Data',
      bodyHtml: `
        <p class="cb-muted text-[13px]">
          Send a verified Scope 3 procurement request to <strong>${esc(supplier.name)}</strong>.
        </p>
        <div id="cb-sup-req-body"></div>
      `,
      onMount: (sheetEl, close) => {
        const bodyEl = sheetEl.querySelector('#cb-sup-req-body');
        function renderForm() {
          bodyEl.innerHTML = `
            <form id="cb-sup-req-form" class="grid gap-4">
              <label class="grid gap-1.5">
                <span class="cb-muted text-xs font-semibold">Procurement Contact Email</span>
                <input id="cb-req-email" type="email" required value="${esc(buyerEmail)}" placeholder="sourcing@enterprise-buyer.com" class="cb-input"/>
              </label>
              <label class="grid gap-1.5">
                <span class="cb-muted text-xs font-semibold">Reporting Period / Scope Note</span>
                <textarea id="cb-req-note" rows="3" placeholder="Request a Scope 3 Cat 4/9 freight emissions breakdown..." class="cb-textarea">${esc(buyerNote)}</textarea>
              </label>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" data-req-cancel class="cb-btn">Cancel</button>
                <button type="submit" class="cb-btn cb-btn-ink">Send Request</button>
              </div>
            </form>
          `;
          bodyEl.querySelector('#cb-req-email')?.addEventListener('input', (e) => { buyerEmail = e.target.value; });
          bodyEl.querySelector('#cb-req-note')?.addEventListener('input', (e) => { buyerNote = e.target.value; });
          bodyEl.querySelector('[data-req-cancel]')?.addEventListener('click', close);
          bodyEl.querySelector('#cb-sup-req-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            toast(`Scope 3 data request sent to ${supplier.name}`);
            bodyEl.innerHTML = `
              <div class="grid gap-4">
                <div class="rounded-[16px] p-4 flex items-start gap-2.5 text-[13px] font-medium" style="background:var(--cb-up-soft);color:var(--cb-up)">
                  ${icon('checkCircle', 18, 'flex-none mt-0.5')}
                  <p>Data access request sent to ${esc(supplier.name)}. You will receive their latest SHA-256 verified GLEC_v3 report link at ${esc(buyerEmail)}.</p>
                </div>
                <button type="button" id="cb-req-done" class="cb-btn cb-btn-ink justify-self-end">Done</button>
              </div>
            `;
            bodyEl.querySelector('#cb-req-done')?.addEventListener('click', close);
          });
        }
        renderForm();
      },
    });
  }

  function mountBody(targetEl) {
    const cardCls = isAuthenticated
      ? 'cb-pane cb-land'
      : 'bg-surface border border-outline-variant rounded-md shadow-xs';
    const oceanCls = isAuthenticated
      ? 'cb-ocean cb-land'
      : 'bg-[#173f5f] text-white rounded-md shadow-xs';

    targetEl.innerHTML = `
      <div class="flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <button type="button" id="cb-sup-back" class="${isAuthenticated ? 'cb-btn cb-btn-ghost cb-btn-sm' : 'inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface cursor-pointer'}">
            ${icon('arrowLeft', 15)}
            Back to Directory
          </button>

          <button type="button" id="cb-sup-req-btn" class="${isAuthenticated ? 'cb-btn cb-btn-ink' : 'inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover cursor-pointer'}">
            ${icon('mail', 15)}
            Request Scope 3 Data
          </button>
        </div>

        <section class="${cardCls} p-6 flex flex-col md:flex-row md:items-center justify-between gap-5" style="--cb-i:0">
          <div class="flex items-start gap-4">
            ${avatarHtml(initialsOf(supplier.name) || 'SP', 152, 56)}
            <div class="flex flex-col gap-1.5">
              <span class="font-mono text-xs font-semibold" style="${isAuthenticated ? 'color:var(--cb-primary-ink)' : 'color:#2E5941'}">
                PUBLIC SUPPLIER PROFILE · ${esc(supplier.verificationStatus.toUpperCase())}
              </span>
              <h2 class="text-[22px] font-bold tracking-[-0.02em]">${esc(supplier.name)}</h2>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] opacity-75">
                <span class="inline-flex items-center gap-1.5">${icon('factory', 15)}${esc(supplier.industry)}</span>
                <span class="inline-flex items-center gap-1.5">${icon('mapPin', 15)}${esc(supplier.location)}</span>
                <span class="inline-flex items-center gap-1.5">${icon('users', 15)}Cohort: ${esc(supplier.peerCohort)}</span>
                <span class="inline-flex items-center gap-1.5">${icon('calendar', 15)}Last 90 days</span>
              </div>
            </div>
          </div>

          <span class="text-xs font-bold shrink-0 self-start md:self-center" style="color:${isAuthenticated ? 'var(--cb-up)' : '#065F46'}">
            ${supplier.score == null ? '' : `${supplier.score}/100 Peer-relative`}
          </span>
        </section>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section class="${oceanCls} lg:col-span-4 p-5 flex flex-col justify-between gap-4" style="--cb-i:1">
            <h3 class="text-[15px] font-semibold">Peer Sustainability Score</h3>
            ${gaugeHtml(supplier.score, null)}
            <p class="text-xs opacity-80">Formula: Total CO₂e ÷ Total Tons Shipped, indexed against ${esc(supplier.peerCohort)}.</p>
          </section>

          <section class="${cardCls} lg:col-span-5 p-5 flex flex-col justify-between gap-4" style="--cb-i:2">
            <div>
              <h3 class="text-[15px] font-semibold">Emissions Intensity Trend</h3>
              <p class="text-xs opacity-70">kg CO₂e per ton shipped vs ${esc(supplier.industry)} peer median</p>
            </div>
            <div class="h-44 pt-4 flex items-end gap-5 border-b border-[var(--cb-line,rgba(0,0,0,.08))] pb-2">
              ${series
                .map((bar) => {
                  const hPct = Math.max(20, Math.round((bar.value / maxVal) * 82));
                  return `
                    <div class="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span class="font-mono text-xs font-semibold tabular-nums">${bar.value.toFixed(1)}</span>
                      <div class="w-full max-w-[38px] rounded-full ${
                        isAuthenticated
                          ? bar.isHighlight ? 'cb-lens' : 'cb-hatch'
                          : bar.isHighlight ? 'bg-primary' : 'bg-surface-container-high'
                      }" style="height:${hPct}%"></div>
                      <span class="text-[11px] ${bar.isHighlight ? 'font-semibold' : 'opacity-65'}">${esc(bar.label)}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>

          <div class="lg:col-span-3 grid gap-4">
            <section class="${cardCls} p-5 flex items-center justify-between gap-4" style="--cb-i:3">
              <div>
                <p class="font-mono text-[11px] opacity-65">DATA QUALITY</p>
                <p class="mt-1 text-[22px] font-bold tabular-nums">${supplier.aiExtractedPct == null ? '' : `${supplier.aiExtractedPct}%`}</p>
                <p class="text-xs opacity-75">AI-extracted invoices</p>
              </div>
              ${miniRingHtml(supplier.aiExtractedPct == null ? null : supplier.aiExtractedPct / 100)}
            </section>

            <section class="${cardCls} p-5 flex flex-col justify-center gap-1" style="--cb-i:4">
              <p class="font-mono text-[11px] opacity-65">VERIFIED LEDGER</p>
              <p class="text-[22px] font-bold tabular-nums">${supplier.verifiedDocsCount == null ? '' : `${supplier.verifiedDocsCount} reports`}</p>
              <p class="text-xs opacity-75">SHA-256 hashes published for buyers</p>
            </section>
          </div>
        </div>

        <div class="${cardCls} px-4 py-3 flex items-center gap-2.5 text-[13px] opacity-80">
          ${icon('info', 16, 'flex-none')}
          <span>Indicator is peer-relative within industry cohorts and is not a formal certification.</span>
        </div>
      </div>
    `;

    runCountUps(targetEl);
    targetEl.querySelector('#cb-sup-back')?.addEventListener('click', () => goBack('directory'));
    targetEl.querySelector('#cb-sup-req-btn')?.addEventListener('click', openRequestSheet);
  }

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'supplier-profile',
      title: supplier.name,
      renderContent: mountBody,
    });
    return;
  }

  container.innerHTML = `
    <div class="min-h-screen flex flex-col bg-background">
      <header class="bg-surface border-b border-outline-variant">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button type="button" data-nav="landing" class="flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0">
            <span class="w-7 h-7 rounded-sm bg-primary text-on-primary flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">eco</span>
            </span>
            <span class="font-headline text-title-lg text-on-surface tracking-tight">CarbonTrack</span>
          </button>
          <nav class="flex items-center gap-6">
            <button type="button" data-nav="directory" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Directory</button>
            <button type="button" data-nav="verify" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Verify Document</button>
          </nav>
          <button type="button" data-nav="landing" class="px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md cursor-pointer whitespace-nowrap shrink-0">Sign In</button>
        </div>
      </header>
      <main id="cb-public-sup-main" class="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1"></main>
      ${renderSiteFooterHtml()}
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
  mountBody(container.querySelector('#cb-public-sup-main'));
}

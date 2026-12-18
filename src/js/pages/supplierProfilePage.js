import { apiGetCompany, apiRequestSupplierData } from '../api.js';
import { getState, getSuppliers, goBack, navigate, toast } from '../store.js';
import {
  avatarHtml,
  bindPublicHeader,
  bindSiteFooter,
  esc,
  gaugeHtml,
  icon,
  initialsOf,
  miniRingHtml,
  openSheet,
  renderPublicHeaderHtml,
  renderSiteFooterHtml,
  runCountUps,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

export function renderSupplierProfilePage(container) {
  const { selectedSupplierId, isAuthenticated } = getState();
  const localSuppliers = getSuppliers();
  let supplier = localSuppliers.find((s) => s.id === selectedSupplierId) || null;
  let loading = Boolean(selectedSupplierId);
  let targetMountEl = null;

  function openRequestSheet() {
    if (!supplier?.id || !supplier?.name) {
      toast('Select a supplier before requesting data.');
      return;
    }
    let buyerEmail = getState().userEmail || '';
    let buyerNote = '';
    let reqError = '';
    let sending = false;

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
              ${reqError ? `<p role="alert" class="text-xs font-semibold" style="color:var(--cb-down)">${esc(reqError)}</p>` : ''}
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" data-req-cancel class="cb-btn">Cancel</button>
                <button type="submit" ${sending ? 'disabled' : ''} class="cb-btn cb-btn-ink">${sending ? 'Sending...' : 'Send Request'}</button>
              </div>
            </form>
          `;
          bodyEl.querySelector('#cb-req-email')?.addEventListener('input', (e) => { buyerEmail = e.target.value; });
          bodyEl.querySelector('#cb-req-note')?.addEventListener('input', (e) => { buyerNote = e.target.value; });
          bodyEl.querySelector('[data-req-cancel]')?.addEventListener('click', close);
          bodyEl.querySelector('#cb-sup-req-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (sending) return;
            sending = true;
            reqError = '';
            renderForm();
            try {
              await apiRequestSupplierData(supplier.id, { buyerEmail: buyerEmail.trim(), note: buyerNote.trim() });
              toast(`Scope 3 data request sent to ${supplier.name}`);
              bodyEl.innerHTML = `
                <div class="grid gap-4">
                  <div class="rounded-[16px] p-4 flex items-start gap-2.5 text-[13px] font-medium" style="background:var(--cb-up-soft);color:var(--cb-up)">
                    ${icon('checkCircle', 18, 'flex-none mt-0.5')}
                    <p>Data access request logged for ${esc(supplier.name)}. They will send their latest SHA-256 verified GLEC_v3 report link to ${esc(buyerEmail)}.</p>
                  </div>
                  <button type="button" id="cb-req-done" class="cb-btn cb-btn-ink justify-self-end">Done</button>
                </div>
              `;
              bodyEl.querySelector('#cb-req-done')?.addEventListener('click', close);
            } catch (err) {
              reqError = err?.message || 'Unable to submit request.';
              sending = false;
              renderForm();
            }
          });
        }
        renderForm();
      },
    });
  }

  function renderProfileBody(targetEl) {
    if (!targetEl) return;
    const cardCls = isAuthenticated
      ? 'cb-pane cb-land'
      : 'bg-white border border-[rgba(10,10,10,0.1)] rounded-[16px]';
    const oceanCls = isAuthenticated
      ? 'cb-ocean cb-land'
      : 'bg-[#0A0A0A] text-white rounded-[16px]';

    if (loading && !supplier) {
      targetEl.innerHTML = `
        <div class="${cardCls} p-10 text-center flex flex-col items-center gap-2">
          <p class="text-[15px] font-semibold">Loading supplier profile...</p>
          <p class="text-[13px] opacity-65">Fetching GLEC v3 emissions benchmark and verified dispatches.</p>
        </div>
      `;
      return;
    }

    if (!supplier) {
      targetEl.innerHTML = `
        <div class="${cardCls} p-10 text-center flex flex-col items-center gap-3">
          <h2 class="text-[18px] font-bold">Supplier profile not found</h2>
          <p class="text-[13.5px] opacity-75">Select an active supplier organization from the public directory.</p>
          <button type="button" id="cb-sup-notfound-back" class="${isAuthenticated ? 'cb-btn cb-btn-ink cb-btn-sm' : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A0A0A] text-white text-[13px] font-semibold cursor-pointer'}">
            ${icon('arrowLeft', 14)}
            Back to Directory
          </button>
        </div>
      `;
      targetEl.querySelector('#cb-sup-notfound-back')?.addEventListener('click', () => goBack('directory'));
      return;
    }

    const series = Array.isArray(supplier.intensitySeries) ? supplier.intensitySeries : [];
    const hasTrend = series.some((b) => Number(b.value) > 0);
    const maxVal = Math.max(...series.map((b) => Number(b.value) || 0), 1);

    targetEl.innerHTML = `
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="cb-sup-back" class="${isAuthenticated ? 'cb-btn cb-btn-ghost cb-btn-sm' : 'inline-flex items-center gap-1.5 text-[14px] font-medium text-[#525252] hover:text-[#0A0A0A] cursor-pointer'}">
            ${icon('arrowLeft', 15)}
            Back to Directory
          </button>

          <button type="button" id="cb-sup-req-btn" class="${isAuthenticated ? 'cb-btn cb-btn-ink' : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A0A0A] text-white text-[13px] font-semibold hover:bg-[#14532D] transition-colors cursor-pointer'}">
            ${icon('mail', 15)}
            Request Scope 3 Data
          </button>
        </div>

        <section class="${cardCls} p-6 flex flex-col md:flex-row md:items-center justify-between gap-5" style="--cb-i:0">
          <div class="flex items-start gap-4">
            ${avatarHtml(initialsOf(supplier.name) || 'SP', 152, 56)}
            <div class="flex flex-col gap-1.5">
              <span class="font-mono text-xs font-semibold" style="${isAuthenticated ? 'color:var(--cb-primary-ink)' : 'color:#14532D'}">
                PUBLIC SUPPLIER PROFILE · ${esc((supplier.verificationStatus || 'Self-reported').toUpperCase())}
              </span>
              <h2 class="text-[22px] font-bold tracking-[-0.02em]">${esc(supplier.name)}</h2>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] opacity-75">
                <span class="inline-flex items-center gap-1.5">${icon('factory', 15)}${esc(supplier.industry || 'Logistics')}</span>
                <span class="inline-flex items-center gap-1.5">${icon('mapPin', 15)}${esc(supplier.location || '—')}</span>
                <span class="inline-flex items-center gap-1.5">${icon('users', 15)}Cohort: ${esc(supplier.peerCohort || 'Freight SMEs')}</span>
                <span class="inline-flex items-center gap-1.5">${icon('calendar', 15)}${supplier.shipmentCount ?? 0} shipments logged</span>
              </div>
            </div>
          </div>

          <span class="text-xs font-bold shrink-0 self-start md:self-center" style="color:${isAuthenticated ? 'var(--cb-up)' : '#14532D'}">
            ${supplier.score == null ? esc(supplier.rankLabel || 'No shipments logged') : `${supplier.score}/100 Peer-relative`}
          </span>
        </section>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section class="${oceanCls} lg:col-span-4 p-5 flex flex-col justify-between gap-4" style="--cb-i:1">
            <h3 class="text-[15px] font-semibold">Peer Sustainability Score</h3>
            ${gaugeHtml(supplier.score, null)}
            <p class="text-xs opacity-80">Formula: Total CO₂e ÷ Total Tons Shipped, indexed against ${esc(supplier.peerCohort || 'industry peers')}.</p>
          </section>

          <section class="${cardCls} lg:col-span-5 p-5 flex flex-col justify-between gap-4" style="--cb-i:2">
            <div>
              <h3 class="text-[15px] font-semibold">Emissions Intensity Trend</h3>
              <p class="text-xs opacity-70">kg CO₂e per ton shipped (${esc(supplier.industry || 'Logistics')})</p>
            </div>
            ${
              hasTrend
                ? `
              <div class="h-44 pt-4 flex items-end gap-5 border-b border-[var(--cb-line,rgba(0,0,0,.08))] pb-2">
                ${series
                  .map((bar) => {
                    const val = Number(bar.value) || 0;
                    const hPct = val > 0 ? Math.max(18, Math.round((val / maxVal) * 82)) : 6;
                    return `
                      <div class="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <span class="font-mono text-xs font-semibold tabular-nums">${val.toFixed(1)}</span>
                        <div class="w-full max-w-[38px] rounded-full ${
                          isAuthenticated
                            ? bar.isHighlight ? 'cb-lens' : 'cb-hatch'
                            : bar.isHighlight ? 'bg-[#14532D]' : 'bg-[#E5E7EB]'
                        }" style="height:${hPct}%"></div>
                        <span class="text-[11px] ${bar.isHighlight ? 'font-semibold' : 'opacity-65'}">${esc(bar.label)}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
                : `
              <div class="h-44 grid place-items-center text-center border-b border-[var(--cb-line,rgba(0,0,0,.08))] pb-2">
                <p class="text-xs opacity-65 max-w-[240px]">Monthly intensity trend will populate as dated shipments are logged for this supplier.</p>
              </div>
            `
            }
          </section>

          <div class="lg:col-span-3 grid gap-4">
            <section class="${cardCls} p-5 flex items-center justify-between gap-4" style="--cb-i:3">
              <div>
                <p class="font-mono text-[11px] opacity-65">DATA QUALITY</p>
                <p class="mt-1 text-[22px] font-bold tabular-nums">${supplier.aiExtractedPct == null ? '0%' : `${supplier.aiExtractedPct}%`}</p>
                <p class="text-xs opacity-75">AI-extracted invoices</p>
              </div>
              ${miniRingHtml(supplier.aiExtractedPct == null ? 0 : supplier.aiExtractedPct / 100)}
            </section>

            <section class="${cardCls} p-5 flex flex-col justify-center gap-1" style="--cb-i:4">
              <p class="font-mono text-[11px] opacity-65">VERIFIED LEDGER</p>
              <p class="text-[22px] font-bold tabular-nums">${supplier.verifiedDocsCount == null ? '0 docs' : `${supplier.verifiedDocsCount} docs`}</p>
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

  function loadCompany() {
    if (!selectedSupplierId) {
      loading = false;
      renderProfileBody(targetMountEl);
      return;
    }
    apiGetCompany(selectedSupplierId)
      .then((res) => {
        if (res?.company) {
          const c = res.company;
          supplier = {
            id: c.id,
            name: c.name,
            industry: c.industry || 'Logistics',
            location: c.location || '—',
            peerCohort: c.peerCohort || `${c.industry || 'Logistics'} SMEs`,
            shipmentCount: c.shipmentCount ?? 0,
            score: c.score ?? null,
            rankLabel: c.rankLabel || 'No shipments logged',
            verificationStatus: c.verificationStatus || (c.verifiedDocsCount > 0 ? 'Verified' : 'Self-reported'),
            aiExtractedPct: c.aiVerifiedPct ?? 0,
            verifiedDocsCount: c.verifiedDocsCount ?? 0,
            lastVerifiedAt: c.lastVerifiedAt || '',
            intensitySeries: Array.isArray(c.intensitySeries) ? c.intensitySeries : [],
          };
        }
      })
      .catch(() => {
        // Retain local match if present
      })
      .finally(() => {
        loading = false;
        if (targetMountEl?.isConnected) renderProfileBody(targetMountEl);
      });
  }

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'supplier-profile',
      title: supplier?.name || 'Supplier Profile',
      renderContent: (el) => {
        targetMountEl = el;
        renderProfileBody(el);
        loadCompany();
      },
    });
    return;
  }

  container.innerHTML = `
    <div class="ct-landing min-h-screen flex flex-col">
      ${renderPublicHeaderHtml({ activeRoute: 'directory', isAuthenticated })}
      <main id="cb-public-sup-main" class="ct-container py-8 flex-1"></main>
      ${renderSiteFooterHtml()}
    </div>
  `;

  bindPublicHeader(container);
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
  targetMountEl = container.querySelector('#cb-public-sup-main');
  renderProfileBody(targetMountEl);
  loadCompany();
}

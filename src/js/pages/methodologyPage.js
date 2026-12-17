import { getState, goBack, navigate, openVerification } from '../store.js';
import { bindSiteFooter, icon, renderSiteFooterHtml } from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

function methodologyGridHtml(isCorbel) {
  const cardCls = isCorbel
    ? 'cb-pane cb-land p-6 flex flex-col gap-3'
    : 'p-6 flex flex-col gap-3 bg-surface border border-outline-variant rounded-md shadow-sm';
  const codeBoxCls = isCorbel
    ? 'cb-well rounded-[14px] p-3.5'
    : 'rounded bg-surface-container-low border border-outline-variant p-3.5';

  return `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section class="${cardCls}" style="--cb-i:0">
        <span class="font-mono text-xs font-semibold opacity-75">01. Boundary</span>
        <h2 class="text-[17px] font-semibold">Scope 3 Categories Covered</h2>
        <ul class="flex flex-col gap-2 text-[14px] opacity-85">
          <li class="flex items-start gap-2">${icon('check', 16, 'mt-1 flex-none')}<span><strong>Category 4:</strong> Upstream Transportation and Distribution</span></li>
          <li class="flex items-start gap-2">${icon('check', 16, 'mt-1 flex-none')}<span><strong>Category 9:</strong> Downstream Transportation and Distribution</span></li>
        </ul>
      </section>

      <section class="${cardCls}" style="--cb-i:1">
        <span class="font-mono text-xs font-semibold opacity-75">02. Formula</span>
        <h2 class="text-[17px] font-semibold">Calculation Formula</h2>
        <div class="${codeBoxCls}">
          <code class="font-mono text-xs font-semibold">CO₂e = Weight × Distance × Emission Factor</code>
        </div>
        <p class="text-[13px] opacity-80">Weight in metric tons, distance in km (OSRM road routing or port/rail corridors), and factors in kg CO₂e per ton-km.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:2">
        <span class="font-mono text-xs font-semibold opacity-75">03. Factors</span>
        <h2 class="text-[17px] font-semibold">Emission Factor Sources</h2>
        <p class="text-[14px] opacity-85">All default well-to-wheel (WTW) emission factors are sourced from <strong>GLEC Framework v3</strong> and <strong>ISO 14083</strong>. Every report records the exact factor version used.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:3">
        <span class="font-mono text-xs font-semibold opacity-75">04. Uncertainty</span>
        <h2 class="text-[17px] font-semibold">Uncertainty (±12% Band)</h2>
        <p class="text-[14px] opacity-85">Activity-based freight calculations carry a <strong>±12% uncertainty band</strong> to account for vehicle load factors, empty backhauls, and regional fuel mix variations.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:4">
        <span class="font-mono text-xs font-semibold opacity-75">05. Provenance</span>
        <h2 class="text-[17px] font-semibold">Data Provenance</h2>
        <p class="text-[14px] opacity-85">Shipments are tagged as <strong>AI-extracted</strong> (from uploaded invoices with human confirmation) or <strong>Manual</strong>. Reports are sealed with <strong>SHA-256 hashing</strong>.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:5">
        <span class="font-mono text-xs font-semibold opacity-75">06. Scope Limit</span>
        <h2 class="text-[17px] font-semibold">Limitations</h2>
        <p class="text-[14px] opacity-85">CarbonTrack produces traceable emissions reports for buyer procurement and internal reduction planning. It is <strong>not a certified audit</strong> or third-party assurance statement.</p>
      </section>
    </div>
  `;
}

export function renderMethodologyPage(container) {
  const { isAuthenticated } = getState();

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'methodology',
      title: 'GLEC Methodology',
      renderContent: (contentEl) => {
        contentEl.innerHTML = `
          <div class="flex flex-col gap-4">
            <div class="flex items-center justify-between gap-3">
              <button type="button" id="cb-meth-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
              <span class="cb-faint font-mono text-xs">GLEC Framework v3 · ISO 14083</span>
            </div>
            ${methodologyGridHtml(true)}
          </div>
        `;
        contentEl.querySelector('#cb-meth-back')?.addEventListener('click', () => goBack('dashboard'));
      },
    });
    return;
  }

  container.innerHTML = `
    <div class="min-h-screen flex flex-col bg-background">
      <header class="bg-surface border-b border-outline-variant sticky top-0 z-30">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button type="button" data-nav="landing" class="flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap">
            <span class="w-7 h-7 rounded-sm bg-primary text-on-primary flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">eco</span>
            </span>
            <span class="font-headline text-title-lg text-on-surface tracking-tight">CarbonTrack</span>
          </button>
          <nav class="flex items-center gap-6">
            <button type="button" data-verify class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Verification</button>
            <button type="button" data-nav="directory" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Directory</button>
          </nav>
          <button type="button" data-nav="landing" class="px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover cursor-pointer whitespace-nowrap shrink-0">Sign In</button>
        </div>
      </header>

      <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <div class="flex items-center justify-between">
          <button type="button" id="ct-meth-pub-back" class="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap">
            ${icon('arrowLeft', 15)}
            <span>Back</span>
          </button>
        </div>
        <header>
          <div class="flex items-center gap-2 mb-1 font-mono text-mono-sm text-on-surface-variant">
            <span>Accounting Specification</span>
            <span aria-hidden="true">·</span>
            <span class="text-primary">GLEC v3 · ISO 14083</span>
          </div>
          <h1 class="font-headline text-headline-lg text-on-surface">How We Calculate Emissions</h1>
        </header>
        ${methodologyGridHtml(false)}
      </main>

      ${renderSiteFooterHtml()}
    </div>
  `;

  container.querySelector('#ct-meth-pub-back')?.addEventListener('click', () => goBack('landing'));
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  container.querySelectorAll('[data-verify]').forEach((el) => {
    el.addEventListener('click', () => openVerification());
  });
  bindSiteFooter(container);
}

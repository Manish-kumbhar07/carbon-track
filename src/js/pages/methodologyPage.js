import { getState, goBack, navigate } from '../store.js';
import {
  bindPublicHeader,
  bindSiteFooter,
  icon,
  renderPublicHeaderHtml,
  renderSiteFooterHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

function methodologyGridHtml(isCorbel) {
  const cardCls = isCorbel
    ? 'cb-pane cb-land p-6 flex flex-col gap-3'
    : 'p-6 flex flex-col gap-3 bg-white border border-black/10 rounded-[12px] shadow-sm';
  const codeBoxCls = isCorbel
    ? 'cb-well rounded-[14px] p-3.5'
    : 'rounded-[8px] bg-[#F4F5F3] border border-black/8 p-3.5';

  return `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section class="${cardCls}" style="--cb-i:0">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">01. Boundary</span>
        <h2 class="text-[17px] font-semibold">Scope 3 Categories Covered</h2>
        <ul class="flex flex-col gap-2 text-[14px] opacity-85">
          <li class="flex items-start gap-2">${icon('check', 16, 'mt-1 flex-none')}<span><strong>Category 4:</strong> Upstream Transportation and Distribution</span></li>
          <li class="flex items-start gap-2">${icon('check', 16, 'mt-1 flex-none')}<span><strong>Category 9:</strong> Downstream Transportation and Distribution</span></li>
        </ul>
      </section>

      <section class="${cardCls}" style="--cb-i:1">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">02. Formula</span>
        <h2 class="text-[17px] font-semibold">Calculation Formula</h2>
        <div class="${codeBoxCls}">
          <code class="font-mono text-xs font-semibold">CO₂e = Weight × Distance × Emission Factor</code>
        </div>
        <p class="text-[13px] opacity-80">Weight in metric tons, distance in km across road, rail, sea, or air freight corridors, and factors in kg CO₂e per ton-km.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:2">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">03. Factors</span>
        <h2 class="text-[17px] font-semibold">Emission Factor Sources</h2>
        <p class="text-[14px] opacity-85">All default well-to-wheel (WTW) emission factors are sourced from <strong>GLEC Framework v3</strong> and <strong>ISO 14083</strong>. Every report records the exact factor version used.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:3">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">04. Uncertainty</span>
        <h2 class="text-[17px] font-semibold">Uncertainty (±12% Band)</h2>
        <p class="text-[14px] opacity-85">Activity-based freight calculations carry a <strong>±12% uncertainty band</strong> to account for vehicle load factors, empty backhauls, and regional fuel mix variations.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:4">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">05. Provenance</span>
        <h2 class="text-[17px] font-semibold">Data Provenance</h2>
        <p class="text-[14px] opacity-85">Shipments are tagged as <strong>AI-extracted</strong> (from uploaded invoices with human confirmation) or <strong>Manual</strong>. Reports are sealed with <strong>SHA-256 hashing</strong>.</p>
      </section>

      <section class="${cardCls}" style="--cb-i:5">
        <span class="font-mono text-xs font-semibold ${isCorbel ? 'opacity-75' : 'text-[#14532D]'}">06. Scope Limit</span>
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
    <div class="ct-landing min-h-screen flex flex-col">
      ${renderPublicHeaderHtml({ activeRoute: 'methodology', isAuthenticated })}

      <main class="flex-1 ct-container py-8 flex flex-col gap-6">
        <div class="flex items-center justify-between">
          <button type="button" id="ct-meth-pub-back" class="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#525252] hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap">
            ${icon('arrowLeft', 15)}
            <span>Back</span>
          </button>
        </div>
        <header>
          <div class="flex items-center gap-2 mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4B5563]">
            <span>Accounting Specification</span>
            <span aria-hidden="true">·</span>
            <span class="text-[#14532D]">GLEC v3 · ISO 14083</span>
          </div>
          <h1 class="text-[clamp(1.6rem,3vw,2.25rem)] font-bold tracking-[-0.03em] text-[#0A0A0A]">How We Calculate Emissions</h1>
        </header>
        ${methodologyGridHtml(false)}
      </main>

      ${renderSiteFooterHtml()}
    </div>
  `;

  bindPublicHeader(container);
  container.querySelector('#ct-meth-pub-back')?.addEventListener('click', () => goBack('landing'));
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
}

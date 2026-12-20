import { completeOnboarding, getPendingRegistration, goBack, navigate } from '../store.js';
import { esc, icon } from '../ui.js';

const INDUSTRIES = [
  'Furniture & Wood',
  'Textile',
  'Automotive Components',
  'Steel',
  'Logistics',
  'Other',
];

export function renderOnboardingPage(container) {
  const { email, hasPassword } = getPendingRegistration();

  container.innerHTML = `
    <div class="ct-landing min-h-screen flex flex-col bg-[#F4F6F3]">
      <header class="ct-nav-header">
        <div class="ct-nav-shell">
          <div class="ct-nav-inner">
            <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
              <span class="ct-brand-mark ct-brand-mark-lg" aria-hidden="true">${icon('leaf', 18)}</span>
              <span class="ct-nav-divider" aria-hidden="true"></span>
              <span class="ct-brand-text">
                <span class="ct-brand-name">CarbonTrack</span>
                <span class="ct-brand-sub">India's Carbon Intelligence Platform</span>
              </span>
            </button>
            <div class="hidden md:flex items-center justify-center">
              <span class="text-[12.5px] font-medium text-[#4B5563]">Supplier Workspace Onboarding · Step 2 of 2</span>
            </div>
            <div class="ct-nav-actions">
              <button type="button" data-onboard-back class="ct-btn ct-btn-ghost">
                ${icon('arrowLeft', 15)}
                <span>Back</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="flex-1 pt-[76px] flex items-center justify-center px-4 py-10 sm:py-14">
        <div class="w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] rounded-[18px] overflow-hidden border border-[#0E3B22]/15 bg-white shadow-[0_24px_60px_-24px_rgba(6,26,15,0.22)]">
          <!-- Deep Forest Editorial Side Panel -->
          <aside class="relative overflow-hidden bg-gradient-to-br from-[#0E3B22] via-[#0B311C] to-[#062012] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div class="relative z-10">
              <span class="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-[0.06em] text-[#86EFAC]">
                ${icon('building', 14)}
                <span>Organization Setup</span>
              </span>
              <h2 class="mt-4 text-[26px] sm:text-[30px] font-bold tracking-[-0.03em] leading-[1.15] text-white">
                Almost ready to launch your ledger.
              </h2>
              <p class="mt-3 text-[14px] leading-relaxed text-white/75">
                Tell us your organization name, sector cohort, and primary hub so peer benchmarks and report headers stay accurate.
              </p>

              <div class="mt-7 rounded-[12px] border border-white/15 bg-white/5 p-4 flex flex-col gap-2 text-[13px] text-white/85">
                <div class="flex items-center gap-2 text-[#86EFAC] font-semibold text-[12px] font-mono uppercase tracking-[0.04em]">
                  ${icon('checkCircle', 14)}
                  <span>Step 1 Completed</span>
                </div>
                <p class="text-white/80 leading-snug">
                  ${email ? `Credentials staged for <strong class="text-white">${esc(email)}</strong>.` : 'Finish configuring your organization details to enter the dashboard.'}
                </p>
              </div>
            </div>

            <div class="relative z-10 pt-5 border-t border-white/15 flex items-center justify-between text-[12px] text-[#86EFAC]/90 font-mono">
              <span>Private Workspace</span>
              <span>Editable Anytime</span>
            </div>

            <svg class="pointer-events-none absolute -bottom-10 -right-12 w-72 h-72 opacity-[0.09]" viewBox="0 0 200 200" fill="none" aria-hidden="true">
              <path d="M20 180 C30 90, 95 30, 185 15 C170 105, 110 165, 20 180 Z" stroke="#86EFAC" stroke-width="2.5" />
              <path d="M20 180 C75 125, 130 70, 180 22" stroke="#86EFAC" stroke-width="2" />
            </svg>
          </aside>

          <!-- Crisp Organization Form Panel -->
          <section class="p-7 sm:p-10 flex flex-col justify-center">
            <div class="flex flex-col gap-2.5 mb-7">
              <div class="flex items-center justify-between">
                <span class="font-mono text-[11.5px] font-semibold text-[#0E3B22] uppercase tracking-[0.04em]">Step 2 of 2</span>
                <span class="text-[12px] font-medium text-[#4B5563]">Organization Profile</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-[#E5EBE7] overflow-hidden" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
                <div class="w-full h-full bg-gradient-to-r from-[#0E3B22] to-[#15803D] rounded-full"></div>
              </div>
            </div>

            <header class="mb-6">
              <h1 class="text-[24px] font-bold tracking-[-0.025em] text-[#0D2227]">Set up your organization</h1>
              <p class="text-[14px] text-[#4B5563] mt-1.5">
                ${email ? `Configuring workspace for <strong class="text-[#0D2227]">${esc(email)}</strong>.` : 'Configure your company profile for peer benchmarking.'}
              </p>
            </header>

            ${
              !hasPassword
                ? `
              <div role="alert" class="rounded-[10px] border border-red-200 bg-red-50 p-4 flex flex-col gap-3 text-[13px] text-red-900">
                <p>Your Step 1 credentials were cleared on page refresh. Return to Step 1 to enter your email and password before continuing.</p>
                <button type="button" data-nav="register" class="inline-flex items-center justify-center self-start h-[40px] px-4 rounded-[8px] bg-[#0E3B22] text-white text-[13px] font-semibold hover:bg-[#0A2E1A] cursor-pointer">Return to Step 1 →</button>
              </div>
            `
                : `
              <form id="ct-onboard-form" class="flex flex-col gap-4">
                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-semibold text-[#0D2227]">Company Name</span>
                  <input type="text" name="companyName" value="" placeholder="e.g. Apex Timber Exports" required class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] placeholder:text-[#6B7280] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15" />
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-semibold text-[#0D2227]">Industry Cohort</span>
                  <select name="industry" required class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15">
                    <option value="" selected disabled>Select industry</option>
                    ${INDUSTRIES.map((ind) => `<option value="${esc(ind)}">${esc(ind)}</option>`).join('')}
                  </select>
                </label>

                <div class="rounded-[10px] bg-[#EDF6F0] p-3.5 flex items-start gap-2.5 border border-[#15803D]/15">
                  <span class="text-[#0E3B22] mt-0.5 shrink-0">${icon('info', 16)}</span>
                  <p class="text-[12.5px] text-[#284235] leading-relaxed">Your industry cohort is used to benchmark freight carbon intensity fairly against similar suppliers.</p>
                </div>

                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-semibold text-[#0D2227]">Primary Hub Location</span>
                  <input type="text" name="location" value="" placeholder="e.g. Bengaluru, IN" required class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] placeholder:text-[#6B7280] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15" />
                </label>

                <p id="ct-onboard-err" role="alert" class="hidden text-[12.5px] text-[#991B1B] bg-[#FEE2E2] px-3 py-2.5 rounded-[8px]"></p>

                <div class="mt-2 flex items-center gap-3">
                  <button type="button" data-onboard-back class="h-[46px] px-4 rounded-[10px] border border-[#0E3B22]/20 bg-white text-[14px] font-semibold text-[#0D2227] hover:bg-[#F1F6F2] transition-colors cursor-pointer">← Back</button>
                  <button type="submit" id="ct-onboard-submit" class="h-[46px] flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#0E3B22] text-white text-[14.5px] font-semibold hover:bg-[#0A2E1A] transition-colors cursor-pointer">Create Organization →</button>
                </div>
              </form>
            `
            }
          </section>
        </div>
      </main>
    </div>
  `;

  container.querySelectorAll('[data-onboard-back]').forEach((el) => {
    el.addEventListener('click', () => goBack('register'));
  });
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  const form = container.querySelector('#ct-onboard-form');
  const errEl = container.querySelector('#ct-onboard-err');
  const submitBtn = container.querySelector('#ct-onboard-submit');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl?.classList.add('hidden');
    if (!form.industry.value) {
      if (errEl) {
        errEl.textContent = 'Please select your industry cohort.';
        errEl.classList.remove('hidden');
      }
      return;
    }
    const origText = submitBtn?.textContent || 'Create Organization →';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating workspace...';
    }
    try {
      await completeOnboarding({
        companyName: form.companyName.value,
        industry: form.industry.value,
        location: form.location.value,
      });
    } catch (err) {
      if (errEl) {
        errEl.textContent = err?.message || 'Unable to create organization.';
        errEl.classList.remove('hidden');
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }
  });
}

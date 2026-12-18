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
    <div class="ct-landing min-h-screen flex flex-col">
      <header class="ct-nav-header">
        <div class="ct-container ct-nav-inner">
          <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
            <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
            <span>CarbonTrack</span>
          </button>
          <div class="ct-nav-actions">
            <button type="button" data-onboard-back class="ct-btn ct-btn-ghost">← Back</button>
          </div>
        </div>
      </header>

      <main class="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div class="w-full max-w-md flex flex-col gap-5">
          <section class="bg-white border border-black/10 rounded-[10px] shadow-sm overflow-hidden">
            <div class="px-6 py-4 bg-[#F4F5F3] border-b border-black/8 flex flex-col gap-2.5">
              <div class="flex items-center justify-between">
                <span class="font-mono text-xs font-semibold text-[#14532D]">Step 2 of 2</span>
                <span class="text-xs font-medium text-[#4B5563]">Organization Profile</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-black/10 overflow-hidden" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
                <div class="w-full h-full bg-[#0A0A0A] rounded-full"></div>
              </div>
            </div>

            <div class="p-6 sm:p-8">
              <header class="mb-6">
                <h1 class="text-[22px] font-semibold tracking-[-0.02em] text-[#0A0A0A]">Set up your organization</h1>
                <p class="text-[14px] text-[#4B5563] mt-1">
                  ${email ? `Configuring workspace for <strong>${esc(email)}</strong>.` : 'Configure your company profile for peer benchmarking.'}
                </p>
              </header>

              ${
                !hasPassword
                  ? `
                <div role="alert" class="rounded-[8px] border border-red-200 bg-red-50 p-4 flex flex-col gap-3 text-[13px] text-red-900">
                  <p>Your Step 1 credentials were cleared on page refresh. Return to Step 1 to enter your email and password before continuing.</p>
                  <button type="button" data-nav="register" class="ct-btn ct-btn-primary self-start">Return to Step 1 →</button>
                </div>
              `
                  : `
                <form id="ct-onboard-form" class="flex flex-col gap-4">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-[13px] font-medium text-[#0A0A0A]">Company Name</span>
                    <input type="text" name="companyName" value="" placeholder="e.g. Apex Timber Exports" required class="ct-hero-input" style="height: 40px;"/>
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-[13px] font-medium text-[#0A0A0A]">Industry Cohort</span>
                    <select name="industry" required class="ct-hero-input" style="height: 40px;">
                      <option value="" selected disabled>Select industry</option>
                      ${INDUSTRIES.map((ind) => `<option value="${esc(ind)}">${esc(ind)}</option>`).join('')}
                    </select>
                  </label>

                  <div class="rounded-[8px] bg-[#F4F5F3] p-3 flex items-start gap-2.5 border border-black/8">
                    <span class="text-[#14532D] mt-0.5 shrink-0">${icon('info', 16)}</span>
                    <p class="text-[12.5px] text-[#4B5563] leading-relaxed">Your industry is used to benchmark freight carbon intensity fairly against peer SMEs.</p>
                  </div>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-[13px] font-medium text-[#0A0A0A]">Primary Hub Location</span>
                    <input type="text" name="location" value="" placeholder="e.g. Bengaluru, IN" required class="ct-hero-input" style="height: 40px;"/>
                  </label>

                  <p id="ct-onboard-err" role="alert" class="hidden text-[12.5px] text-[#991B1B] bg-[#FEE2E2] px-3 py-2 rounded-[6px]"></p>

                  <div class="mt-2 flex items-center gap-3">
                    <button type="button" data-onboard-back class="ct-btn ct-btn-secondary">← Back</button>
                    <button type="submit" id="ct-onboard-submit" class="ct-btn ct-btn-primary flex-1">Create Organization →</button>
                  </div>
                </form>
              `
              }
            </div>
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

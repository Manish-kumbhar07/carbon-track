import { completeOnboarding, goBack, navigate } from '../store.js';
import { esc } from '../ui.js';

const INDUSTRIES = [
  'Furniture & Wood',
  'Textile',
  'Automotive Components',
  'Steel',
  'Logistics',
  'Other',
];

export function renderOnboardingPage(container) {
  container.innerHTML = `
    <main class="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-background">
      <div class="w-full max-w-md flex flex-col gap-6">
        <div class="flex items-center justify-between gap-4">
          <button type="button" data-onboard-back class="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Back</span>
          </button>
          <button type="button" data-nav="landing" class="flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <span class="w-7 h-7 rounded-sm bg-primary text-on-primary flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">eco</span>
            </span>
            <span class="font-headline text-title-lg text-on-surface tracking-tight">CarbonTrack</span>
          </button>
          <span class="w-12" aria-hidden="true"></span>
        </div>

        <section class="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
          <div class="px-6 py-4 bg-surface-container-low border-b border-outline-variant flex flex-col gap-2.5">
            <div class="flex items-center justify-between">
              <span class="font-mono text-mono-sm text-primary">Step 2 of 2</span>
              <span class="font-label text-label-sm text-on-surface-variant">Organization Profile</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-outline-variant overflow-hidden" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
              <div class="w-full h-full bg-primary rounded-full"></div>
            </div>
          </div>

          <div class="p-6 sm:p-8">
            <header class="mb-6">
              <h1 class="font-headline text-headline-md text-on-surface">Set up your organization</h1>
              <p class="font-body text-body-md text-on-surface-variant mt-1">Configure your company profile for peer benchmarking.</p>
            </header>

            <form id="ct-onboard-form" class="flex flex-col gap-4">
              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Company Name</span>
                <input type="text" name="companyName" value="" placeholder="Enter company name" required class="w-full rounded border border-outline bg-surface px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"/>
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Industry</span>
                <select name="industry" class="w-full rounded border border-outline bg-surface px-3.5 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none">
                  <option value="" selected disabled>Select industry</option>
                  ${INDUSTRIES.map((ind) => `<option value="${esc(ind)}">${esc(ind)}</option>`).join('')}
                </select>
              </label>

              <div class="rounded bg-surface-container-low p-3 flex items-start gap-2.5 border border-outline-variant">
                <span class="material-symbols-outlined text-primary text-[18px] mt-0.5 shrink-0" aria-hidden="true">info</span>
                <p class="font-body text-body-sm text-on-surface-variant">Your industry is used to compare your performance only against peer companies.</p>
              </div>

              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Primary Location</span>
                <div class="relative flex items-center">
                  <span class="material-symbols-outlined text-on-surface-variant text-[18px] absolute left-3 pointer-events-none" aria-hidden="true">location_on</span>
                  <input type="text" name="location" value="" placeholder="Enter primary location" required class="w-full rounded border border-outline bg-surface pl-10 pr-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"/>
                </div>
              </label>

              <div class="mt-2 flex items-center gap-3">
                <button type="button" data-onboard-back class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded border border-outline bg-surface text-on-surface font-label text-label-lg hover:bg-surface-container transition-colors duration-state-change cursor-pointer whitespace-nowrap">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
                  <span>Back</span>
                </button>
                <button type="submit" class="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors duration-state-change cursor-pointer whitespace-nowrap">
                  <span>Create Organization</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  `;

  container.querySelectorAll('[data-onboard-back]').forEach((el) => {
    el.addEventListener('click', () => goBack('register'));
  });
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  const form = container.querySelector('#ct-onboard-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await completeOnboarding({
        companyName: form.companyName.value,
        industry: form.industry.value,
        location: form.location.value,
      });
    } catch (err) {
      alert(err?.message || 'Unable to create organization.');
    }
  });
}

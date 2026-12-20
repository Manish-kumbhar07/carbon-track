import { getState, goBack, navigate, startRegister } from '../store.js';
import { esc, icon } from '../ui.js';

export function renderRegisterPage(container) {
  const { pendingEmail } = getState();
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
              <span class="text-[12.5px] font-medium text-[#4B5563]">Supplier Workspace Onboarding · Step 1 of 2</span>
            </div>
            <div class="ct-nav-actions">
              <button type="button" id="ct-reg-back" class="ct-btn ct-btn-ghost">
                ${icon('arrowLeft', 15)}
                <span>Back to Home</span>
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
                ${icon('shieldCheck', 14)}
                <span>GLEC v3 · ISO 14083</span>
              </span>
              <h2 class="mt-4 text-[26px] sm:text-[30px] font-bold tracking-[-0.03em] leading-[1.15] text-white">
                Turn carrier bills into verified Scope 3 reports.
              </h2>
              <p class="mt-3 text-[14px] leading-relaxed text-white/75">
                Create your organization workspace to log shipments, compare lower-carbon freight modes, and seal SHA-256 disclosure PDFs.
              </p>

              <ul class="mt-7 flex flex-col gap-3.5 text-[13.5px] text-white/90">
                <li class="flex items-start gap-2.5">
                  <span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#86EFAC]/20 text-[#86EFAC]">${icon('check', 12)}</span>
                  <span>Deterministic mass × distance × GLEC factor math</span>
                </li>
                <li class="flex items-start gap-2.5">
                  <span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#86EFAC]/20 text-[#86EFAC]">${icon('check', 12)}</span>
                  <span>Official ±12% uncertainty band on every statement</span>
                </li>
                <li class="flex items-start gap-2.5">
                  <span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#86EFAC]/20 text-[#86EFAC]">${icon('check', 12)}</span>
                  <span>Instant public SHA-256 fingerprint verification</span>
                </li>
              </ul>
            </div>

            <div class="relative z-10 pt-5 border-t border-white/15 flex items-center justify-between text-[12px] text-[#86EFAC]/90 font-mono">
              <span>6 Freight Modes</span>
              <span>Zero Spreadsheets</span>
            </div>

            <svg class="pointer-events-none absolute -bottom-10 -right-12 w-72 h-72 opacity-[0.09]" viewBox="0 0 200 200" fill="none" aria-hidden="true">
              <path d="M20 180 C30 90, 95 30, 185 15 C170 105, 110 165, 20 180 Z" stroke="#86EFAC" stroke-width="2.5" />
              <path d="M20 180 C75 125, 130 70, 180 22" stroke="#86EFAC" stroke-width="2" />
            </svg>
          </aside>

          <!-- Crisp Form Panel -->
          <section class="p-7 sm:p-10 flex flex-col justify-center">
            <div class="flex flex-col gap-2.5 mb-7">
              <div class="flex items-center justify-between">
                <span class="font-mono text-[11.5px] font-semibold text-[#0E3B22] uppercase tracking-[0.04em]">Step 1 of 2</span>
                <span class="text-[12px] font-medium text-[#4B5563]">Account Credentials</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-[#E5EBE7] overflow-hidden" role="progressbar" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100">
                <div class="w-1/2 h-full bg-gradient-to-r from-[#0E3B22] to-[#15803D] rounded-full"></div>
              </div>
            </div>

            <header class="mb-6">
              <h1 class="text-[24px] font-bold tracking-[-0.025em] text-[#0D2227]">Create your account</h1>
              <p class="text-[14px] text-[#4B5563] mt-1.5">Enter your work credentials to configure your supplier workspace.</p>
            </header>

            <form id="ct-reg-form" class="flex flex-col gap-4">
              <label class="flex flex-col gap-1.5">
                <span class="text-[13px] font-semibold text-[#0D2227]">Work Email</span>
                <input type="email" name="email" value="${esc(pendingEmail || '')}" placeholder="name@company.com" required autocomplete="email" class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] placeholder:text-[#6B7280] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15" />
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="text-[13px] font-semibold text-[#0D2227]">Password</span>
                <input type="password" name="password" placeholder="Minimum 8 characters" required autocomplete="new-password" class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] placeholder:text-[#6B7280] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15" />
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="text-[13px] font-semibold text-[#0D2227]">Confirm Password</span>
                <input type="password" name="confirmPassword" placeholder="Re-enter your password" required autocomplete="new-password" class="w-full h-[44px] px-3.5 rounded-[9px] border border-[#0E3B22]/20 bg-[#F9FBFA] text-[14px] text-[#0D2227] placeholder:text-[#6B7280] focus:outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/15" />
              </label>

              <p id="ct-reg-err" role="alert" class="hidden text-[12.5px] text-[#991B1B] bg-[#FEE2E2] px-3 py-2.5 rounded-[8px]"></p>

              <button type="submit" class="mt-2 w-full h-[46px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#0E3B22] text-white text-[14.5px] font-semibold hover:bg-[#0A2E1A] transition-colors cursor-pointer">
                <span>Continue to Organization Setup</span>
                ${icon('arrowRight', 15)}
              </button>
            </form>

            <div class="mt-6 pt-5 border-t border-black/10 flex items-center justify-between text-[13px]">
              <span class="text-[#4B5563]">Already have an account?</span>
              <button type="button" data-nav="landing" class="font-semibold text-[#15803D] hover:underline cursor-pointer">Sign In →</button>
            </div>
          </section>
        </div>
      </main>
    </div>
  `;

  container.querySelector('#ct-reg-back')?.addEventListener('click', () => goBack('landing'));
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  const form = container.querySelector('#ct-reg-form');
  const errEl = container.querySelector('#ct-reg-err');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = form.email.value;
    const password = form.password.value;
    const confirmPassword = form.confirmPassword.value;
    if (!email.trim() || !email.includes('@')) {
      errEl.textContent = 'Enter a valid work email address.';
      errEl.classList.remove('hidden');
      return;
    }
    if (password.length < 8) {
      errEl.textContent = 'Password must be at least 8 characters.';
      errEl.classList.remove('hidden');
      return;
    }
    if (password !== confirmPassword) {
      errEl.textContent = 'Passwords do not match.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');
    startRegister(email, password);
  });
}

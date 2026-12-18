import { getState, goBack, navigate, startRegister } from '../store.js';
import { esc, icon } from '../ui.js';

export function renderRegisterPage(container) {
  const { pendingEmail } = getState();
  container.innerHTML = `
    <div class="ct-landing min-h-screen flex flex-col">
      <header class="ct-nav-header">
        <div class="ct-container ct-nav-inner">
          <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
            <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
            <span>CarbonTrack</span>
          </button>
          <div class="ct-nav-actions">
            <button type="button" id="ct-reg-back" class="ct-btn ct-btn-ghost">
              ${icon('arrowLeft', 15)}
              <span>Back</span>
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div class="w-full max-w-md flex flex-col gap-5">
          <section class="bg-white border border-black/10 rounded-[10px] shadow-sm overflow-hidden">
            <div class="px-6 py-4 bg-[#F4F5F3] border-b border-black/8 flex flex-col gap-2.5">
              <div class="flex items-center justify-between">
                <span class="font-mono text-xs font-semibold text-[#14532D]">Step 1 of 2</span>
                <span class="text-xs font-medium text-[#4B5563]">Account Credentials</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-black/10 overflow-hidden" role="progressbar" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100">
                <div class="w-1/2 h-full bg-[#0A0A0A] rounded-full"></div>
              </div>
            </div>

            <div class="p-6 sm:p-8">
              <header class="mb-6">
                <h1 class="text-[22px] font-semibold tracking-[-0.02em] text-[#0A0A0A]">Create your account</h1>
                <p class="text-[14px] text-[#4B5563] mt-1">Start measuring and reporting your Scope 3 supply chain emissions.</p>
              </header>

              <form id="ct-reg-form" class="flex flex-col gap-4">
                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-medium text-[#0A0A0A]">Work Email</span>
                  <input type="email" name="email" value="${esc(pendingEmail || '')}" placeholder="name@company.com" required class="ct-hero-input" style="height: 40px;"/>
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-medium text-[#0A0A0A]">Password</span>
                  <input type="password" name="password" placeholder="Minimum 8 characters" required class="ct-hero-input" style="height: 40px;"/>
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-[13px] font-medium text-[#0A0A0A]">Confirm Password</span>
                  <input type="password" name="confirmPassword" placeholder="Re-enter your password" required class="ct-hero-input" style="height: 40px;"/>
                </label>

                <p id="ct-reg-err" role="alert" class="hidden text-[12.5px] text-[#991B1B] bg-[#FEE2E2] px-3 py-2 rounded-[6px]"></p>

                <button type="submit" class="ct-btn ct-btn-primary w-full mt-2">
                  <span>Continue</span>
                  ${icon('arrowRight', 15)}
                </button>
              </form>

              <div class="mt-6 pt-5 border-t border-black/8 flex items-center justify-between text-[13px]">
                <span class="text-[#4B5563]">Already have an account?</span>
                <button type="button" data-nav="landing" class="font-semibold text-[#14532D] hover:underline cursor-pointer">Sign In →</button>
              </div>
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

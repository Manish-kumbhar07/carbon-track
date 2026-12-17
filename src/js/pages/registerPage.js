import { getState, goBack, navigate, startRegister } from '../store.js';

export function renderRegisterPage(container) {
  const { pendingEmail } = getState();
  container.innerHTML = `
    <main class="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-background">
      <div class="w-full max-w-md flex flex-col gap-6">
        <div class="flex items-center justify-between gap-4">
          <button type="button" id="ct-reg-back" class="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap">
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
              <span class="font-mono text-mono-sm text-primary">Step 1 of 2</span>
              <span class="font-label text-label-sm text-on-surface-variant">Account Credentials</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-outline-variant overflow-hidden" role="progressbar" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100">
              <div class="w-1/2 h-full bg-primary rounded-full"></div>
            </div>
          </div>

          <div class="p-6 sm:p-8">
            <header class="mb-6">
              <h1 class="font-headline text-headline-md text-on-surface">Create your account</h1>
              <p class="font-body text-body-md text-on-surface-variant mt-1">Start measuring and reporting your supply chain emissions.</p>
            </header>

            <form id="ct-reg-form" class="flex flex-col gap-4">
              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Email</span>
                <input type="email" name="email" value="${pendingEmail ? pendingEmail.replace(/"/g, '&quot;') : ''}" placeholder="name@company.com" required class="w-full rounded border border-outline bg-surface px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"/>
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Password</span>
                <input type="password" name="password" placeholder="Minimum 8 characters" required class="w-full rounded border border-outline bg-surface px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"/>
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="font-label text-label-md text-on-surface">Confirm Password</span>
                <input type="password" name="confirmPassword" placeholder="Re-enter your password" required class="w-full rounded border border-outline bg-surface px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"/>
              </label>

              <p id="ct-reg-err" role="alert" class="hidden font-body text-body-sm text-on-error-container bg-error-container px-3 py-2 rounded"></p>

              <button type="submit" class="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors duration-state-change cursor-pointer">
                <span>Continue</span>
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </button>
            </form>

            <div class="mt-6 pt-5 border-t border-outline-variant flex items-center justify-between">
              <span class="font-body text-body-sm text-on-surface-variant">Already have an account?</span>
              <button type="button" data-nav="landing" class="font-label text-label-md text-primary hover:underline cursor-pointer">Login →</button>
            </div>
          </div>
        </section>
      </div>
    </main>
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

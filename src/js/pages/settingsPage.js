import {
  getState,
  goBack,
  setCorbelPalette,
  setCorbelTheme,
  subscribeTheme,
  toast,
  updateOrganization,
} from '../store.js';
import {
  avatarHtml,
  bindSegmented,
  esc,
  icon,
  initialsOf,
  segmentedHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const SET_TABS = [
  { id: 'profile', label: 'Profile & Theme' },
  { id: 'organization', label: 'Organization' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'team', label: 'Team' },
];

const PALETTE_OPTS = [
  { id: 'mono', label: 'Mono', sw: ['#121212', '#ffffff', '#e2e2de', '#a6a6a1'] },
  { id: 'pastel', label: 'Pastel', sw: ['#a9d2f1', '#a7e1ca', '#f1e08f', '#f6b4a3'] },
  { id: 'ocean', label: 'Ocean', sw: ['#173f5f', '#9fcbef', '#9fdce0', '#8fc6d6'] },
  { id: 'sage', label: 'Sage', sw: ['#234a3a', '#bfe0c4', '#ece2a8', '#e9c9a7'] },
];

const NOTIFY_ITEMS = [
  { id: 'ai', label: 'AI invoice extraction', desc: 'Alert when Gemini extracts and parses a new freight bill.' },
  { id: 'reports', label: 'SHA-256 report seals', desc: 'Confirmations when a new verifiable report is sealed.' },
  { id: 'alerts', label: 'Intensity spikes', desc: 'Flag shipments exceeding industry mode median by >20%.' },
  { id: 'digest', label: 'Monthly Scope 3 digest', desc: 'Summary of kg CO₂e and mode-shift savings every 1st of month.' },
];

const ROLES = ['Sustainability Lead', 'Logistics Manager', 'Procurement Analyst', 'Auditor (Read-only)'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function renderSettingsPage(container) {
  let tab = 'profile';
  const orgInit = getState().organization;

  let saved = {
    ownerName: orgInit.ownerName || 'Aarav Mehta',
    email: orgInit.email,
    companyName: orgInit.companyName,
    industry: orgInit.industry,
    location: orgInit.location,
    notify: { ai: true, reports: true, alerts: true, digest: false },
  };
  let draft = structuredClone(saved);
  let errs = {};

  let mates = [
    {
      name: orgInit.ownerName || 'Aarav Mehta',
      email: orgInit.email,
      role: 'Owner',
      hue: 152,
      pending: false,
    },
    {
      name: 'Riya Kulkarni',
      email: 'riya@rawfurniture.in',
      role: 'Logistics Manager',
      hue: 196,
      pending: false,
    },
    {
      name: 'Vikram Desai',
      email: 'vikram@rawfurniture.in',
      role: 'Procurement Analyst',
      hue: 34,
      pending: false,
    },
  ];
  let inviteEmail = '';
  let inviteRole = 'Logistics Manager';
  let invErr = null;

  mountWorkspaceShell(container, {
    activeRoute: 'settings',
    title: 'Workspace Settings',
    renderContent: (contentEl) => {
      contentEl.innerHTML = `
        <div class="grid gap-4 pb-6">
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" id="cb-set-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
            <div class="cb-noscroll -mx-1 overflow-x-auto px-1 py-0.5 flex-1">
              <div id="cb-set-tabs-wrap"></div>
            </div>
          </div>
          <div id="cb-set-panel" class="grid gap-4"></div>
          <div id="cb-set-dirty-bar" class="hidden cb-float sticky bottom-[96px] z-20 flex items-center gap-2 rounded-full p-1.5 pl-4 lg:bottom-3" role="region" aria-label="Unsaved settings">
            <span class="min-w-0 flex-1 truncate text-[13.5px] font-semibold">You have unsaved changes</span>
            <button type="button" id="cb-set-discard" class="cb-btn cb-btn-ghost cb-btn-sm">Discard</button>
            <button type="button" id="cb-set-save" class="cb-btn cb-btn-ink cb-btn-sm">Save</button>
          </div>
        </div>
      `;

      const tabsWrap = contentEl.querySelector('#cb-set-tabs-wrap');
      const panelEl = contentEl.querySelector('#cb-set-panel');
      const dirtyBar = contentEl.querySelector('#cb-set-dirty-bar');

      function syncDirtyBar() {
        const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
        dirtyBar?.classList.toggle('hidden', !dirty);
      }

      function renderTabs() {
        tabsWrap.innerHTML = segmentedHtml({
          id: 'cb-set-tabs-seg',
          tabs: true,
          label: 'Settings sections',
          items: SET_TABS,
          value: tab,
        });
        bindSegmented(tabsWrap.querySelector('#cb-set-tabs-seg'), (nextTab) => {
          tab = nextTab;
          renderTabs();
          renderPanel();
        });
      }

      function renderThemeControls() {
        const { corbelTheme, corbelPalette } = getState();
        const themeWrap = panelEl.querySelector('#cb-set-theme-wrap');
        const paletteWrap = panelEl.querySelector('#cb-set-palette-wrap');
        if (themeWrap) {
          themeWrap.innerHTML = segmentedHtml({
            id: 'cb-set-theme-seg',
            items: [
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ],
            value: corbelTheme,
            label: 'Workspace theme',
          });
          bindSegmented(themeWrap.querySelector('#cb-set-theme-seg'), (t) => {
            setCorbelTheme(t);
            toast(`Switched to ${t} mode`);
            renderThemeControls();
          });
        }
        if (paletteWrap) {
          paletteWrap.innerHTML = `
            <div role="radiogroup" aria-label="Workspace color palette" class="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-4">
              ${PALETTE_OPTS.map((p) => {
                const on = p.id === corbelPalette;
                return `
                  <button type="button" role="radio" aria-checked="${on}" data-pal-pick="${p.id}" class="relative flex items-center gap-2.5 rounded-[14px] p-2 pr-3.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-300 ${
                    on
                      ? 'bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]'
                      : 'bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]'
                  }">
                    <span aria-hidden="true" class="grid h-8 w-8 flex-none grid-cols-2 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
                      ${p.sw.map((c) => `<i style="background:${c}"></i>`).join('')}
                    </span>
                    ${esc(p.label)}
                    ${on ? `<span aria-hidden="true" class="ml-auto grid h-[18px] w-[18px] place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">${icon('check', 11, '', 3)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `;
          paletteWrap.querySelectorAll('[data-pal-pick]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const p = btn.dataset.palPick;
              setCorbelPalette(p);
              toast(`Applied ${p} palette`);
              renderThemeControls();
            });
          });
        }
      }

      const unsubTheme = subscribeTheme(() => {
        if (!contentEl.isConnected) {
          unsubTheme();
          return;
        }
        if (tab === 'profile' && panelEl.isConnected) renderThemeControls();
      });

      function renderPanel() {
        if (tab === 'profile') {
          panelEl.innerHTML = `
            <section class="cb-pane cb-land grid gap-4 p-5 sm:p-6" style="--cb-i:0">
              <header>
                <h2 class="text-[17px] font-semibold">Your Profile</h2>
                <p class="cb-faint mt-0.5 text-[13px]">Shown on PDF report headers and team activity logs.</p>
              </header>

              <div class="flex items-center gap-3.5">
                <div id="cb-set-av-wrap">${avatarHtml(initialsOf(draft.ownerName) || 'AM', 152, 56)}</div>
                <span class="grid min-w-0">
                  <b id="cb-set-name-preview" class="truncate text-[16px] font-semibold">${esc(draft.ownerName)}</b>
                  <small class="cb-faint text-[12.5px]">Owner · ${esc(saved.companyName)}</small>
                </span>
              </div>

              <div class="grid gap-3.5 sm:grid-cols-2">
                <label class="grid gap-1.5">
                  <span class="cb-muted text-[12.5px] font-semibold">Full Name</span>
                  <input id="cb-set-owner" class="cb-input" value="${esc(draft.ownerName)}"/>
                </label>
                <label class="grid gap-1.5">
                  <span class="cb-muted text-[12.5px] font-semibold">Work Email</span>
                  <input id="cb-set-email" type="email" class="cb-input" value="${esc(draft.email)}"/>
                  ${errs.email ? `<span class="text-xs font-semibold text-[var(--cb-down)]">${esc(errs.email)}</span>` : ''}
                </label>
              </div>
            </section>

            <section class="cb-pane cb-land grid gap-4 p-5 sm:p-6" style="--cb-i:1">
              <header>
                <h2 class="text-[17px] font-semibold">Appearance</h2>
                <p class="cb-faint mt-0.5 text-[13px]">Applies immediately across your post-login dashboard and tools.</p>
              </header>

              <div class="flex flex-wrap items-center justify-between gap-4">
                <span class="grid gap-px">
                  <b class="font-semibold">Theme</b>
                  <small class="cb-faint text-[12.5px]">Switch between bright glassmorphism and obsidian dark mode.</small>
                </span>
                <div id="cb-set-theme-wrap"></div>
              </div>

              <div class="border-t border-[var(--cb-line)] pt-4 flex flex-wrap items-center justify-between gap-4">
                <span class="grid gap-px">
                  <b class="font-semibold">Color Palette</b>
                  <small class="cb-faint text-[12.5px]">Choose Sage (CarbonTrack default), Mono, Pastel, or Ocean.</small>
                </span>
                <div id="cb-set-palette-wrap"></div>
              </div>
            </section>
          `;

          renderThemeControls();
          panelEl.querySelector('#cb-set-owner')?.addEventListener('input', (e) => {
            draft.ownerName = e.target.value;
            const prev = panelEl.querySelector('#cb-set-name-preview');
            const avWrap = panelEl.querySelector('#cb-set-av-wrap');
            if (prev) prev.textContent = draft.ownerName;
            if (avWrap) avWrap.innerHTML = avatarHtml(initialsOf(draft.ownerName) || 'AM', 152, 56);
            syncDirtyBar();
          });
          panelEl.querySelector('#cb-set-email')?.addEventListener('input', (e) => {
            draft.email = e.target.value;
            syncDirtyBar();
          });
        } else if (tab === 'organization') {
          panelEl.innerHTML = `
            <section class="cb-pane cb-land grid gap-4 p-5 sm:p-6" style="--cb-i:0">
              <header>
                <h2 class="text-[17px] font-semibold">Organization Identity</h2>
                <p class="cb-faint mt-0.5 text-[13px]">Used for GLEC v3 peer cohort benchmarking and buyer verification profiles.</p>
              </header>

              <div class="grid gap-3.5 sm:grid-cols-2">
                <label class="grid gap-1.5 sm:col-span-2">
                  <span class="cb-muted text-[12.5px] font-semibold">Company Name</span>
                  <input id="cb-set-co" class="cb-input" value="${esc(draft.companyName)}"/>
                  ${errs.companyName ? `<span class="text-xs font-semibold text-[var(--cb-down)]">${esc(errs.companyName)}</span>` : ''}
                </label>

                <label class="grid gap-1.5">
                  <span class="cb-muted text-[12.5px] font-semibold">Industry Cohort</span>
                  <select id="cb-set-ind" class="cb-input">
                    ${['Furniture & Wood', 'Textile', 'Automotive Components', 'Steel', 'Logistics']
                      .map((opt) => `<option value="${esc(opt)}" ${draft.industry === opt ? 'selected' : ''}>${esc(opt)}</option>`)
                      .join('')}
                  </select>
                </label>

                <label class="grid gap-1.5">
                  <span class="cb-muted text-[12.5px] font-semibold">Primary Hub Location</span>
                  <input id="cb-set-loc" class="cb-input" value="${esc(draft.location)}"/>
                </label>
              </div>
            </section>
          `;
          panelEl.querySelector('#cb-set-co')?.addEventListener('input', (e) => {
            draft.companyName = e.target.value;
            syncDirtyBar();
          });
          panelEl.querySelector('#cb-set-ind')?.addEventListener('change', (e) => {
            draft.industry = e.target.value;
            syncDirtyBar();
          });
          panelEl.querySelector('#cb-set-loc')?.addEventListener('input', (e) => {
            draft.location = e.target.value;
            syncDirtyBar();
          });
        } else if (tab === 'notifications') {
          panelEl.innerHTML = `
            <section class="cb-pane cb-land grid gap-4 p-5 sm:p-6" style="--cb-i:0">
              <header>
                <h2 class="text-[17px] font-semibold">Notifications</h2>
                <p class="cb-faint mt-0.5 text-[13px]">Control extraction, verification, and intensity threshold alerts.</p>
              </header>

              <div class="divide-y divide-[var(--cb-line)]">
                ${NOTIFY_ITEMS.map((item) => {
                  const on = draft.notify[item.id];
                  return `
                    <div class="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                      <span class="grid gap-0.5">
                        <b class="font-semibold">${esc(item.label)}</b>
                        <small class="cb-faint text-[12.5px]">${esc(item.desc)}</small>
                      </span>
                      <button type="button" role="switch" aria-checked="${on}" aria-label="${esc(item.label)}" data-notify-key="${item.id}" class="relative h-[26px] w-11 flex-none rounded-full p-[3px] transition-colors ${on ? 'bg-[var(--cb-primary)]' : 'bg-[var(--cb-well)]'}">
                        <span class="block h-5 w-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,.22)] transition-transform duration-300 ${on ? 'translate-x-[18px]' : 'translate-x-0'}"></span>
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>
            </section>
          `;
          panelEl.querySelectorAll('[data-notify-key]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const key = btn.dataset.notifyKey;
              draft.notify[key] = !draft.notify[key];
              renderPanel();
              syncDirtyBar();
            });
          });
        } else if (tab === 'team') {
          panelEl.innerHTML = `
            <section class="cb-pane cb-land grid gap-4 p-5 sm:p-6" style="--cb-i:0">
              <header>
                <h2 class="text-[17px] font-semibold">Workspace Team</h2>
                <p class="cb-faint mt-0.5 text-[13px]">${mates.length} of 10 compliance seats active.</p>
              </header>

              <form id="cb-team-invite-form" novalidate class="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,190px)_auto] sm:items-start">
                <label class="grid gap-1.5">
                  <span class="cb-muted text-xs font-semibold">Invite by Email</span>
                  <input id="cb-inv-email" type="email" class="cb-input" placeholder="colleague@company.com" value="${esc(inviteEmail)}"/>
                  ${invErr ? `<span class="text-xs font-semibold text-[var(--cb-down)]">${esc(invErr)}</span>` : ''}
                </label>
                <label class="grid gap-1.5">
                  <span class="cb-muted text-xs font-semibold">Role</span>
                  <select id="cb-inv-role" class="cb-input">
                    ${ROLES.map((r) => `<option ${inviteRole === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                  </select>
                </label>
                <button type="submit" class="cb-btn cb-btn-ink sm:mt-[24px]">${icon('plus', 16)}Invite</button>
              </form>

              <ul class="m-0 grid list-none p-0 divide-y divide-[var(--cb-line)]">
                ${mates
                  .map(
                    (m, idx) => `
                  <li class="flex flex-wrap items-center gap-3 py-3">
                    ${
                      m.pending
                        ? `<span class="cb-well grid h-9 w-9 place-items-center rounded-full">${icon('mail', 16)}</span>`
                        : avatarHtml(initialsOf(m.name) || 'TM', m.hue, 36)
                    }
                    <span class="grid min-w-0 flex-1 basis-[180px]">
                      <b class="truncate font-semibold">
                        ${esc(m.name)}
                        ${idx === 0 ? '<span class="cb-well ml-2 rounded-full px-2 py-0.5 text-[11px]">You</span>' : ''}
                      </b>
                      <small class="cb-faint truncate text-xs">${m.pending ? `Invite pending · ${esc(m.email)}` : esc(m.email)}</small>
                    </span>
                    ${
                      idx === 0
                        ? '<span class="cb-muted text-xs font-semibold">Owner</span>'
                        : `
                        <div class="flex items-center gap-2">
                          <span class="cb-well rounded-full px-3 py-1 text-xs font-semibold">${esc(m.role)}</span>
                          <button type="button" data-remove-mate="${esc(m.email)}" aria-label="Remove ${esc(m.name)}" class="cb-muted grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--cb-well)]">${icon('x', 15)}</button>
                        </div>
                      `
                    }
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </section>
          `;

          panelEl.querySelector('#cb-inv-email')?.addEventListener('input', (e) => {
            inviteEmail = e.target.value;
            if (invErr) {
              invErr = null;
              const errSpan = panelEl.querySelector('#cb-team-invite-form span.text-\\[var\\(--cb-down\\)\\]');
              errSpan?.remove();
            }
          });
          panelEl.querySelector('#cb-inv-role')?.addEventListener('change', (e) => {
            inviteRole = e.target.value;
          });
          panelEl.querySelector('#cb-team-invite-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const v = inviteEmail.trim().toLowerCase();
            if (!EMAIL_RE.test(v)) {
              invErr = 'Enter a valid work email';
              renderPanel();
              return;
            }
            if (mates.some((m) => m.email.toLowerCase() === v)) {
              invErr = 'That member is already in this workspace';
              renderPanel();
              return;
            }
            invErr = null;
            mates = [...mates, { name: v, email: v, role: inviteRole, hue: 40 + mates.length * 47, pending: true }];
            inviteEmail = '';
            toast(`Invitation sent to ${v}`);
            renderPanel();
          });
          panelEl.querySelectorAll('[data-remove-mate]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const em = btn.dataset.removeMate;
              const removed = mates.find((x) => x.email === em);
              mates = mates.filter((x) => x.email !== em);
              if (removed) toast(`Removed ${removed.name}`);
              renderPanel();
            });
          });
        }
      }

      contentEl.querySelector('#cb-set-discard')?.addEventListener('click', () => {
        draft = structuredClone(saved);
        errs = {};
        toast('Unsaved changes discarded');
        renderPanel();
        syncDirtyBar();
      });

      contentEl.querySelector('#cb-set-save')?.addEventListener('click', () => {
        const nextErrs = {};
        if (!EMAIL_RE.test(draft.email.trim())) nextErrs.email = 'Enter a valid email address';
        if (!draft.companyName.trim()) nextErrs.companyName = 'Organization name is required';
        errs = nextErrs;
        if (nextErrs.email || nextErrs.companyName) {
          tab = nextErrs.email ? 'profile' : 'organization';
          toast('Please check highlighted fields');
          renderTabs();
          renderPanel();
          return;
        }
        saved = structuredClone({
          ...draft,
          ownerName: draft.ownerName.trim() || saved.ownerName,
          email: draft.email.trim(),
          companyName: draft.companyName.trim(),
        });
        draft = structuredClone(saved);
        updateOrganization({
          ownerName: saved.ownerName,
          email: saved.email,
          companyName: saved.companyName,
          industry: saved.industry,
          location: saved.location,
        });
        toast('Workspace settings saved');
        renderSettingsPage(container);
      });

      contentEl.querySelector('#cb-set-back')?.addEventListener('click', () => goBack('dashboard'));
      renderTabs();
      renderPanel();
      syncDirtyBar();
    },
  });
}

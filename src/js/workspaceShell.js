import {
  getState,
  logout,
  navigate,
  setCorbelTheme,
  subscribeTheme,
  subscribeToasts,
  toast,
} from './store.js';
import {
  avatarHtml,
  esc,
  icon,
  initPillTabs,
  initialsOf,
  odometerHtml,
  pillTabsHtml,
  riseTitleHtml,
} from './ui.js';

const PAGES = {
  dashboard: { id: 'dashboard', label: 'Dashboard', icon: 'grid', title: 'Carbon Dashboard' },
  shipments: { id: 'shipments', label: 'Shipments', icon: 'truck', title: 'Shipments Ledger' },
  'add-shipment': { id: 'add-shipment', label: 'Add Shipment', icon: 'plus', title: 'Add Shipment' },
  simulator: { id: 'simulator', label: 'Simulator', icon: 'sliders', title: 'Scenario Simulator' },
  reports: { id: 'reports', label: 'Reports', icon: 'fileCheck', title: 'Traceable Reports' },
  directory: { id: 'directory', label: 'Directory', icon: 'building', title: 'Supplier Directory' },
  'supplier-profile': { id: 'supplier-profile', label: 'Supplier Profile', icon: 'building', title: 'Supplier Profile' },
  verify: { id: 'verify', label: 'Verification', icon: 'shieldCheck', title: 'Document Verification' },
  methodology: { id: 'methodology', label: 'Methodology', icon: 'book', title: 'GLEC Methodology' },
  settings: { id: 'settings', label: 'Settings', icon: 'settings', title: 'Workspace Settings' },
};

const PRIMARY_TABS = ['dashboard', 'shipments', 'add-shipment', 'simulator', 'reports', 'directory'];

const SUB_GROUPS = {
  reports: [
    { id: 'reports', label: 'Generate Report' },
    { id: 'verify', label: 'SHA-256 Verification' },
  ],
  directory: [
    { id: 'directory', label: 'All Suppliers' },
    { id: 'supplier-profile', label: 'Supplier Profile' },
  ],
};

const ROUTE_TO_TAB = {
  verify: 'reports',
  'supplier-profile': 'directory',
};

function tabOfRoute(route) {
  if (ROUTE_TO_TAB[route]) return ROUTE_TO_TAB[route];
  if (PRIMARY_TABS.includes(route)) return route;
  return null;
}

const unreadNoticeIds = new Set();
let cleanups = [];

export function cleanupWorkspaceShell() {
  cleanups.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore cleanup error
    }
  });
  cleanups = [];
}

export function mountWorkspaceShell(container, { activeRoute, title, renderContent }) {
  cleanupWorkspaceShell();
  const st = getState();
  const { organization, shipments, verifiedReports, corbelTheme, corbelPalette } = st;
  const ownerName = organization.ownerName || '';
  const ownerInitials = initialsOf(ownerName);
  const totalCo2e = shipments.reduce((acc, s) => acc + s.co2eKg, 0);

  const curTab = tabOfRoute(activeRoute);
  const wideTabs = window.innerWidth >= 1380;
  const shownTabs = wideTabs ? PRIMARY_TABS : PRIMARY_TABS.slice(0, 4);
  const overTabs = wideTabs ? [] : PRIMARY_TABS.slice(4);
  const curInMore = curTab !== null && overTabs.includes(curTab);
  const tabValue = curInMore ? 'more' : curTab;

  const tabItems = [
    ...shownTabs.map((id) => ({
      id,
      label: PAGES[id].label,
      count: id === 'shipments' ? shipments.length : undefined,
    })),
    ...(overTabs.length
      ? [
          {
            id: 'more',
            label: 'More',
            trail: icon('chevronDown', 14, '-ml-0.5 transition-transform', 2.4),
          },
        ]
      : []),
  ];

  const subs = curTab ? SUB_GROUPS[curTab] : undefined;
  const pageTitle = title || PAGES[activeRoute]?.title || 'CarbonTrack Workspace';

  const TEAM_HUES = [152, 196, 28, 220, 330, 175];
  const rawTeam = [];
  if (ownerName) {
    rawTeam.push({ initials: ownerInitials, name: ownerName, email: st.userEmail || '', hue: TEAM_HUES[0] });
  }
  if (Array.isArray(organization.teamMembers)) {
    organization.teamMembers.forEach((m, idx) => {
      if (!m || m.pending || !m.name) return;
      const emailLow = String(m.email || '').toLowerCase();
      if (emailLow && rawTeam.some((x) => x.email && x.email.toLowerCase() === emailLow)) return;
      if (!emailLow && rawTeam.some((x) => x.name === m.name)) return;
      rawTeam.push({
        initials: initialsOf(m.name) || 'TM',
        name: m.name,
        email: m.email || '',
        hue: Number.isFinite(Number(m.hue)) ? Number(m.hue) : TEAM_HUES[(idx + 1) % TEAM_HUES.length],
      });
    });
  }
  const teamMembers = rawTeam.slice(0, 4);
  const notices = [
    ...(shipments[0]
      ? [{
          id: shipments[0].id,
          icon: 'pkg',
          text: `Latest invoice ${shipments[0].id} parsed`,
          meta: `${shipments[0].supplier} · ${shipments[0].co2eKg} kg`,
        }]
      : []),
    ...(verifiedReports[0]
      ? [{
          id: verifiedReports[0].hash,
          icon: 'shieldCheck',
          text: 'Report sealed with SHA-256',
          meta: verifiedReports[0].shortHash,
        }]
      : []),
  ];

  container.innerHTML = `
    <div id="cb-root" data-theme="${esc(corbelTheme)}" data-palette="${esc(corbelPalette)}" class="cb relative isolate w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden">
      <div class="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute" aria-hidden="true">
        <i></i><i></i><i></i>
      </div>

      <div class="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
        <!-- Floating Dock -->
        <div class="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
          <nav aria-label="Workspace and tools" data-cb-bell class="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]">
            <button type="button" data-dock-nav="dashboard" ${activeRoute === 'dashboard' ? 'aria-current="page"' : ''} aria-label="Dashboard" class="cb-dock-btn lg:hidden">
              ${icon('leaf', 18)}
            </button>
            <button type="button" data-dock-nav="shipments" ${activeRoute === 'shipments' ? 'aria-current="page"' : ''} aria-label="Shipments (${shipments.length})" class="cb-dock-btn lg:hidden">
              ${icon('truck', 18)}
              <span class="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-mint)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#072416]">${shipments.length}</span>
            </button>
            <span class="mx-1 my-2.5 w-px bg-white/15 lg:hidden" aria-hidden="true"></span>

            <button type="button" data-dock-nav="add-shipment" ${activeRoute === 'add-shipment' ? 'aria-current="page"' : ''} aria-label="Add Shipment" class="cb-dock-btn max-lg:hidden">
              ${icon('plus', 18)}
              <span class="cb-tipr">Add Shipment</span>
            </button>
            <button type="button" data-dock-nav="methodology" ${activeRoute === 'methodology' ? 'aria-current="page"' : ''} aria-label="GLEC Methodology" class="cb-dock-btn max-lg:hidden">
              ${icon('book', 18)}
              <span class="cb-tipr">Methodology</span>
            </button>
            <button type="button" data-dock-nav="verify" ${activeRoute === 'verify' ? 'aria-current="page"' : ''} aria-label="Public Verification" class="cb-dock-btn max-lg:hidden">
              ${icon('shieldCheck', 18)}
              <span class="cb-tipr">Verification</span>
            </button>
            <button type="button" data-dock-nav="settings" ${activeRoute === 'settings' ? 'aria-current="page"' : ''} aria-label="Workspace Settings" class="cb-dock-btn max-lg:hidden">
              ${icon('settings', 18)}
              <span class="cb-tipr">Settings</span>
            </button>

            <button type="button" id="cb-mobile-more-btn" aria-label="More pages" aria-expanded="false" class="cb-dock-btn lg:hidden">
              ${icon('more', 18)}
            </button>

            <span class="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true"></span>

            <button type="button" id="cb-bell-btn" aria-label="Notifications" aria-expanded="false" class="cb-dock-btn">
              ${icon('bell', 18)}
              <span id="cb-bell-dot" class="${unreadNoticeIds.size > 0 ? '' : 'hidden '}absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]" aria-hidden="true"></span>
              <span class="cb-tipr">Notifications</span>
            </button>

            <button type="button" id="cb-theme-btn" aria-label="${corbelTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}" class="cb-dock-btn">
              <span id="cb-theme-icon">${icon(corbelTheme === 'dark' ? 'sun' : 'moon', 18)}</span>
              <span id="cb-theme-tip" class="cb-tipr">${corbelTheme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
            </button>

            <button type="button" id="cb-logout-btn" aria-label="Sign out" class="cb-dock-btn max-lg:hidden">
              ${icon('logOut', 17)}
              <span class="cb-tipr">Sign out</span>
            </button>

            <!-- Notifications Popover -->
            <div id="cb-bell-pop" class="hidden absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
              <div role="dialog" aria-label="Workspace notifications" class="cb-float cb-pop-in overflow-hidden rounded-[22px] text-[var(--cb-text)]">
                <div class="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                  <b class="text-sm font-bold">Notifications</b>
                  <button type="button" id="cb-mark-read-btn" class="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline">Mark all read</button>
                </div>
                <ul id="cb-notices-list" class="m-0 list-none p-0"></ul>
              </div>
            </div>
          </nav>
        </div>

        <!-- Top Header -->
        <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-4 lg:pl-[104px] lg:pr-7 lg:pt-[20px]">
          <button type="button" data-dock-nav="dashboard" class="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left" aria-label="${esc(organization.companyName)}: Carbon Dashboard">
            <span class="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
              ${icon('leaf', 19)}
            </span>
            <span class="grid min-w-0 leading-[1.2]">
              <b class="truncate text-[16px] font-bold tracking-[-0.02em] max-md:text-[15px]">${esc(organization.companyName)}</b>
              <small class="cb-muted truncate whitespace-nowrap text-xs max-xl:hidden">${esc(organization.industry)} · ${esc(organization.location)}</small>
            </span>
          </button>

          <div id="cb-primary-tabs-wrap" class="relative hidden min-w-0 justify-self-center lg:block">
            ${pillTabsHtml({
              id: 'cb-primary-tabs',
              items: tabItems,
              value: tabValue,
              label: 'Primary workspace navigation',
              variant: 'ink',
            })}
            <div id="cb-more-menu" class="hidden cb-float cb-pop-in absolute right-0 top-[calc(100%+10px)] z-50 w-[236px] rounded-[20px] p-1.5">
              <ul class="m-0 grid list-none gap-0.5 p-0">
                ${overTabs
                  .map((id) => {
                    const p = PAGES[id];
                    const on = curTab === id;
                    return `<li><button type="button" data-more-nav="${id}" ${on ? 'aria-current="page"' : ''} class="flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14px] font-semibold transition-colors ${on ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]' : 'hover:bg-[var(--cb-well)]'}">${icon(p.icon, 18, on ? '' : 'cb-muted')}${esc(p.label)}</button></li>`;
                  })
                  .join('')}
              </ul>
            </div>
          </div>

          <div class="flex items-center gap-2.5 justify-self-end">
            <div class="flex px-1 max-xl:hidden" aria-label="Operations team" role="img">
              ${teamMembers
                .map(
                  (m, i) =>
                    `<span class="relative -ml-1.5 first:ml-0" style="z-index:${4 - i}">${avatarHtml(m.initials, m.hue, 28, true)}</span>`
                )
                .join('')}
            </div>
            <button type="button" data-dock-nav="settings" class="grid h-11 w-11 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)] transition-transform hover:scale-105" title="${esc(ownerName)} — Workspace Settings">
              ${avatarHtml(ownerInitials, 152, 38)}
              <span class="sr-only">Workspace Settings for ${esc(ownerName)}</span>
            </button>
          </div>
        </header>

        <!-- Main Scrollable Content -->
        <main id="cb-main-scroll" class="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
          <div class="mb-5 flex min-h-11 flex-wrap items-center gap-x-[clamp(16px,2.2vw,32px)] gap-y-3 max-md:mb-4">
            ${riseTitleHtml(pageTitle)}
            ${
              subs
                ? `<div class="min-w-0 max-w-full max-md:order-3">${pillTabsHtml({
                    id: 'cb-sub-tabs',
                    items: subs,
                    value: activeRoute,
                    label: 'Section navigation',
                    variant: 'glass',
                  })}</div>`
                : ''
            }
            <div id="cb-co2-pill" class="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13px] font-semibold text-[#072416] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]" title="Live tracked Scope 3 Cat 4 & 9 freight emissions">
              <span class="cb-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true"></span>
              ${odometerHtml(totalCo2e, 1)}
              <span class="font-medium max-sm:hidden">kg CO₂e tracked</span>
            </div>
          </div>

          <div id="cb-workspace-content"></div>
        </main>
      </div>

      <!-- Mobile More Sheet -->
      <div id="cb-mobile-sheet" class="hidden">
        <button type="button" id="cb-mobile-sheet-backdrop" tabindex="-1" aria-label="Close navigation menu" class="fixed inset-0 z-[44] cursor-default bg-[rgba(10,16,20,.32)] backdrop-blur-[2px] lg:hidden"></button>
        <div role="dialog" aria-modal="true" aria-label="More workspace pages" class="cb-float cb-scroll cb-pop-in fixed inset-x-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+68px)] z-[45] mx-auto max-h-[calc(100dvh-110px)] max-w-[380px] overflow-y-auto rounded-[24px] p-2.5 text-[var(--cb-text)] lg:hidden">
          <div class="mb-2">
            <p class="cb-faint px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em]">Operations</p>
            <ul class="m-0 grid list-none gap-0.5 p-0">
              ${['add-shipment', 'simulator', 'reports', 'directory']
                .map((r) => {
                  const p = PAGES[r];
                  const on = activeRoute === r;
                  return `<li><button type="button" data-sheet-nav="${r}" class="flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14.5px] font-semibold transition-colors ${on ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]' : 'hover:bg-[var(--cb-well)]'}">${icon(p.icon, 18, on ? '' : 'cb-muted')}${esc(p.label)}</button></li>`;
                })
                .join('')}
            </ul>
          </div>
          <div class="mb-2">
            <p class="cb-faint px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em]">Verification &amp; Workspace</p>
            <ul class="m-0 grid list-none gap-0.5 p-0">
              ${['verify', 'methodology', 'settings']
                .map((r) => {
                  const p = PAGES[r];
                  const on = activeRoute === r;
                  return `<li><button type="button" data-sheet-nav="${r}" class="flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14.5px] font-semibold transition-colors ${on ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]' : 'hover:bg-[var(--cb-well)]'}">${icon(p.icon, 18, on ? '' : 'cb-muted')}${esc(p.label)}</button></li>`;
                })
                .join('')}
            </ul>
          </div>
          <div class="border-t border-[var(--cb-line)] pt-2">
            <button type="button" id="cb-mobile-logout-btn" class="flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14.5px] font-semibold text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)]">${icon('logOut', 18)}Sign Out</button>
          </div>
        </div>
      </div>

      <!-- Pill Toast Stack -->
      <div id="cb-toast-stack" class="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]" role="status" aria-live="polite"></div>
    </div>
  `;

  const rootEl = container.querySelector('#cb-root');
  const contentEl = container.querySelector('#cb-workspace-content');
  const bellBtn = container.querySelector('#cb-bell-btn');
  const bellPop = container.querySelector('#cb-bell-pop');
  const bellDot = container.querySelector('#cb-bell-dot');
  const noticesList = container.querySelector('#cb-notices-list');
  const moreMenu = container.querySelector('#cb-more-menu');
  const mobileSheet = container.querySelector('#cb-mobile-sheet');
  const mobileMoreBtn = container.querySelector('#cb-mobile-more-btn');
  const toastStack = container.querySelector('#cb-toast-stack');

  function renderNotices() {
    if (!noticesList) return;
    if (notices.length === 0) {
      noticesList.innerHTML = '<li class="cb-muted px-4 py-6 text-center text-[13px]">No notifications yet.</li>';
      return;
    }
    noticesList.innerHTML = notices
      .map((n) => {
        const on = unreadNoticeIds.has(n.id);
        return `
          <li class="flex gap-[11px] border-b border-[var(--cb-line)] px-4 py-3 transition-colors last:border-b-0 ${on ? 'bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]' : ''}">
            <span class="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[var(--cb-primary)]">${icon(n.icon, 16)}</span>
            <span class="min-w-0">
              <p class="text-[13px] font-medium">${esc(n.text)}</p>
              <small class="cb-faint text-xs">${esc(n.meta)}${on ? ' · new' : ''}</small>
            </span>
          </li>
        `;
      })
      .join('');
    if (bellDot) bellDot.classList.toggle('hidden', unreadNoticeIds.size === 0);
  }
  renderNotices();

  // Primary PillTabs
  initPillTabs(container.querySelector('#cb-primary-tabs'), tabValue, (v) => {
    if (v !== 'more') {
      navigate(v);
      return;
    }
    moreMenu?.classList.toggle('hidden');
  });

  if (subs) {
    initPillTabs(container.querySelector('#cb-sub-tabs'), activeRoute, (r) => navigate(r));
  }

  container.querySelectorAll('[data-dock-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.dockNav));
  });
  container.querySelectorAll('[data-more-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      moreMenu?.classList.add('hidden');
      navigate(el.dataset.moreNav);
    });
  });
  container.querySelectorAll('[data-sheet-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      mobileSheet?.classList.add('hidden');
      navigate(el.dataset.sheetNav);
    });
  });

  bellBtn?.addEventListener('click', () => {
    const opening = bellPop?.classList.contains('hidden');
    bellPop?.classList.toggle('hidden');
    bellBtn.setAttribute('aria-expanded', String(opening));
  });
  container.querySelector('#cb-mark-read-btn')?.addEventListener('click', () => {
    unreadNoticeIds.clear();
    renderNotices();
  });

  mobileMoreBtn?.addEventListener('click', () => {
    bellPop?.classList.add('hidden');
    const opening = mobileSheet?.classList.contains('hidden');
    mobileSheet?.classList.toggle('hidden');
    mobileMoreBtn.setAttribute('aria-expanded', String(opening));
  });
  container.querySelector('#cb-mobile-sheet-backdrop')?.addEventListener('click', () => {
    mobileSheet?.classList.add('hidden');
    mobileMoreBtn?.setAttribute('aria-expanded', 'false');
  });

  const handleLogout = () => {
    toast('Signed out of CarbonTrack');
    logout();
  };
  container.querySelector('#cb-logout-btn')?.addEventListener('click', handleLogout);
  container.querySelector('#cb-mobile-logout-btn')?.addEventListener('click', handleLogout);

  // Circle-Wipe Theme Toggle
  const themeBtn = container.querySelector('#cb-theme-btn');
  const themeIconEl = container.querySelector('#cb-theme-icon');
  const themeTipEl = container.querySelector('#cb-theme-tip');

  const syncThemeDom = (theme, palette) => {
    if (!rootEl) return;
    rootEl.dataset.theme = theme;
    rootEl.dataset.palette = palette;
    if (themeIconEl) themeIconEl.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon', 18);
    if (themeTipEl) themeTipEl.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
    themeBtn?.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
    );
  };

  themeBtn?.addEventListener('click', () => {
    const next = getState().corbelTheme === 'dark' ? 'light' : 'dark';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flip = () => setCorbelTheme(next);

    if (!document.startViewTransition || reduce) {
      flip();
      return;
    }
    const r = themeBtn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    document
      .startViewTransition(flip)
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 580, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(() => {});
  });

  // Render active toasts
  const renderToasts = (list) => {
    if (!toastStack) return;
    toastStack.innerHTML = list
      .map(
        (t) =>
          `<div class="cb-pop-in pointer-events-auto flex max-w-[min(420px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"><span class="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#072416] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">${icon('check', 14, '', 2.4)}</span>${esc(t.text)}</div>`
      )
      .join('');
  };
  renderToasts(getState().toasts);

  // Outside click / Escape listeners
  const onDocPointer = (e) => {
    if (bellPop && !bellPop.classList.contains('hidden') && !e.target.closest('[data-cb-bell]')) {
      bellPop.classList.add('hidden');
      bellBtn?.setAttribute('aria-expanded', 'false');
    }
    if (
      moreMenu &&
      !moreMenu.classList.contains('hidden') &&
      !e.target.closest('#cb-primary-tabs-wrap')
    ) {
      moreMenu.classList.add('hidden');
    }
  };
  const onDocKey = (e) => {
    if (e.key === 'Escape') {
      bellPop?.classList.add('hidden');
      moreMenu?.classList.add('hidden');
      mobileSheet?.classList.add('hidden');
    }
  };
  window.addEventListener('pointerdown', onDocPointer);
  window.addEventListener('keydown', onDocKey);

  const unsubToast = subscribeToasts(renderToasts);
  const unsubTheme = subscribeTheme(syncThemeDom);

  cleanups.push(
    () => window.removeEventListener('pointerdown', onDocPointer),
    () => window.removeEventListener('keydown', onDocKey),
    unsubToast,
    unsubTheme
  );

  renderContent(contentEl);
}

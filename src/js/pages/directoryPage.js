import { apiListDirectory } from '../api.js';
import { getState, getSuppliers, goBack, navigate, openSupplierProfile } from '../store.js';
import {
  avatarHtml,
  bindSiteFooter,
  esc,
  icon,
  initialsOf,
  renderSiteFooterHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const HUES = [152, 196, 28, 220, 330, 175];

export function renderDirectoryPage(container) {
  const { isAuthenticated } = getState();
  let remoteSuppliers = [];
  let search = '';
  let sortBy = 'indicator';
  let industryFilter = 'All Industries';
  let scoreRange = 'All Scores';
  let includeVerified = true;
  let includeSelfReported = true;
  let locationFilter = '';

  function filterSuppliers() {
    const suppliers = remoteSuppliers.length > 0 ? remoteSuppliers : getSuppliers();
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();

    const list = suppliers.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !s.industry.toLowerCase().includes(q)) return false;
      if (industryFilter !== 'All Industries' && s.industry !== industryFilter) return false;
      if (scoreRange === '80-100' && s.score < 80) return false;
      if (scoreRange === '60-79' && (s.score < 60 || s.score >= 80)) return false;
      if (scoreRange === 'below-60' && s.score >= 60) return false;
      if (!includeVerified && s.verificationStatus === 'Verified') return false;
      if (!includeSelfReported && s.verificationStatus === 'Self-reported') return false;
      if (loc && !s.location.toLowerCase().includes(loc)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'quality') return b.aiExtractedPct - a.aiExtractedPct;
      if (sortBy === 'recent') return b.lastVerifiedAt.localeCompare(a.lastVerifiedAt);
      return b.score - a.score;
    });
  }

  function mountBody(targetEl) {
    const inputCls = isAuthenticated
      ? 'cb-input'
      : 'w-full rounded border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25';
    const cardCls = isAuthenticated
      ? 'cb-pane cb-land'
      : 'bg-surface border border-outline-variant rounded-md shadow-xs';
    const btnCls = isAuthenticated
      ? 'cb-btn cb-btn-ink cb-btn-sm'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover cursor-pointer';

    targetEl.innerHTML = `
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="cb-dir-back" class="${isAuthenticated ? 'cb-btn cb-btn-ghost cb-btn-sm' : 'inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0'}">
            ${icon('arrowLeft', 15)}
            <span>Back</span>
          </button>

          <label class="relative min-w-0 flex-[1_1_220px] sm:max-w-[340px]">
            <span class="sr-only">Search suppliers</span>
            <span class="pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 opacity-55">${icon('search', 16)}</span>
            <input id="cb-dir-search" type="search" value="${esc(search)}" placeholder="Search suppliers or industry..." class="${inputCls} ${isAuthenticated ? 'rounded-full ' : ''}pl-9"/>
          </label>

          <select id="cb-dir-sort" aria-label="Sort suppliers" class="${inputCls} ${isAuthenticated ? 'rounded-full ' : ''}w-auto min-w-[220px] ml-auto">
            <option value="indicator" ${sortBy === 'indicator' ? 'selected' : ''}>Sort: Highest Indicator</option>
            <option value="quality" ${sortBy === 'quality' ? 'selected' : ''}>Sort: Highest Data Quality</option>
            <option value="recent" ${sortBy === 'recent' ? 'selected' : ''}>Sort: Recently Verified</option>
          </select>
        </div>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div class="${cardCls} lg:col-span-3 p-5 flex flex-col gap-4" style="--cb-i:0" aria-label="Directory filters">
            <div class="flex items-center justify-between">
              <h2 class="font-mono text-xs font-semibold uppercase tracking-wider opacity-70">Filters</h2>
              <button type="button" id="cb-dir-reset" class="text-xs font-semibold hover:underline cursor-pointer" style="${isAuthenticated ? 'color:var(--cb-primary-ink)' : 'color:#2E5941'}">Reset</button>
            </div>

            <label class="grid gap-1.5">
              <span class="text-xs font-semibold opacity-75">Industry</span>
              <select id="cb-dir-ind" class="${inputCls}">
                <option value="All Industries">All Industries</option>
                <option value="Furniture & Wood">Furniture &amp; Wood</option>
                <option value="Textile">Textile</option>
                <option value="Automotive Components">Automotive Components</option>
                <option value="Steel">Steel</option>
                <option value="Logistics">Logistics</option>
              </select>
            </label>

            <label class="grid gap-1.5">
              <span class="text-xs font-semibold opacity-75">Indicator Range</span>
              <select id="cb-dir-score" class="${inputCls}">
                <option value="All Scores">All Scores</option>
                <option value="80-100">80 – 100 (Top Performers)</option>
                <option value="60-79">60 – 79</option>
                <option value="below-60">Below 60</option>
              </select>
            </label>

            <div class="grid gap-2">
              <span class="text-xs font-semibold opacity-75">Verification Status</span>
              <label class="flex items-center gap-2 text-[13px] cursor-pointer">
                <input id="cb-dir-ver" type="checkbox" ${includeVerified ? 'checked' : ''}/>
                <span>Verified Documents</span>
              </label>
              <label class="flex items-center gap-2 text-[13px] cursor-pointer">
                <input id="cb-dir-self" type="checkbox" ${includeSelfReported ? 'checked' : ''}/>
                <span>Self-reported Only</span>
              </label>
            </div>

            <label class="grid gap-1.5">
              <span class="text-xs font-semibold opacity-75">City / Location</span>
              <input id="cb-dir-loc" type="text" value="${esc(locationFilter)}" placeholder="Enter city or location" class="${inputCls}"/>
            </label>
          </div>

          <div id="cb-dir-grid-wrap" class="lg:col-span-9"></div>
        </div>
      </div>
    `;

    const searchEl = targetEl.querySelector('#cb-dir-search');
    const sortEl = targetEl.querySelector('#cb-dir-sort');
    const indEl = targetEl.querySelector('#cb-dir-ind');
    const scoreEl = targetEl.querySelector('#cb-dir-score');
    const verEl = targetEl.querySelector('#cb-dir-ver');
    const selfEl = targetEl.querySelector('#cb-dir-self');
    const locEl = targetEl.querySelector('#cb-dir-loc');
    const gridWrap = targetEl.querySelector('#cb-dir-grid-wrap');

    function renderGrid() {
      const list = filterSuppliers();
      if (list.length > 0) {
        gridWrap.innerHTML = `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${list
              .map(
                (sup, idx) => `
              <article class="${cardCls} p-5 flex flex-col justify-between gap-4" style="--cb-i:${idx % 4}">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    ${avatarHtml(initialsOf(sup.name) || 'SP', HUES[idx % HUES.length], 40)}
                    <div class="min-w-0">
                      <h3 class="truncate text-[15px] font-semibold">${esc(sup.name)}</h3>
                      <p class="truncate font-mono text-xs opacity-70">${esc(sup.industry)} · ${esc(sup.location)}</p>
                    </div>
                  </div>
                  <span class="shrink-0 text-[11px] font-semibold" style="color:${sup.verificationStatus === 'Verified' ? (isAuthenticated ? 'var(--cb-up)' : '#065F46') : 'inherit'}">
                    ${esc(sup.verificationStatus)}
                  </span>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-[14px] font-semibold" style="${isAuthenticated ? 'color:var(--cb-primary-ink)' : 'color:#2E5941'}">${esc(sup.rankLabel)}</span>
                  <span class="font-mono text-[11px] font-semibold opacity-80">${sup.aiExtractedPct}% AI-Extracted</span>
                </div>

                <div class="border-t border-[var(--cb-line,rgba(0,0,0,.08))] pt-3 flex items-center justify-between">
                  <span class="text-xs opacity-70">${sup.verifiedDocsCount} verified reports</span>
                  <button type="button" data-open-sup="${esc(sup.id)}" class="${btnCls}">
                    View Profile ${icon('arrowRight', 14)}
                  </button>
                </div>
              </article>
            `
              )
              .join('')}
          </div>
        `;
        gridWrap.querySelectorAll('[data-open-sup]').forEach((btn) => {
          btn.addEventListener('click', () => openSupplierProfile(btn.dataset.openSup));
        });
      } else {
        gridWrap.innerHTML = `
          <div class="${cardCls} p-10 text-center flex flex-col items-center gap-3">
            <h3 class="text-[16px] font-semibold">${getSuppliers().length ? 'No suppliers match these filters' : 'No suppliers yet.'}</h3>
            <p class="text-[13px] opacity-75">Adjust industry, score range, or location criteria to view suppliers.</p>
            <button type="button" id="cb-dir-empty-reset" class="${btnCls}">Reset Filters</button>
          </div>
        `;
        gridWrap.querySelector('#cb-dir-empty-reset')?.addEventListener('click', resetFilters);
      }
    }

    function resetFilters() {
      search = '';
      industryFilter = 'All Industries';
      scoreRange = 'All Scores';
      includeVerified = true;
      includeSelfReported = true;
      locationFilter = '';
      if (searchEl) searchEl.value = '';
      if (indEl) indEl.value = industryFilter;
      if (scoreEl) scoreEl.value = scoreRange;
      if (verEl) verEl.checked = true;
      if (selfEl) selfEl.checked = true;
      if (locEl) locEl.value = '';
      renderGrid();
    }

    targetEl.querySelector('#cb-dir-back')?.addEventListener('click', () =>
      goBack(isAuthenticated ? 'dashboard' : 'landing')
    );
    searchEl?.addEventListener('input', (e) => { search = e.target.value; renderGrid(); });
    sortEl?.addEventListener('change', (e) => { sortBy = e.target.value; renderGrid(); });
    indEl?.addEventListener('change', (e) => { industryFilter = e.target.value; renderGrid(); });
    scoreEl?.addEventListener('change', (e) => { scoreRange = e.target.value; renderGrid(); });
    verEl?.addEventListener('change', (e) => { includeVerified = e.target.checked; renderGrid(); });
    selfEl?.addEventListener('change', (e) => { includeSelfReported = e.target.checked; renderGrid(); });
    locEl?.addEventListener('input', (e) => { locationFilter = e.target.value; renderGrid(); });
    targetEl.querySelector('#cb-dir-reset')?.addEventListener('click', resetFilters);

    renderGrid();
    apiListDirectory()
      .then((res) => {
        if (Array.isArray(res?.companies) && res.companies.length > 0) {
          remoteSuppliers = res.companies.map((c) => ({
            id: c.id,
            name: c.name,
            industry: c.industry || 'General Freight',
            location: c.location || '—',
            score: Math.min(100, Math.max(0, Math.round(100 - (c.intensityKgPerTon || 0) / 10))),
            verificationStatus: c.aiVerifiedPct > 0 ? 'Verified' : 'Self-reported',
            aiExtractedPct: c.aiVerifiedPct || 0,
            lastVerifiedAt: '',
          }));
          if (targetEl.isConnected) renderGrid();
        }
      })
      .catch(() => {
        // Keep empty state when backend is unreachable
      });
  }

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'directory',
      title: 'Supplier Directory',
      renderContent: mountBody,
    });
    return;
  }

  container.innerHTML = `
    <div class="min-h-screen flex flex-col bg-background">
      <header class="bg-surface border-b border-outline-variant">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button type="button" data-nav="landing" class="flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0">
            <span class="w-7 h-7 rounded-sm bg-primary text-on-primary flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">eco</span>
            </span>
            <span class="font-headline text-title-lg text-on-surface tracking-tight">CarbonTrack</span>
          </button>
          <nav class="flex items-center gap-6">
            <button type="button" data-nav="methodology" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Methodology</button>
            <button type="button" data-nav="verify" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Verify Document</button>
          </nav>
          <button type="button" data-nav="landing" class="px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md cursor-pointer whitespace-nowrap shrink-0">Sign In</button>
        </div>
      </header>
      <main id="cb-public-dir-main" class="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1"></main>
      ${renderSiteFooterHtml()}
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
  mountBody(container.querySelector('#cb-public-dir-main'));
}

import { apiVerifyHash } from '../api.js';
import { getState, goBack, navigate, toast } from '../store.js';
import { bindSiteFooter, esc, icon, renderSiteFooterHtml } from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

export function renderVerificationPage(container) {
  const { verifiedReports, activeVerifyHash, isAuthenticated } = getState();
  let currentHash = activeVerifyHash || verifiedReports[0]?.hash || '';
  let remoteMatched = null;
  let lookupInput = '';
  let copied = false;

  function renderCard(targetEl) {
    const matched =
      remoteMatched ||
      verifiedReports.find(
        (r) =>
          r.hash.toLowerCase() === currentHash.trim().toLowerCase() ||
          r.shortHash.toLowerCase() === currentHash.trim().toLowerCase()
      ) ||
      null;
    const displayHash = matched
      ? `${matched.hash.slice(0, 16)}...${matched.hash.slice(-10)}`
      : currentHash;

    const cardCls = isAuthenticated
      ? 'cb-pane cb-land overflow-hidden'
      : 'bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden';
    const headCls = isAuthenticated
      ? 'flex items-center justify-between border-b border-[var(--cb-line)] px-6 py-4'
      : 'px-6 py-4 bg-surface-container-low border-b border-outline-variant flex items-center justify-between';

    targetEl.innerHTML = `
      <div class="mx-auto w-full max-w-2xl flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <button type="button" id="cb-ver-back" class="${isAuthenticated ? 'cb-btn cb-btn-ghost cb-btn-sm' : 'inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap'}">
            ${icon('arrowLeft', 15)}
            <span>Back</span>
          </button>
        </div>
        <div class="${cardCls}" style="--cb-i:0">
          <div class="${headCls}">
            <span class="font-mono text-xs font-semibold opacity-75">Cryptographic Ledger Check</span>
            <span class="font-mono text-xs font-bold" style="${
              isAuthenticated
                ? `color:${matched ? 'var(--cb-up)' : 'var(--cb-down)'}`
                : `color:${matched ? '#065F46' : '#991B1B'}`
            }">${matched ? 'SHA-256 Match' : 'No Record'}</span>
          </div>

          <div class="p-6 sm:p-8 flex flex-col gap-6">
            ${
              matched
                ? `
              <div class="flex flex-col items-center text-center gap-3">
                <div class="w-14 h-14 rounded-full flex items-center justify-center" style="${
                  isAuthenticated
                    ? 'background:var(--cb-up-soft);color:var(--cb-up);'
                    : 'background:#D1FAE5;color:#065F46;'
                }">
                  ${icon('checkCircle', 30)}
                </div>
                <h2 class="text-[24px] font-bold tracking-[-0.02em]">Document Verified</h2>
                <p class="text-xs font-semibold" style="${
                  isAuthenticated ? 'color:var(--cb-up);' : 'color:#065F46;'
                }">Integrity Confirmed — document has not been tampered with</p>
              </div>

              <dl class="divide-y divide-[var(--cb-line)] border-t border-b border-[var(--cb-line)] text-[13.5px]">
                <div class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <dt class="font-medium opacity-75">Document Hash</dt>
                  <dd class="flex items-center gap-2">
                    <code class="font-mono text-xs px-2.5 py-1 rounded-[10px] bg-black/5">${esc(displayHash)}</code>
                    <button type="button" id="ct-copy-hash-btn" class="${
                      isAuthenticated
                        ? 'cb-btn cb-btn-sm'
                        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline text-xs cursor-pointer'
                    }">
                      ${icon(copied ? 'check' : 'copy', 13)}
                      <span>${copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Upload Timestamp</dt>
                  <dd class="font-mono font-semibold">${esc(matched.uploadDate)}</dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Organization</dt>
                  <dd class="font-semibold">${esc(matched.organization)}</dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Anchor Shipment ID</dt>
                  <dd class="font-mono font-semibold">${esc(matched.shipmentId)}</dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Factor Version</dt>
                  <dd class="font-mono font-semibold">${esc(matched.factorVersion)}</dd>
                </div>
              </dl>
              `
                : `
              <div class="flex flex-col items-center text-center gap-3 py-4">
                <div class="w-14 h-14 rounded-full flex items-center justify-center" style="${
                  isAuthenticated
                    ? 'background:var(--cb-down-soft);color:var(--cb-down);'
                    : 'background:#FEE2E2;color:#991B1B;'
                }">
                  ${icon('shieldAlert', 30)}
                </div>
                <h2 class="text-[22px] font-bold">Hash Not Found</h2>
                <p class="text-sm opacity-80 max-w-md">No verified report matches <code class="font-mono">${esc(currentHash)}</code>. Confirm you copied the complete SHA-256 hash.</p>
                <button type="button" id="ct-load-latest-btn" class="${
                  isAuthenticated
                    ? 'cb-btn cb-btn-ink cb-btn-sm'
                    : 'mt-2 px-4 py-2 rounded bg-primary text-on-primary text-sm cursor-pointer'
                }">Load Latest Verified Report</button>
              </div>
              `
            }

            <form id="ct-verify-form" class="flex flex-col sm:flex-row gap-2 pt-1">
              <input id="ct-verify-input" type="text" value="${esc(lookupInput)}" placeholder="Paste SHA-256 hash or prefix to verify..." aria-label="Verify another SHA-256 hash" class="${
                isAuthenticated
                  ? 'cb-input font-mono text-xs flex-1'
                  : 'flex-1 rounded border border-outline bg-surface px-3 py-2 font-mono text-mono-sm text-on-surface focus:outline-none'
              }"/>
              <button type="submit" class="${
                isAuthenticated
                  ? 'cb-btn cb-btn-ink'
                  : 'px-4 py-2 rounded border border-outline bg-surface text-on-surface hover:bg-surface-container font-label text-label-md cursor-pointer'
              }">Check Hash</button>
            </form>

            <div class="${
              isAuthenticated
                ? 'cb-well rounded-[14px] p-4 flex items-start gap-2.5 text-xs opacity-85'
                : 'rounded bg-surface-container-low border border-outline-variant p-4 flex items-start gap-2.5 text-body-sm text-on-surface-variant'
            }">
              ${icon('info', 16, 'mt-0.5 flex-none')}
              <p>This page confirms the uploaded document matches its cryptographic hash. It does not certify the accuracy of the underlying data.</p>
            </div>
          </div>
        </div>
      </div>
    `;

    targetEl.querySelector('#cb-ver-back')?.addEventListener('click', () =>
      goBack(isAuthenticated ? 'reports' : 'landing')
    );

    targetEl.querySelector('#ct-copy-hash-btn')?.addEventListener('click', () => {
      const text = matched?.hash || currentHash;
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      copied = true;
      toast('Copied document SHA-256 hash');
      renderCard(targetEl);
      window.setTimeout(() => {
        copied = false;
        if (targetEl.isConnected) renderCard(targetEl);
      }, 2000);
    });

    targetEl.querySelector('#ct-load-latest-btn')?.addEventListener('click', () => {
      currentHash = verifiedReports[0]?.hash || '';
      renderCard(targetEl);
    });

    targetEl.querySelector('#ct-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = targetEl.querySelector('#ct-verify-input')?.value?.trim();
      if (!v) return;
      lookupInput = v;
      currentHash = v;
      remoteMatched = null;
      try {
        const res = await apiVerifyHash(v);
        if (res?.verified) {
          remoteMatched = {
            hash: res.document?.fileHash || v,
            shortHash: (res.document?.fileHash || v).slice(0, 12),
            uploadDate: res.document?.createdAt || '',
            organization: res.organization?.name || 'Verified Organization',
            shipmentId: res.shipment?.id || 'Linked Record',
            factorVersion: res.shipment?.factorVersion || 'GLEC_v3',
          };
        }
      } catch {
        remoteMatched = null;
      }
      renderCard(targetEl);
    });
  }

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'verify',
      title: 'SHA-256 Verification',
      renderContent: renderCard,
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
            <button type="button" data-nav="directory" class="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer whitespace-nowrap shrink-0">Directory</button>
          </nav>
          <button type="button" data-nav="landing" class="px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md cursor-pointer whitespace-nowrap shrink-0">Sign In</button>
        </div>
      </header>
      <main id="ct-verify-main" class="flex-1 flex flex-col items-center justify-center px-4 py-12"></main>
      ${renderSiteFooterHtml()}
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
  renderCard(container.querySelector('#ct-verify-main'));
}

import { apiVerifyHash } from '../api.js';
import { formatDisplayDate } from '../emissions.js';
import { getState, goBack, navigate, toast } from '../store.js';
import {
  bindPublicHeader,
  bindSiteFooter,
  esc,
  icon,
  renderPublicHeaderHtml,
  renderSiteFooterHtml,
} from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

export function renderVerificationPage(container) {
  const { verifiedReports, activeVerifyHash, isAuthenticated } = getState();
  let currentHash = activeVerifyHash || verifiedReports[0]?.hash || '';
  let remoteMatched = null;
  let lookupInput = '';
  let copied = false;
  let verifying = false;

  function findLocalMatch(hash) {
    const clean = (hash || '').trim().toLowerCase();
    if (!clean) return null;
    return (
      verifiedReports.find(
        (r) =>
          (r.hash || '').toLowerCase() === clean ||
          (r.shortHash || '').toLowerCase() === clean
      ) || null
    );
  }

  function renderCard(targetEl) {
    if (!targetEl) return;
    const matched = remoteMatched || findLocalMatch(currentHash);
    const displayHash = matched
      ? `${matched.hash.slice(0, 16)}...${matched.hash.slice(-10)}`
      : currentHash;
    const uploadDisplay = matched?.uploadDate
      ? formatDisplayDate(String(matched.uploadDate).slice(0, 10))
      : '—';
    const hasPeriod = matched?.periodStart && matched?.periodEnd;

    const cardCls = isAuthenticated
      ? 'cb-pane cb-land overflow-hidden'
      : 'bg-white border border-black/10 rounded-[12px] shadow-sm overflow-hidden';
    const headCls = isAuthenticated
      ? 'flex items-center justify-between border-b border-[var(--cb-line)] px-6 py-4'
      : 'px-6 py-4 bg-[#F4F5F3] border-b border-black/8 flex items-center justify-between';

    targetEl.innerHTML = `
      <div class="mx-auto w-full max-w-2xl flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <button type="button" id="cb-ver-back" class="${isAuthenticated ? 'cb-btn cb-btn-ghost cb-btn-sm' : 'inline-flex items-center gap-1.5 text-[14px] font-medium text-[#525252] hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap'}">
            ${icon('arrowLeft', 15)}
            <span>Back</span>
          </button>
        </div>
        <div class="${cardCls}" style="--cb-i:0">
          <div class="${headCls}">
            <span class="font-mono text-xs font-semibold opacity-75">Cryptographic Ledger Check</span>
            <span class="font-mono text-xs font-bold" style="${
              isAuthenticated
                ? `color:${verifying ? 'var(--cb-muted)' : matched ? 'var(--cb-up)' : 'var(--cb-down)'}`
                : `color:${verifying ? '#4B5563' : matched ? '#065F46' : '#991B1B'}`
            }">${verifying ? 'Checking Ledger...' : matched ? 'SHA-256 Match' : 'No Record'}</span>
          </div>

          <div class="p-6 sm:p-8 flex flex-col gap-6">
            ${
              verifying && !matched
                ? `
              <div class="flex flex-col items-center text-center gap-2 py-8">
                <h2 class="text-[20px] font-bold">Checking cryptographic ledger...</h2>
                <p class="text-sm opacity-75">Verifying SHA-256 fingerprint <code class="font-mono">${esc(currentHash.slice(0, 16))}</code>.</p>
              </div>
              `
                : matched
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

              <dl class="divide-y divide-[var(--cb-line,rgba(0,0,0,0.08))] border-t border-b border-[var(--cb-line,rgba(0,0,0,0.08))] text-[13.5px]">
                <div class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <dt class="font-medium opacity-75">Document Hash</dt>
                  <dd class="flex items-center gap-2">
                    <code class="font-mono text-xs px-2.5 py-1 rounded-[10px] bg-black/5">${esc(displayHash)}</code>
                    <button type="button" id="ct-copy-hash-btn" class="${
                      isAuthenticated
                        ? 'cb-btn cb-btn-sm'
                        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-black/15 text-xs font-medium hover:bg-[#F4F5F3] cursor-pointer'
                    }">
                      ${icon(copied ? 'check' : 'copy', 13)}
                      <span>${copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Sealed Date</dt>
                  <dd class="font-mono font-semibold">${esc(uploadDisplay)}</dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Organization</dt>
                  <dd class="font-semibold">${esc(matched.organization)}</dd>
                </div>
                ${
                  hasPeriod
                    ? `
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Reporting Period</dt>
                  <dd class="font-mono font-semibold">${esc(formatDisplayDate(matched.periodStart))} – ${esc(formatDisplayDate(matched.periodEnd))}</dd>
                </div>
                `
                    : ''
                }
                ${
                  matched.totalCo2eKg != null
                    ? `
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Sealed Scope 3 Footprint</dt>
                  <dd class="font-mono font-semibold">${Number(matched.totalCo2eKg).toFixed(1)} kg CO₂e${matched.shipmentCount ? ` (${matched.shipmentCount} shipments)` : ''}</dd>
                </div>
                `
                    : ''
                }
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Anchor Record ID</dt>
                  <dd class="font-mono font-semibold">${esc(matched.shipmentId || 'Period Ledger Seal')}</dd>
                </div>
                <div class="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt class="font-medium opacity-75">Factor Version</dt>
                  <dd class="font-mono font-semibold">${esc(matched.factorVersion || 'GLEC_v3')}</dd>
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
                <h2 class="text-[22px] font-bold">${currentHash ? 'Hash Not Found' : 'Enter a SHA-256 Fingerprint'}</h2>
                <p class="text-sm opacity-80 max-w-md">${
                  currentHash
                    ? `No verified report matches <code class="font-mono">${esc(currentHash)}</code>. Confirm you copied the complete SHA-256 hash.`
                    : 'Paste a 12-character short seal or full 64-character SHA-256 hash from any CarbonTrack supplier report below.'
                }</p>
                ${
                  verifiedReports[0]
                    ? `<button type="button" id="ct-load-latest-btn" class="${
                        isAuthenticated
                          ? 'cb-btn cb-btn-ink cb-btn-sm'
                          : 'ct-btn ct-btn-primary mt-2'
                      }">Load Latest Verified Report</button>`
                    : ''
                }
              </div>
              `
            }

            <form id="ct-verify-form" class="flex flex-col sm:flex-row gap-2 pt-1">
              <input id="ct-verify-input" type="text" value="${esc(lookupInput)}" placeholder="Paste SHA-256 hash or 12-char seal..." aria-label="Verify another SHA-256 hash" class="${
                isAuthenticated
                  ? 'cb-input font-mono text-xs flex-1'
                  : 'ct-verify-input flex-1'
              }"/>
              <button type="submit" ${verifying ? 'disabled' : ''} class="${
                isAuthenticated
                  ? 'cb-btn cb-btn-ink'
                  : 'ct-btn ct-btn-primary'
              }">${verifying ? 'Verifying...' : 'Check Hash'}</button>
            </form>

            <div class="${
              isAuthenticated
                ? 'cb-well rounded-[14px] p-4 flex items-start gap-2.5 text-xs opacity-85'
                : 'rounded-[8px] bg-[#F4F5F3] border border-black/8 p-4 flex items-start gap-2.5 text-[13px] text-[#4B5563]'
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
      remoteMatched = null;
      currentHash = verifiedReports[0]?.hash || '';
      renderCard(targetEl);
    });

    targetEl.querySelector('#ct-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = targetEl.querySelector('#ct-verify-input')?.value?.trim();
      if (!v || verifying) return;
      lookupInput = v;
      currentHash = v;
      remoteMatched = null;
      await lookupRemoteHash(targetEl, v);
    });
  }

  async function lookupRemoteHash(targetEl, hash) {
    if (!hash) return;
    verifying = true;
    renderCard(targetEl);
    try {
      const res = await apiVerifyHash(hash);
      if (res?.verified) {
        const doc = res.document || {};
        const rep = res.report || null;
        remoteMatched = {
          hash: doc.fileHash || rep?.fileHash || hash,
          shortHash: (doc.fileHash || rep?.fileHash || hash).slice(0, 12),
          uploadDate: doc.createdAt || rep?.createdAt || '',
          organization: res.organization?.name || 'Verified Organization',
          shipmentId: res.shipment?.id || (rep ? 'Period Ledger Seal' : 'Linked Record'),
          factorVersion: res.shipment?.factorVersion || rep?.factorVersion || 'GLEC_v3',
          periodStart: rep?.periodStart || null,
          periodEnd: rep?.periodEnd || null,
          totalCo2eKg: rep?.totalCo2eKg ?? null,
          shipmentCount: rep?.shipmentCount ?? null,
        };
      }
    } catch {
      remoteMatched = null;
    } finally {
      verifying = false;
      if (targetEl?.isConnected) renderCard(targetEl);
    }
  }

  function mountWithOptionalAutoLookup(targetEl) {
    renderCard(targetEl);
    if (currentHash && !findLocalMatch(currentHash)) {
      lookupRemoteHash(targetEl, currentHash);
    }
  }

  if (isAuthenticated) {
    mountWorkspaceShell(container, {
      activeRoute: 'verify',
      title: 'SHA-256 Verification',
      renderContent: mountWithOptionalAutoLookup,
    });
    return;
  }

  container.innerHTML = `
    <div class="ct-landing min-h-screen flex flex-col">
      ${renderPublicHeaderHtml({ activeRoute: 'verify', isAuthenticated })}
      <main id="ct-verify-main" class="flex-1 flex flex-col items-center justify-center px-4 py-12"></main>
      ${renderSiteFooterHtml()}
    </div>
  `;

  bindPublicHeader(container);
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  bindSiteFooter(container);
  mountWithOptionalAutoLookup(container.querySelector('#ct-verify-main'));
}

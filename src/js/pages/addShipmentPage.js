import { apiExtractDocument } from '../api.js';
import {
  GLEC_FACTORS,
  MODE_TO_DEFAULT_VEHICLE,
  VEHICLE_TO_MODE,
  calculateCo2eKg,
  calculateUncertaintyRange,
} from '../emissions.js';
import { addShipment, goBack, navigate, toast } from '../store.js';
import { bindSegmented, esc, icon, segmentedHtml } from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const MODES = [
  { mode: 'Truck', icon: 'truck', defaultVehicle: 'Heavy Truck' },
  { mode: 'Train', icon: 'train', defaultVehicle: 'Rail Freight' },
  { mode: 'Ship', icon: 'ship', defaultVehicle: 'Sea Freight' },
  { mode: 'Plane', icon: 'plane', defaultVehicle: 'Air Freight' },
];

const VEHICLE_OPTIONS = [
  'Light Truck',
  'Heavy Truck',
  'Rail Freight',
  'Sea Freight',
  'Air Freight',
];

const CORRIDOR_PRESETS = [
  { origin: 'Mumbai', destination: 'Delhi', distanceKm: 1420 },
  { origin: 'Pune', destination: 'Bengaluru', distanceKm: 840 },
  { origin: 'Chennai', destination: 'Hyderabad', distanceKm: 630 },
  { origin: 'Ahmedabad', destination: 'Mundra Port', distanceKm: 390 },
];

export function renderAddShipmentPage(container) {
  let entryTab = 'ai';
  let supplier = '';
  let shipmentDate = new Date().toISOString().slice(0, 10);
  let weightTons = '';
  let costInr = '';
  let transportMode = 'Truck';
  let vehicleType = 'Heavy Truck';
  let origin = '';
  let destination = '';
  let distanceKm = '';
  let uploadedFileName = '';
  let uploadedDocumentId = null;
  let extractBadgeLabel = '';
  let extractStatus = '';
  let extractError = '';

  mountWorkspaceShell(container, {
    activeRoute: 'add-shipment',
    title: 'Add Shipment',
    renderContent: (contentEl) => {
      contentEl.innerHTML = `
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" id="cb-add-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
              <div id="cb-add-method-wrap"></div>
            </div>
            <span class="cb-faint font-mono text-xs">Corridor Estimator + GLEC v3</span>
          </div>

          <div class="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
            <div class="lg:col-span-8 flex flex-col gap-4">
              <div id="cb-ai-upload-card"></div>

              <section class="cb-pane cb-land p-5 sm:p-6" style="--cb-i:1" aria-label="Shipment form">
                <form id="cb-add-ship-form" class="flex flex-col gap-5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Supplier Name</span>
                      <input id="cb-in-supplier" type="text" placeholder="e.g., BlueDart Logistics" value="${esc(supplier)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Shipment Date</span>
                      <input id="cb-in-date" type="date" value="${esc(shipmentDate)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Weight (tons)</span>
                      <input id="cb-in-weight" type="number" step="0.1" min="0.1" placeholder="12.5" value="${esc(weightTons)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Freight Spend (₹)</span>
                      <input id="cb-in-cost" type="number" min="0" placeholder="0 if unknown" value="${esc(costInr)}" required class="cb-input"/>
                    </label>
                  </div>

                  <div class="grid gap-2">
                    <span class="cb-muted text-[12.5px] font-semibold">Transport Mode</span>
                    <div id="cb-mode-btns" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>
                  </div>

                  <label class="grid gap-1.5">
                    <span class="cb-muted text-[12.5px] font-semibold">Vehicle Classification</span>
                    <select id="cb-in-vehicle" class="cb-input">
                      ${VEHICLE_OPTIONS.map(
                        (v) =>
                          `<option value="${esc(v)}" ${v === vehicleType ? 'selected' : ''}>${esc(v)}${GLEC_FACTORS[v] == null ? '' : ` (${GLEC_FACTORS[v]} kg CO₂e/t-km)`}</option>`
                      ).join('')}
                    </select>
                  </label>

                  <div class="border-t border-[var(--cb-line)] pt-4 grid gap-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-sm font-semibold">Route Corridor &amp; Distance</span>
                      <span class="cb-faint font-mono text-xs">GLEC v3 Corridor Math</span>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick freight corridor presets">
                      <span class="cb-faint text-[11.5px] font-semibold mr-1">Quick lanes:</span>
                      ${CORRIDOR_PRESETS.map(
                        (p, i) => `
                        <button type="button" data-corridor-preset="${i}" class="rounded-full px-2.5 py-1 text-[11.5px] font-semibold cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)] transition-colors">
                          ${esc(p.origin)} → ${esc(p.destination)} (${p.distanceKm} km)
                        </button>
                      `
                      ).join('')}
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-xs font-semibold">Pickup Origin</span>
                        <input id="cb-in-origin" type="text" placeholder="e.g., Mumbai" value="${esc(origin)}" class="cb-input"/>
                      </label>
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-xs font-semibold">Delivery Destination</span>
                        <input id="cb-in-dest" type="text" placeholder="e.g., Delhi" value="${esc(destination)}" class="cb-input"/>
                      </label>
                    </div>

                    <div class="relative w-full h-44 rounded-[18px] bg-[var(--cb-well)] border border-[var(--cb-line)] overflow-hidden">
                      <svg viewBox="0 0 600 200" class="w-full h-full" role="img" aria-label="Route corridor diagram">
                        <path d="M0 50 H600 M0 100 H600 M0 150 H600 M120 0 V200 M280 0 V200 M450 0 V200" stroke="var(--cb-line)" stroke-width="1.2"/>
                        <path d="M125 140 C210 128, 310 86, 475 56" fill="none" stroke="var(--cb-primary)" stroke-width="3.5" stroke-dasharray="6 4"/>
                        <circle cx="125" cy="140" r="7" fill="var(--cb-primary)" stroke="#FFFFFF" stroke-width="2.5"/>
                        <circle cx="475" cy="56" r="7" fill="var(--cb-up)" stroke="#FFFFFF" stroke-width="2.5"/>
                      </svg>
                      <div class="cb-float absolute bottom-3 left-3 rounded-full px-3 py-1 flex items-center gap-2 text-xs font-semibold">
                        <span class="w-2 h-2 rounded-full bg-[var(--cb-primary)]"></span>
                        <span id="cb-corridor-origin">Pickup: ${esc(origin || 'Origin')}</span>
                      </div>
                      <div class="cb-float absolute top-3 right-3 rounded-full px-3 py-1 flex items-center gap-2 text-xs font-semibold">
                        <span class="w-2 h-2 rounded-full bg-[var(--cb-up)]"></span>
                        <span id="cb-corridor-dest">Delivery: ${esc(destination || 'Destination')}</span>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-[12.5px] font-semibold">Distance (km)</span>
                        <input id="cb-in-distance" type="number" min="1" placeholder="1420" value="${esc(distanceKm)}" required class="cb-input"/>
                      </label>
                      <div class="rounded-[14px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold" style="background:var(--cb-warn-soft);color:var(--cb-warn)">
                        ${icon('info', 16)}
                        <span>Estimated CO₂e carries ±12% band.</span>
                      </div>
                    </div>
                  </div>

                  <div class="flex justify-end pt-2">
                    <button type="submit" class="cb-btn cb-btn-ink">Save Shipment to Ledger</button>
                  </div>
                </form>
              </section>
            </div>

            <aside class="lg:col-span-4 lg:sticky lg:top-2">
              <section id="cb-live-estimate-card" class="cb-ocean cb-land p-5 sm:p-6 flex flex-col gap-5" style="--cb-i:2" aria-label="Live carbon estimate"></section>
            </aside>
          </div>
        </div>
      `;

      const methodWrap = contentEl.querySelector('#cb-add-method-wrap');
      const uploadCardEl = contentEl.querySelector('#cb-ai-upload-card');
      const modeBtnsEl = contentEl.querySelector('#cb-mode-btns');
      const liveCardEl = contentEl.querySelector('#cb-live-estimate-card');

      const inSupplier = contentEl.querySelector('#cb-in-supplier');
      const inDate = contentEl.querySelector('#cb-in-date');
      const inWeight = contentEl.querySelector('#cb-in-weight');
      const inCost = contentEl.querySelector('#cb-in-cost');
      const inVehicle = contentEl.querySelector('#cb-in-vehicle');
      const inOrigin = contentEl.querySelector('#cb-in-origin');
      const inDest = contentEl.querySelector('#cb-in-dest');
      const inDist = contentEl.querySelector('#cb-in-distance');
      const corridorOriginEl = contentEl.querySelector('#cb-corridor-origin');
      const corridorDestEl = contentEl.querySelector('#cb-corridor-dest');

      function renderMethodTabs() {
        methodWrap.innerHTML = segmentedHtml({
          id: 'cb-add-method-seg',
          tabs: true,
          label: 'Ingestion method',
          items: [
            { id: 'ai', label: 'AI Receipt Extract' },
            { id: 'manual', label: 'Manual Entry' },
          ],
          value: entryTab,
        });
        bindSegmented(methodWrap.querySelector('#cb-add-method-seg'), (val) => {
          entryTab = val;
          renderMethodTabs();
          renderUploadCard();
        });
      }

      function renderUploadCard() {
        if (entryTab !== 'ai') {
          uploadCardEl.innerHTML = '';
          return;
        }
        uploadCardEl.innerHTML = `
          <section class="cb-pane cb-land p-5 flex flex-col gap-3.5" style="--cb-i:0" aria-label="Upload freight invoice">
            <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div class="flex items-center gap-3.5">
                <span class="grid h-11 w-11 flex-none place-items-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                  ${icon('fileUp', 20)}
                </span>
                <div>
                  <p class="text-[14.5px] font-semibold">Upload invoice image or PDF</p>
                  <p class="cb-faint text-xs">${uploadedFileName ? `Loaded: ${esc(uploadedFileName)}` : 'No invoice selected.'}</p>
                </div>
              </div>
              <div class="flex items-center gap-2.5 shrink-0">
                <input id="cb-file-input" type="file" accept="image/*,.pdf,.txt,.csv" class="hidden" aria-label="Upload freight receipt"/>
                <button type="button" id="cb-choose-file-btn" ${extractStatus === 'loading' ? 'disabled' : ''} class="cb-btn cb-btn-sm">
                  ${extractStatus === 'loading' ? 'Extracting...' : 'Choose File'}
                </button>
                ${
                  extractStatus === 'success'
                    ? `<span class="inline-flex items-center gap-1 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full" style="background:var(--cb-up-soft);color:var(--cb-up)">${icon('checkCircle', 13)}${esc(extractBadgeLabel || 'PARSED')}</span>`
                    : ''
                }
                ${
                  extractStatus === 'loading'
                    ? `<span class="font-mono text-[11px] font-semibold" style="color:var(--cb-warn)">PARSING...</span>`
                    : ''
                }
              </div>
            </div>

            ${
              extractStatus === 'error' && extractError
                ? `<div role="alert" class="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style="background:var(--cb-down-soft);color:var(--cb-down)">${icon('alertCircle', 16)}<span>${esc(extractError)} Review or edit fields manually below.</span></div>`
                : extractStatus === 'success'
                  ? `<div role="status" class="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style="background:var(--cb-up-soft);color:var(--cb-up)">${icon('checkCircle', 15)}<span>AI extracted fields populated below. Please confirm or edit before saving.</span></div>`
                  : `<div class="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-xs cb-muted bg-[var(--cb-well)]">${icon('info', 15)}<span>Upload a freight bill, LR, or PDF invoice to auto-extract carrier, date, weight, and freight spend.</span></div>`
            }
          </section>
        `;

        const fileInput = uploadCardEl.querySelector('#cb-file-input');
        uploadCardEl.querySelector('#cb-choose-file-btn')?.addEventListener('click', () => {
          fileInput?.click();
        });
        fileInput?.addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const sizeKb = Math.max(1, Math.round(file.size / 1024));
          uploadedFileName = `${file.name} (${sizeKb} KB)`;
          extractStatus = 'loading';
          extractError = '';
          renderUploadCard();

          try {
            const data = await apiExtractDocument(file);
            uploadedDocumentId = data.documentId || null;
            const ex = data.extracted || {};
            if (ex.supplierName) { supplier = ex.supplierName; if (inSupplier) inSupplier.value = supplier; }
            if (ex.date) { shipmentDate = ex.date; if (inDate) inDate.value = shipmentDate; }
            if (typeof ex.weightTons === 'number' && ex.weightTons > 0) {
              weightTons = String(ex.weightTons);
              if (inWeight) inWeight.value = weightTons;
            }
            if (typeof ex.cost === 'number' && ex.cost >= 0) {
              costInr = String(ex.cost);
              if (inCost) inCost.value = costInr;
            }
            if (typeof ex.distanceKm === 'number' && ex.distanceKm > 0) {
              distanceKm = String(ex.distanceKm);
              if (inDist) inDist.value = distanceKm;
            }
            if (ex.origin) { origin = String(ex.origin); if (inOrigin) inOrigin.value = origin; }
            if (ex.destination) { destination = String(ex.destination); if (inDest) inDest.value = destination; }
            if (ex.transportMode && MODE_TO_DEFAULT_VEHICLE[ex.transportMode]) {
              transportMode = ex.transportMode;
              vehicleType = MODE_TO_DEFAULT_VEHICLE[transportMode];
              if (inVehicle) inVehicle.value = vehicleType;
            }

            if (data.provider === 'gemini') {
              extractBadgeLabel =
                data.sourceType === 'scanned_pdf'
                  ? 'Gemini Vision (Scanned PDF)'
                  : data.sourceType === 'image'
                    ? 'Gemini Vision (Image)'
                    : 'Gemini (Digital PDF)';
            } else if (data.provider === 'openai') {
              extractBadgeLabel = 'OpenAI';
            } else if (data.provider === 'tesseract') {
              extractBadgeLabel = 'Local OCR';
            } else {
              extractBadgeLabel = 'Structured Parse';
            }

            extractStatus = 'success';
            toast(`Extracted freight fields from ${file.name}`);
            renderUploadCard();
            renderModeButtons();
            syncLiveEstimate();
          } catch (err) {
            extractStatus = 'error';
            extractBadgeLabel = '';
            extractError = err?.message || 'Could not extract fields from invoice.';
            renderUploadCard();
          }
        });
      }

      function renderModeButtons() {
        modeBtnsEl.innerHTML = MODES.map((m) => {
          const active = transportMode === m.mode;
          return `
            <button type="button" data-mode-pick="${esc(m.mode)}" class="flex items-center justify-center gap-2 h-11 rounded-[14px] text-[13.5px] font-semibold transition-all ${
              active
                ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                : 'bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] cb-muted hover:bg-[var(--cb-glass-3)] hover:text-[var(--cb-text)]'
            }">
              ${icon(m.icon, 17)}
              <span>${esc(m.mode)}</span>
            </button>
          `;
        }).join('');
        modeBtnsEl.querySelectorAll('[data-mode-pick]').forEach((btn) => {
          btn.addEventListener('click', () => {
            transportMode = btn.dataset.modePick;
            vehicleType = MODE_TO_DEFAULT_VEHICLE[transportMode];
            if (inVehicle) inVehicle.value = vehicleType;
            renderModeButtons();
            syncLiveEstimate();
          });
        });
      }

      function syncLiveEstimate() {
        const w = parseFloat(weightTons) || 0;
        const d = parseFloat(distanceKm) || 0;
        const co2 = calculateCo2eKg(w, d, vehicleType);
        const range = calculateUncertaintyRange(co2);
        const hasCalc = co2 != null && co2 > 0;
        if (corridorOriginEl) corridorOriginEl.textContent = `Pickup: ${origin || 'Origin'}`;
        if (corridorDestEl) corridorDestEl.textContent = `Delivery: ${destination || 'Destination'}`;

        liveCardEl.innerHTML = `
          <div class="flex items-center justify-between">
            <h2 class="text-[15px] font-semibold">Live Estimate</h2>
            <span class="font-mono text-xs font-semibold opacity-80">±12%</span>
          </div>
          <div>
            <p class="cb-faint font-mono text-[11px] uppercase tracking-wider">COMPUTED CO₂e</p>
            <p class="mt-1 text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">${hasCalc ? `${co2.toFixed(1)} kg` : '0.0 kg'}</p>
            <p class="cb-muted mt-2 font-mono text-xs">${hasCalc && range ? `Range: ${range.min.toFixed(1)} – ${range.max.toFixed(1)} kg CO₂e` : 'Enter weight & distance to calculate'}</p>
          </div>
          <dl class="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 text-[13px]">
            <div class="flex justify-between"><dt class="cb-muted">Methodology</dt><dd class="font-mono font-semibold">GLEC_v3</dd></div>
            <div class="flex justify-between"><dt class="cb-muted">Emission Factor</dt><dd class="font-mono font-semibold">${GLEC_FACTORS[vehicleType] ?? '—'} kg/t-km</dd></div>
            <div class="flex justify-between"><dt class="cb-muted">Calculation Engine</dt><dd class="font-mono font-semibold">Deterministic</dd></div>
          </dl>
          <button type="button" id="cb-go-sim-btn" class="inline-flex items-center justify-between rounded-full bg-white/15 px-4 py-2.5 text-[13px] font-semibold transition-colors hover:bg-white/25">
            <span>Try What-If Simulator</span>
            ${icon('arrowRight', 15)}
          </button>
        `;
        liveCardEl.querySelector('#cb-go-sim-btn')?.addEventListener('click', () => navigate('simulator'));
      }

      contentEl.querySelectorAll('[data-corridor-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = CORRIDOR_PRESETS[Number(btn.dataset.corridorPreset)];
          if (!preset) return;
          origin = preset.origin;
          destination = preset.destination;
          distanceKm = String(preset.distanceKm);
          if (inOrigin) inOrigin.value = origin;
          if (inDest) inDest.value = destination;
          if (inDist) inDist.value = distanceKm;
          syncLiveEstimate();
        });
      });

      inSupplier?.addEventListener('input', (e) => { supplier = e.target.value; });
      inDate?.addEventListener('input', (e) => { shipmentDate = e.target.value; });
      inWeight?.addEventListener('input', (e) => { weightTons = e.target.value; syncLiveEstimate(); });
      inCost?.addEventListener('input', (e) => { costInr = e.target.value; });
      inDist?.addEventListener('input', (e) => { distanceKm = e.target.value; syncLiveEstimate(); });
      inOrigin?.addEventListener('input', (e) => { origin = e.target.value; syncLiveEstimate(); });
      inDest?.addEventListener('input', (e) => { destination = e.target.value; syncLiveEstimate(); });
      inVehicle?.addEventListener('change', (e) => {
        vehicleType = e.target.value;
        transportMode = VEHICLE_TO_MODE[vehicleType] || 'Truck';
        renderModeButtons();
        syncLiveEstimate();
      });

      contentEl.querySelector('#cb-add-ship-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        const isAi = entryTab === 'ai' && (extractStatus === 'success' || Boolean(uploadedDocumentId));
        const w = parseFloat(weightTons) || 0;
        const d = parseFloat(distanceKm) || 0;
        const c = parseFloat(costInr) || 0;
        const co2 = calculateCo2eKg(w, d, vehicleType);
        if (co2 == null || w <= 0 || d <= 0) {
          toast('Enter valid shipment weight and distance.');
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
        }
        try {
          const created = await addShipment({
            date: shipmentDate,
            supplier: supplier.trim(),
            weightTons: w,
            distanceKm: d,
            costInr: c,
            transportMode,
            vehicleType,
            origin: origin.trim(),
            destination: destination.trim(),
            co2eKg: co2,
            dataSource: isAi ? 'AI-Extracted' : 'Manual',
            verification: isAi ? 'Verified' : 'Self-reported',
            documentId: isAi ? uploadedDocumentId : null,
            invoiceFileName: isAi ? uploadedFileName.split(' (')[0] : undefined,
          });
          toast(`Saved ${created.id} (${created.co2eKg.toFixed(1)} kg CO₂e)`);
          navigate('shipments');
        } catch (err) {
          toast(err?.message || 'Failed to save shipment.');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save Shipment to Ledger';
          }
        }
      });

      contentEl.querySelector('#cb-add-back')?.addEventListener('click', () => goBack('shipments'));
      renderMethodTabs();
      renderUploadCard();
      renderModeButtons();
      syncLiveEstimate();
    },
  });
}

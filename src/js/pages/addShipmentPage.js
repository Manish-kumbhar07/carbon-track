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

export function renderAddShipmentPage(container) {
  let entryTab = 'ai';
  let supplier = 'Delux Furniture';
  let shipmentDate = '2026-12-14';
  let weightTons = '2.0';
  let costInr = '1500';
  let transportMode = 'Truck';
  let vehicleType = 'Heavy Truck';
  let origin = 'Bhiwandi Hub';
  let destination = 'Mumbai Warehouse';
  let distanceKm = '35';
  let uploadedFileName = 'delux_invoice_dec14.pdf (142 KB)';
  let extractStatus = 'success';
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
            <span class="cb-faint font-mono text-xs">OSRM Distance + GLEC_v3_2026.1</span>
          </div>

          <div class="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
            <div class="lg:col-span-8 flex flex-col gap-4">
              <div id="cb-ai-upload-card"></div>

              <section class="cb-pane cb-land p-5 sm:p-6" style="--cb-i:1" aria-label="Shipment form">
                <form id="cb-add-ship-form" class="flex flex-col gap-5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Supplier Name</span>
                      <input id="cb-in-supplier" type="text" value="${esc(supplier)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Shipment Date</span>
                      <input id="cb-in-date" type="date" value="${esc(shipmentDate)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Weight (tons)</span>
                      <input id="cb-in-weight" type="number" step="0.1" min="0.1" value="${esc(weightTons)}" required class="cb-input"/>
                    </label>
                    <label class="grid gap-1.5">
                      <span class="cb-muted text-[12.5px] font-semibold">Freight Spend (₹)</span>
                      <input id="cb-in-cost" type="number" min="0" value="${esc(costInr)}" required class="cb-input"/>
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
                          `<option value="${esc(v)}" ${v === vehicleType ? 'selected' : ''}>${esc(v)} (${GLEC_FACTORS[v]} kg CO₂e/t-km)</option>`
                      ).join('')}
                    </select>
                  </label>

                  <div class="border-t border-[var(--cb-line)] pt-4 grid gap-3.5">
                    <div class="flex items-center justify-between">
                      <span class="text-sm font-semibold">Route Corridor &amp; Distance</span>
                      <span class="cb-faint font-mono text-xs">OSRM Road Routing</span>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-xs font-semibold">Pickup Origin</span>
                        <input id="cb-in-origin" type="text" value="${esc(origin)}" class="cb-input"/>
                      </label>
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-xs font-semibold">Delivery Destination</span>
                        <input id="cb-in-dest" type="text" value="${esc(destination)}" class="cb-input"/>
                      </label>
                    </div>

                    <div class="relative w-full h-44 rounded-[18px] bg-[var(--cb-well)] border border-[var(--cb-line)] overflow-hidden">
                      <svg viewBox="0 0 600 200" class="w-full h-full" role="img" aria-label="Route corridor preview">
                        <path d="M0 50 H600 M0 100 H600 M0 150 H600 M120 0 V200 M280 0 V200 M450 0 V200" stroke="var(--cb-line)" stroke-width="1.2"/>
                        <path d="M125 140 C210 128, 310 86, 475 56" fill="none" stroke="var(--cb-primary)" stroke-width="3.5" stroke-dasharray="6 4"/>
                        <circle cx="125" cy="140" r="7" fill="var(--cb-primary)" stroke="#FFFFFF" stroke-width="2.5"/>
                        <circle cx="475" cy="56" r="7" fill="var(--cb-up)" stroke="#FFFFFF" stroke-width="2.5"/>
                      </svg>
                      <div class="cb-float absolute bottom-3 left-3 rounded-full px-3 py-1 flex items-center gap-2 text-xs font-semibold">
                        <span class="w-2 h-2 rounded-full bg-[var(--cb-primary)]"></span>
                        <span id="cb-corridor-origin">Pickup: ${esc(origin)}</span>
                      </div>
                      <div class="cb-float absolute top-3 right-3 rounded-full px-3 py-1 flex items-center gap-2 text-xs font-semibold">
                        <span class="w-2 h-2 rounded-full bg-[var(--cb-up)]"></span>
                        <span id="cb-corridor-dest">Delivery: ${esc(destination)}</span>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                      <label class="grid gap-1.5">
                        <span class="cb-muted text-[12.5px] font-semibold">Distance (km)</span>
                        <input id="cb-in-distance" type="number" min="1" value="${esc(distanceKm)}" required class="cb-input"/>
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
                  <p class="cb-faint text-xs">Loaded: ${esc(uploadedFileName)}</p>
                </div>
              </div>
              <div class="flex items-center gap-2.5 shrink-0">
                <input id="cb-file-input" type="file" accept="image/*,.pdf,.txt,.csv" class="hidden" aria-label="Upload freight receipt"/>
                <button type="button" id="cb-choose-file-btn" ${extractStatus === 'loading' ? 'disabled' : ''} class="cb-btn cb-btn-sm">
                  ${extractStatus === 'loading' ? 'Extracting...' : 'Choose File'}
                </button>
                ${
                  extractStatus === 'success'
                    ? `<span class="inline-flex items-center gap-1 font-mono text-[11px] font-semibold" style="color:var(--cb-up)">${icon('checkCircle', 13)}PARSED</span>`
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
                : ''
            }

            <div role="status" class="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style="background:var(--cb-warn-soft);color:var(--cb-warn)">
              ${icon('info', 15)}
              <span>AI extracted this data. Confirm or edit parameters before saving.</span>
            </div>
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
            const base64 = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ''));
              reader.onerror = () => reject(new Error('Failed to read selected file.'));
              reader.readAsDataURL(file);
            });
            const res = await fetch('/api/extract-receipt', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileData: base64,
                mimeType: file.type || 'application/pdf',
                fileName: file.name,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.extracted) {
              throw new Error(data.error || 'Extraction request failed.');
            }
            const ex = data.extracted;
            if (ex.supplier) { supplier = ex.supplier; if (inSupplier) inSupplier.value = supplier; }
            if (ex.shipmentDate) { shipmentDate = ex.shipmentDate; if (inDate) inDate.value = shipmentDate; }
            if (typeof ex.weightTons === 'number' && ex.weightTons > 0) {
              weightTons = String(ex.weightTons);
              if (inWeight) inWeight.value = weightTons;
            }
            if (typeof ex.costInr === 'number' && ex.costInr > 0) {
              costInr = String(ex.costInr);
              if (inCost) inCost.value = costInr;
            }
            if (ex.transportMode) transportMode = ex.transportMode;
            if (ex.vehicleType) {
              vehicleType = ex.vehicleType;
              if (inVehicle) inVehicle.value = vehicleType;
            }
            if (ex.origin) { origin = ex.origin; if (inOrigin) inOrigin.value = origin; }
            if (ex.destination) { destination = ex.destination; if (inDest) inDest.value = destination; }
            if (typeof ex.distanceKm === 'number' && ex.distanceKm > 0) {
              distanceKm = String(ex.distanceKm);
              if (inDist) inDist.value = distanceKm;
            }
            extractStatus = 'success';
            toast(`Extracted freight fields from ${file.name}`);
            renderUploadCard();
            renderModeButtons();
            syncLiveEstimate();
          } catch (err) {
            extractStatus = 'error';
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
        if (corridorOriginEl) corridorOriginEl.textContent = `Pickup: ${origin}`;
        if (corridorDestEl) corridorDestEl.textContent = `Delivery: ${destination}`;

        liveCardEl.innerHTML = `
          <div class="flex items-center justify-between">
            <h2 class="text-[15px] font-semibold">Live Estimate</h2>
            <span class="font-mono text-xs font-semibold opacity-80">±12%</span>
          </div>
          <div>
            <p class="cb-faint font-mono text-[11px] uppercase tracking-wider">COMPUTED CO₂e</p>
            <p class="mt-1 text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">${co2.toFixed(1)} kg</p>
            <p class="cb-muted mt-2 font-mono text-xs">Range: ${range.min.toFixed(1)} – ${range.max.toFixed(1)} kg CO₂e</p>
          </div>
          <dl class="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 text-[13px]">
            <div class="flex justify-between"><dt class="cb-muted">Methodology</dt><dd class="font-mono font-semibold">GLEC_v3</dd></div>
            <div class="flex justify-between"><dt class="cb-muted">Emission Factor</dt><dd class="font-mono font-semibold">${GLEC_FACTORS[vehicleType]} kg/t-km</dd></div>
            <div class="flex justify-between"><dt class="cb-muted">Routing Engine</dt><dd class="font-mono font-semibold">OSRM Road</dd></div>
          </dl>
          <button type="button" id="cb-go-sim-btn" class="inline-flex items-center justify-between rounded-full bg-white/15 px-4 py-2.5 text-[13px] font-semibold transition-colors hover:bg-white/25">
            <span>Try What-If Simulator</span>
            ${icon('arrowRight', 15)}
          </button>
        `;
        liveCardEl.querySelector('#cb-go-sim-btn')?.addEventListener('click', () => navigate('simulator'));
      }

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

      contentEl.querySelector('#cb-add-ship-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const isAi = entryTab === 'ai';
        const w = parseFloat(weightTons) || 0;
        const d = parseFloat(distanceKm) || 0;
        const c = parseFloat(costInr) || 0;
        const co2 = calculateCo2eKg(w, d, vehicleType);

        const created = addShipment({
          date: shipmentDate,
          supplier: supplier.trim() || 'Freight Carrier',
          weightTons: w,
          distanceKm: d,
          costInr: c,
          transportMode,
          vehicleType,
          origin: origin.trim() || 'Origin Hub',
          destination: destination.trim() || 'Destination Warehouse',
          co2eKg: co2,
          dataSource: isAi ? 'AI-Extracted' : 'Manual',
          verification: isAi ? 'Verified' : 'Self-reported',
          invoiceFileName: isAi ? uploadedFileName.split(' (')[0] : undefined,
        });
        toast(`Saved ${created.id} (${created.co2eKg.toFixed(1)} kg CO₂e)`);
        navigate('shipments');
      });

      contentEl.querySelector('#cb-add-back')?.addEventListener('click', () => goBack('shipments'));
      renderMethodTabs();
      renderUploadCard();
      renderModeButtons();
      syncLiveEstimate();
    },
  });
}

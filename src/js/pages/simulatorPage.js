import { computeScenarioRow } from '../emissions.js';
import { getState, goBack, navigate, saveScenario, toast } from '../store.js';
import { esc, icon } from '../ui.js';
import { mountWorkspaceShell } from '../workspaceShell.js';

const SCENARIO_MODES = ['Heavy Truck', 'Rail Freight', 'Sea Freight', 'Air Freight'];

export function renderSimulatorPage(container) {
  const { selectedShipmentId, shipments } = getState();
  let activeId = selectedShipmentId || shipments[0]?.id;
  let savedNotice = '';

  mountWorkspaceShell(container, {
    activeRoute: 'simulator',
    title: 'Scenario Simulator',
    renderContent: (contentEl) => {
      function renderBody() {
        const { shipments: list, savedScenarios } = getState();
        const shipment = list.find((s) => s.id === activeId) || list[0];
        if (!shipment) {
          contentEl.innerHTML = `
            <div class="cb-pane p-10 text-center grid place-items-center gap-3">
              ${icon('sliders', 28)}
              <h2 class="text-base font-semibold">No shipments available for simulation</h2>
              <p class="cb-muted text-xs max-w-md">Add a shipment first to compare emissions and freight spend trade-offs across Truck, Rail, Sea, and Air corridors.</p>
              <div class="flex flex-wrap items-center justify-center gap-2 mt-1">
                <button type="button" id="cb-sim-empty-back" class="cb-btn cb-btn-sm">${icon('arrowLeft', 14)}Back</button>
                <button type="button" id="cb-sim-empty-add" class="cb-btn cb-btn-sm cb-btn-ink">${icon('plus', 14)}Add Shipment</button>
              </div>
            </div>
          `;
          contentEl.querySelector('#cb-sim-empty-back')?.addEventListener('click', () => goBack('dashboard'));
          contentEl.querySelector('#cb-sim-empty-add')?.addEventListener('click', () => navigate('add-shipment'));
          return;
        }

        const hasCost = Number(shipment.costInr) > 0;
        const scenarioRows = SCENARIO_MODES.map((mode) =>
          computeScenarioRow(
            mode,
            shipment.weightTons,
            shipment.distanceKm,
            shipment.costInr,
            shipment.vehicleType,
            shipment.co2eKg
          )
        );

        const railRow = scenarioRows.find((r) => r.vehicle === 'Rail Freight');
        let recommendedMode = null;
        if (railRow && railRow.co2Saved > 0) recommendedMode = 'Rail Freight';
        else {
          const best = [...scenarioRows].sort((a, b) => b.co2Saved - a.co2Saved)[0];
          if (best && best.co2Saved > 0) recommendedMode = best.vehicle;
        }
        const recRow = scenarioRows.find((r) => r.vehicle === recommendedMode);

        contentEl.innerHTML = `
          <div class="flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2.5 flex-1">
                <button type="button" id="cb-sim-back" class="cb-btn cb-btn-ghost cb-btn-sm">${icon('arrowLeft', 15)}Back</button>
                <div class="min-w-[220px] flex-1 sm:max-w-[340px]">
                  <select id="cb-sim-select" aria-label="Select shipment to simulate" class="cb-input rounded-full">
                    ${list
                      .slice(0, 12)
                      .map(
                        (s) =>
                          `<option value="${esc(s.id)}" ${s.id === shipment.id ? 'selected' : ''}>${esc(s.id)} · ${esc(s.supplier)} · ${s.weightTons.toFixed(1)}t · ${s.distanceKm}km</option>`
                      )
                      .join('')}
                  </select>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="cb-sim-save" class="cb-btn">Save Scenario</button>
                <button type="button" id="cb-sim-share" class="cb-btn cb-btn-ink">${icon('share', 15)}Share with Buyer</button>
              </div>
            </div>

            ${
              savedNotice
                ? `
              <div role="status" class="flex items-center justify-between gap-3 rounded-[18px] px-4 py-3 text-[13px] font-semibold" style="background:var(--cb-up-soft);color:var(--cb-up)">
                <div class="flex items-center gap-2">${icon('checkCircle', 17)}<span>${esc(savedNotice)}</span></div>
                <button type="button" id="cb-sim-dismiss" class="text-xs underline">Dismiss</button>
              </div>
            `
                : ''
            }

            <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
              ${
                recRow
                  ? `
                <section class="cb-tile cb-mint cb-land lg:col-span-4 p-5 flex flex-col justify-between gap-3" style="--cb-i:0" aria-label="Recommended mode shift">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider cb-muted">Recommended Switch</span>
                    <span class="text-[11px] font-bold" style="color:var(--cb-up)">Best Carbon Delta</span>
                  </div>
                  <div>
                    <p class="text-[24px] font-bold leading-tight tracking-[-0.025em]">${esc(shipment.vehicleType)} → ${esc(recRow.vehicle)}</p>
                    <p class="cb-muted mt-1 text-[13px]">
                      Avoids <strong>${recRow.co2Saved.toFixed(1)} kg CO₂e</strong> on this ${shipment.distanceKm} km route${
                        hasCost && recRow.costDiff < 0
                          ? ` and saves ₹${Math.abs(recRow.costDiff).toLocaleString('en-IN')}.`
                          : '.'
                      }
                    </p>
                  </div>
                </section>
              `
                  : ''
              }

              <section class="cb-pane cb-land p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 ${recRow ? 'lg:col-span-8' : 'lg:col-span-12'}" style="--cb-i:1" aria-label="Baseline shipment parameters">
                <div><p class="cb-faint font-mono text-[11px]">SUPPLIER</p><p class="mt-1 text-[14.5px] font-semibold">${esc(shipment.supplier)}</p></div>
                <div><p class="cb-faint font-mono text-[11px]">WEIGHT</p><p class="mt-1 text-[14.5px] font-semibold">${shipment.weightTons.toFixed(1)} tons</p></div>
                <div><p class="cb-faint font-mono text-[11px]">DISTANCE</p><p class="mt-1 text-[14.5px] font-semibold">${shipment.distanceKm} km</p></div>
                <div><p class="cb-faint font-mono text-[11px]">CURRENT MODE</p><p class="mt-1 text-[14.5px] font-semibold">${esc(shipment.vehicleType)}</p></div>
                <div><p class="cb-faint font-mono text-[11px]">CURRENT CO₂e</p><p class="mt-1 text-[14.5px] font-semibold">${shipment.co2eKg.toFixed(1)} kg</p></div>
                <div><p class="cb-faint font-mono text-[11px]">FREIGHT COST</p><p class="mt-1 text-[14.5px] font-semibold">${hasCost ? `₹${shipment.costInr.toLocaleString('en-IN')}` : '<span class="cb-muted">Not logged</span>'}</p></div>
              </section>
            </div>

            <section class="cb-pane cb-land overflow-hidden" style="--cb-i:2" aria-label="Mode switch comparison table">
              <div class="cb-scroll overflow-x-auto">
                <table class="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr class="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-3 pl-5 pr-3.5 font-semibold">Transport Mode</th>
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-3 text-right font-semibold">Estimated CO₂e</th>
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-3 text-right font-semibold">Estimated Cost</th>
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-3 text-right font-semibold">CO₂ Saved</th>
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-3 text-right font-semibold">Cost Difference</th>
                      <th scope="col" class="whitespace-nowrap border-b border-[var(--cb-line)] py-3 pl-3.5 pr-5 text-right font-semibold">₹ per kg Avoided</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${scenarioRows
                      .map((row) => {
                        const isCurrent = row.vehicle === shipment.vehicleType;
                        const isRec = !isCurrent && row.vehicle === recommendedMode;
                        const savesCo2 = row.co2Saved > 0;
                        const addsCo2 = row.co2Diff > 0;
                        return `
                        <tr class="cb-row border-b border-[var(--cb-line)] last:border-b-0 ${isRec ? 'bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]' : ''}">
                          <td class="whitespace-nowrap py-3.5 pl-5 pr-3.5">
                            <div class="flex flex-wrap items-center gap-2">
                              <span class="font-semibold">${esc(row.vehicle)}${isCurrent ? ' (Current)' : ''}</span>
                              ${isRec ? `<span class="text-[11px] font-bold" style="color:var(--cb-up)">· Recommended</span>` : ''}
                            </div>
                          </td>
                          <td class="whitespace-nowrap px-3.5 py-3.5 text-right font-mono text-xs font-semibold">${row.estimatedCo2.toFixed(1)} kg</td>
                          <td class="whitespace-nowrap px-3.5 py-3.5 text-right font-mono text-xs font-semibold">${hasCost ? `₹${row.estimatedCost.toLocaleString('en-IN')}` : '<span class="cb-faint">—</span>'}</td>
                          <td class="whitespace-nowrap px-3.5 py-3.5 text-right font-semibold">
                            ${
                              isCurrent
                                ? '<span class="cb-faint">—</span>'
                                : savesCo2
                                ? `<span style="color:var(--cb-up)">saves ${row.co2Saved.toFixed(1)} kg</span>`
                                : `<span style="color:var(--cb-down)">+${Math.abs(row.co2Diff).toFixed(1)} kg</span>`
                            }
                          </td>
                          <td class="whitespace-nowrap px-3.5 py-3.5 text-right font-semibold">
                            ${
                              isCurrent || !hasCost
                                ? '<span class="cb-faint">—</span>'
                                : row.costDiff < 0
                                ? `<span style="color:var(--cb-up)">−₹${Math.abs(row.costDiff).toLocaleString('en-IN')}</span>`
                                : `<span ${addsCo2 ? 'style="color:var(--cb-down)"' : ''}>+₹${row.costDiff.toLocaleString('en-IN')}</span>`
                            }
                          </td>
                          <td class="whitespace-nowrap py-3.5 pl-3.5 pr-5 text-right font-semibold">
                            ${
                              isCurrent || !hasCost || !row.inrSavedPerKg
                                ? '<span class="cb-faint">—</span>'
                                : `<span style="color:var(--cb-up)">₹${row.inrSavedPerKg} saved/kg</span>`
                            }
                          </td>
                        </tr>
                      `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </section>

            ${
              savedScenarios.length > 0
                ? `
              <section class="cb-pane cb-land p-5" style="--cb-i:3" aria-label="Saved scenarios">
                <div class="flex items-center justify-between mb-3">
                  <h2 class="text-sm font-semibold">Saved Abatement Scenarios (${savedScenarios.length})</h2>
                  <span class="cb-faint text-xs">Persisted to workspace</span>
                </div>
                <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  ${savedScenarios
                    .slice(0, 6)
                    .map(
                      (sc) => `
                    <button type="button" data-saved-ship="${esc(sc.shipmentId)}" class="cb-well rounded-[14px] p-3 text-left hover:shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-shadow">
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="font-mono font-semibold">${esc(sc.shipmentId)}</span>
                        <span class="font-semibold" style="color:${sc.co2SavedKg > 0 ? 'var(--cb-up)' : 'var(--cb-muted)'}">${sc.co2SavedKg > 0 ? `−${sc.co2SavedKg.toFixed(1)} kg` : 'Compared'}</span>
                      </div>
                      <p class="mt-1 text-[13px] font-semibold truncate">${esc(sc.fromMode)} → ${esc(sc.toMode)}</p>
                      <p class="cb-faint text-[11.5px] truncate">${esc(sc.supplier || 'Shipment scenario')}</p>
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </section>
            `
                : ''
            }

            <div class="cb-pane px-4 py-3 flex items-center gap-2.5 text-[13px] cb-muted">
              ${icon('shieldCheck', 17, 'text-[var(--cb-primary)] flex-none')}
              <span>Deterministic calculation using GLEC v3 factors — zero AI hallucination risk.</span>
            </div>
          </div>
        `;

        contentEl.querySelector('#cb-sim-back')?.addEventListener('click', () => goBack('shipments'));

        contentEl.querySelector('#cb-sim-select')?.addEventListener('change', (e) => {
          activeId = e.target.value;
          savedNotice = '';
          renderBody();
        });

        contentEl.querySelectorAll('[data-saved-ship]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeId = btn.dataset.savedShip;
            savedNotice = '';
            renderBody();
          });
        });

        contentEl.querySelector('#cb-sim-save')?.addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          const target =
            scenarioRows.find((r) => r.vehicle === (recommendedMode || 'Rail Freight')) ||
            scenarioRows[1];
          btn.disabled = true;
          btn.textContent = 'Saving...';
          try {
            await saveScenario({
              shipmentId: shipment.id,
              supplier: shipment.supplier,
              fromMode: shipment.vehicleType,
              toMode: target.vehicle,
              co2SavedKg: target.co2Saved,
              costDiffInr: hasCost ? target.costDiff : 0,
            });
            savedNotice = `Saved scenario: ${shipment.vehicleType} → ${target.vehicle} (${
              target.co2Saved > 0 ? `saves ${target.co2Saved.toFixed(1)} kg CO₂e` : 'mode comparison'
            }).`;
            toast(`Scenario saved for ${shipment.id}`);
            renderBody();
          } catch (err) {
            toast(err?.message || 'Could not save scenario.');
            btn.disabled = false;
            btn.textContent = 'Save Scenario';
          }
        });

        contentEl.querySelector('#cb-sim-share')?.addEventListener('click', () => navigate('reports'));
        contentEl.querySelector('#cb-sim-dismiss')?.addEventListener('click', () => {
          savedNotice = '';
          renderBody();
        });
      }

      renderBody();
    },
  });
}

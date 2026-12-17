export const GLEC_FACTORS = {
  'Light Truck': 0.11,
  'Heavy Truck': 0.08,
  'Rail Freight': 0.017,
  'Sea Freight': 0.011,
  'Air Freight': 0.6,
};

export const COST_MULTIPLIER_VS_HEAVY_TRUCK = {
  'Light Truck': 1.15,
  'Heavy Truck': 1.0,
  'Rail Freight': 0.7333,
  'Sea Freight': 0.6,
  'Air Freight': 4.0,
};

export const MODE_TO_DEFAULT_VEHICLE = {
  Truck: 'Heavy Truck',
  Train: 'Rail Freight',
  Ship: 'Sea Freight',
  Plane: 'Air Freight',
};

export const VEHICLE_TO_MODE = {
  'Light Truck': 'Truck',
  'Heavy Truck': 'Truck',
  'Rail Freight': 'Train',
  'Sea Freight': 'Ship',
  'Air Freight': 'Plane',
};

export function calculateCo2eKg(weightTons, distanceKm, vehicleType) {
  const factor = GLEC_FACTORS[vehicleType] ?? 0.08;
  const raw = weightTons * distanceKm * factor;
  return Number(raw.toFixed(1));
}

export function calculateUncertaintyRange(co2eKg) {
  return {
    min: Number((co2eKg * 0.88).toFixed(1)),
    max: Number((co2eKg * 1.12).toFixed(1)),
  };
}

export function formatDisplayDate(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export async function computeSha256Hex(payload) {
  const encoder = new TextEncoder();
  const data = encoder.encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function computeScenarioRow(
  targetVehicle,
  weightTons,
  distanceKm,
  baseCostInr,
  currentVehicle,
  currentCo2eKg
) {
  const estimatedCo2 = calculateCo2eKg(weightTons, distanceKm, targetVehicle);
  const baseFactor = COST_MULTIPLIER_VS_HEAVY_TRUCK[currentVehicle] || 1;
  const targetFactor = COST_MULTIPLIER_VS_HEAVY_TRUCK[targetVehicle] || 1;
  const estimatedCost = Math.round(((baseCostInr / baseFactor) * targetFactor) / 50) * 50;

  const co2Diff = Number((estimatedCo2 - currentCo2eKg).toFixed(1));
  const costDiff = estimatedCost - baseCostInr;
  const co2Saved = Number((currentCo2eKg - estimatedCo2).toFixed(1));
  const inrSavedPerKg =
    co2Saved > 0 && costDiff < 0 ? Math.round(Math.abs(costDiff) / co2Saved) : null;

  return {
    vehicle: targetVehicle,
    estimatedCo2,
    estimatedCost,
    co2Diff,
    co2Saved,
    costDiff,
    inrSavedPerKg,
  };
}

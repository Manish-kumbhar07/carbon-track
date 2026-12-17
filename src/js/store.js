import {
  apiCreateShipment,
  apiListShipments,
  apiLogin,
  apiMe,
  apiRegister,
  getToken,
  setToken,
} from './api.js';
import { computeSha256Hex } from './emissions.js';

let pendingPassword = '';

function mapUiModeToApi(mode) {
  if (mode === 'Truck' || mode === 'Road') return 'Road';
  if (mode === 'Train' || mode === 'Rail') return 'Rail';
  if (mode === 'Ship' || mode === 'Sea') return 'Sea';
  if (mode === 'Plane' || mode === 'Air') return 'Air';
  return mode || 'Road';
}

function mapApiModeToUi(mode) {
  if (mode === 'Road' || mode === 'Truck') return 'Truck';
  if (mode === 'Rail' || mode === 'Train') return 'Train';
  if (mode === 'Sea' || mode === 'Ship') return 'Ship';
  if (mode === 'Air' || mode === 'Plane') return 'Plane';
  return mode || 'Truck';
}

function mapApiShipmentToUi(s) {
  const uiMode = mapApiModeToUi(s.mode);
  return {
    id: s.id,
    supplier: s.supplierName,
    supplierName: s.supplierName,
    distanceKm: Number(s.distanceKm || 0),
    weightTons: Number(s.weightTons || 0),
    costInr: Number(s.costInr || 0),
    mode: s.mode,
    transportMode: uiMode,
    vehicle: s.vehicle,
    vehicleType: s.vehicle,
    co2eKg: Number(s.co2eKg || 0),
    uncertainty: Number(s.uncertainty || 12),
    factorVersion: s.factorVersion || 'GLEC_v3',
    dataSource: s.dataSource === 'AI_EXTRACTED' ? 'AI-Extracted' : 'Manual',
    verification: s.dataSource === 'AI_EXTRACTED' ? 'Verified' : 'Self-reported',
    documentId: s.documentId,
    date: s.date || '',
  };
}

const STORAGE_KEY = 'carbontrack_state_v2';
const DEFAULT_ORGANIZATION = {
  email: '',
  companyName: '',
  industry: '',
  location: '',
  ownerName: '',
};

const VALID_ROUTES = [
  'landing',
  'register',
  'onboarding',
  'dashboard',
  'add-shipment',
  'shipments',
  'simulator',
  'reports',
  'directory',
  'supplier-profile',
  'verify',
  'methodology',
  'settings',
];

function loadInitialPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.organization && Array.isArray(parsed.shipments)) {
        return {
          isAuthenticated: Boolean(parsed.isAuthenticated),
          pendingEmail: parsed.pendingEmail || '',
          organization: { ...DEFAULT_ORGANIZATION, ...parsed.organization },
          shipments: parsed.shipments,
          savedScenarios: Array.isArray(parsed.savedScenarios) ? parsed.savedScenarios : [],
          verifiedReports: Array.isArray(parsed.verifiedReports) ? parsed.verifiedReports : [],
          corbelTheme: parsed.corbelTheme === 'dark' ? 'dark' : 'light',
          corbelPalette:
            parsed.corbelPalette === 'mono' ||
            parsed.corbelPalette === 'pastel' ||
            parsed.corbelPalette === 'ocean' ||
            parsed.corbelPalette === 'sage'
              ? parsed.corbelPalette
              : 'sage',
        };
      }
    }
  } catch {
    // Use an empty workspace when persisted data cannot be read.
  }
  return {
    isAuthenticated: false,
    pendingEmail: '',
    organization: { ...DEFAULT_ORGANIZATION },
    shipments: [],
    savedScenarios: [],
    verifiedReports: [],
    corbelTheme: 'light',
    corbelPalette: 'sage',
  };
}

function getRouteFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return VALID_ROUTES.includes(hash) ? hash : 'landing';
}

const persisted = loadInitialPersisted();

const state = {
  ...persisted,
  route: getRouteFromHash(),
  selectedShipmentId: persisted.shipments[0]?.id || '',
  selectedSupplierId: '',
  activeVerifyHash: persisted.verifiedReports[0]?.hash || '',
  toasts: [],
};

const routeListeners = new Set();
const toastListeners = new Set();
const themeListeners = new Set();
const routeHistory = [];

const PRE_AUTH_ROUTES = new Set(['landing', 'register', 'onboarding']);

function persist() {
  try {
    const toSave = {
      isAuthenticated: state.isAuthenticated,
      pendingEmail: state.pendingEmail,
      organization: state.organization,
      shipments: state.shipments,
      savedScenarios: state.savedScenarios,
      verifiedReports: state.verifiedReports,
      corbelTheme: state.corbelTheme,
      corbelPalette: state.corbelPalette,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore storage quota errors
  }
}

function notifyRoute() {
  routeListeners.forEach((fn) => fn(state));
}

function notifyToasts() {
  toastListeners.forEach((fn) => fn(state.toasts));
}

function notifyTheme() {
  themeListeners.forEach((fn) => fn(state.corbelTheme, state.corbelPalette));
}

window.addEventListener('hashchange', () => {
  const next = getRouteFromHash();
  if (next !== state.route) {
    if (routeHistory[routeHistory.length - 1] !== state.route) {
      routeHistory.push(state.route);
      if (routeHistory.length > 30) routeHistory.shift();
    }
    state.route = next;
    notifyRoute();
  }
});

export function getState() {
  return state;
}

export function getSuppliers() {
  return [];
}

export function subscribeRoute(fn) {
  routeListeners.add(fn);
  return () => routeListeners.delete(fn);
}

export function subscribeToasts(fn) {
  toastListeners.add(fn);
  return () => toastListeners.delete(fn);
}

export function subscribeTheme(fn) {
  themeListeners.add(fn);
  return () => themeListeners.delete(fn);
}

export function navigate(nextRoute, options = {}) {
  if (options.shipmentId) state.selectedShipmentId = options.shipmentId;
  if (options.supplierId) state.selectedSupplierId = options.supplierId;
  if (options.verifyHash) state.activeVerifyHash = options.verifyHash;

  if (!options.isBack && state.route && nextRoute !== state.route) {
    if (routeHistory[routeHistory.length - 1] !== state.route) {
      routeHistory.push(state.route);
      if (routeHistory.length > 30) routeHistory.shift();
    }
  }

  state.route = nextRoute;
  const targetHash = `#/${nextRoute}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
  notifyRoute();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function canGoBack() {
  return routeHistory.length > 0;
}

export function goBack(fallbackRoute) {
  const defaultRoute = fallbackRoute || (state.isAuthenticated ? 'dashboard' : 'landing');
  let target = null;
  while (routeHistory.length > 0) {
    const candidate = routeHistory.pop();
    if (!candidate || candidate === state.route) continue;
    if (state.isAuthenticated && PRE_AUTH_ROUTES.has(candidate)) continue;
    target = candidate;
    break;
  }
  navigate(target || defaultRoute, { isBack: true });
}

export async function login(email, password = '') {
  const cleanEmail = (email || '').trim();
  if (password) {
    const res = await apiLogin({ email: cleanEmail, password });
    state.isAuthenticated = true;
    state.organization = {
      ...state.organization,
      id: res.organization?.id || '',
      email: res.user?.email || cleanEmail,
      companyName: res.organization?.name || '',
      industry: res.organization?.industry || '',
      location: res.organization?.location || '',
    };
    try {
      const shipRes = await apiListShipments();
      state.shipments = (shipRes.shipments || []).map(mapApiShipmentToUi);
      state.selectedShipmentId = state.shipments[0]?.id || '';
    } catch {
      state.shipments = [];
    }
  } else {
    state.isAuthenticated = true;
    state.organization = { ...state.organization, email: cleanEmail };
  }
  routeHistory.length = 0;
  persist();
  navigate('dashboard', { isBack: true });
}

export function startRegister(email, password = '') {
  state.pendingEmail = (email || '').trim();
  if (password) pendingPassword = password;
  persist();
  navigate(password ? 'onboarding' : 'register');
}

export async function completeOnboarding(org) {
  const email = state.pendingEmail || state.organization.email;
  const companyName = (org.companyName || '').trim();
  const industry = org.industry || '';
  const location = (org.location || '').trim();

  if (pendingPassword) {
    const res = await apiRegister({
      email,
      password: pendingPassword,
      companyName,
      industry,
      location,
    });
    pendingPassword = '';
    state.organization = {
      ...state.organization,
      id: res.organization?.id || '',
      email: res.user?.email || email,
      companyName: res.organization?.name || companyName,
      industry: res.organization?.industry || industry,
      location: res.organization?.location || location,
    };
  } else {
    state.organization = {
      ...state.organization,
      email,
      companyName,
      industry,
      location,
    };
  }

  state.isAuthenticated = true;
  state.pendingEmail = '';
  routeHistory.length = 0;
  persist();
  navigate('dashboard', { isBack: true });
}

export function logout() {
  state.isAuthenticated = false;
  setToken('');
  pendingPassword = '';
  routeHistory.length = 0;
  persist();
  navigate('landing', { isBack: true });
}

export async function refreshShipmentsFromApi() {
  if (!getToken()) return state.shipments;
  const shipRes = await apiListShipments();
  state.shipments = (shipRes.shipments || []).map(mapApiShipmentToUi);
  state.selectedShipmentId = state.shipments[0]?.id || '';
  persist();
  return state.shipments;
}

export async function addShipment(shipment) {
  if (getToken()) {
    const res = await apiCreateShipment({
      supplierName: shipment.supplier || shipment.supplierName,
      distanceKm: shipment.distanceKm,
      weightTons: shipment.weightTons,
      mode: mapUiModeToApi(shipment.transportMode || shipment.mode),
      vehicle: shipment.vehicleType || shipment.vehicle,
      dataSource: shipment.dataSource === 'AI-Extracted' ? 'AI_EXTRACTED' : 'MANUAL',
      documentId: shipment.documentId || null,
      date: shipment.date,
    });
    const created = mapApiShipmentToUi(res.shipment);
    state.shipments = [created, ...state.shipments];
    state.selectedShipmentId = created.id;
    persist();
    return created;
  }

  const newShipment = { ...shipment, id: `SHP-${Date.now()}` };
  state.shipments = [newShipment, ...state.shipments];
  state.selectedShipmentId = newShipment.id;
  persist();
  return newShipment;
}

// Hydrate session if a valid JWT exists in localStorage
if (getToken()) {
  apiMe()
    .then(async (res) => {
      state.isAuthenticated = true;
      state.organization = {
        ...state.organization,
        id: res.organization?.id || '',
        email: res.user?.email || state.organization.email,
        companyName: res.organization?.name || state.organization.companyName,
        industry: res.organization?.industry || state.organization.industry,
        location: res.organization?.location || state.organization.location,
      };
      await refreshShipmentsFromApi();
      notifyRoute();
    })
    .catch(() => {
      setToken('');
    });
}

export function saveScenario(scenario) {
  const saved = {
    ...scenario,
    id: `SCN-${Date.now()}`,
    savedAt: new Date().toISOString(),
  };
  state.savedScenarios = [saved, ...state.savedScenarios];
  persist();
  return saved;
}

export async function generateVerifiedReport(periodStart, periodEnd) {
  const matching = state.shipments.filter((s) => s.date >= periodStart && s.date <= periodEnd);
  const included = matching.length > 0 ? matching : state.shipments;
  const totalCo2e = Number(included.reduce((acc, s) => acc + s.co2eKg, 0).toFixed(1));
  const aiCount = included.filter((s) => s.dataSource === 'AI-Extracted').length;
  const aiPct = included.length > 0 ? Math.round((aiCount / included.length) * 100) : 0;
  const manualPct = 100 - aiPct;

  const payload = JSON.stringify({
    org: state.organization.companyName,
    periodStart,
    periodEnd,
    totalCo2e,
    shipmentIds: included.map((s) => s.id),
    ts: new Date().toISOString(),
  });
  const hash = await computeSha256Hex(payload);
  const nowUtc =
    new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      hour12: false,
    }) + ' UTC';

  const report = {
    hash,
    shortHash: hash.slice(0, 12),
    organization: state.organization.companyName,
    industry: state.organization.industry,
    periodStart,
    periodEnd,
    totalCo2eKg: totalCo2e,
    shipmentCount: included.length,
    aiPct,
    manualPct,
    factorVersion: '',
    uploadDate: nowUtc,
    shipmentId: included[0]?.id || '',
  };

  state.verifiedReports = [report, ...state.verifiedReports];
  state.activeVerifyHash = report.hash;
  persist();
  return report;
}

export function selectShipmentForSimulator(shipmentId) {
  navigate('simulator', { shipmentId });
}

export function openSupplierProfile(supplierId) {
  navigate('supplier-profile', { supplierId });
}

export function openVerification(hash) {
  navigate('verify', { verifyHash: hash || state.activeVerifyHash });
}

export function setCorbelTheme(theme) {
  state.corbelTheme = theme === 'dark' ? 'dark' : 'light';
  persist();
  notifyTheme();
}

export function setCorbelPalette(palette) {
  state.corbelPalette = palette;
  persist();
  notifyTheme();
}

export function updateOrganization(patch) {
  state.organization = { ...state.organization, ...patch };
  persist();
}

export function toast(text) {
  const id = Date.now() + Math.random();
  state.toasts = [...state.toasts.slice(-2), { id, text }];
  notifyToasts();
  window.setTimeout(() => {
    state.toasts = state.toasts.filter((x) => x.id !== id);
    notifyToasts();
  }, 3000);
}

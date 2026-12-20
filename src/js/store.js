import {
  apiCreateReport,
  apiCreateScenario,
  apiCreateShipment,
  apiListReports,
  apiListScenarios,
  apiListShipments,
  apiLogin,
  apiLogout,
  apiMe,
  apiRegister,
  apiUpdateOrganization,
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
    origin: s.origin || '',
    destination: s.destination || '',
    costInr: Number(s.costInr || 0),
    distanceKm: Number(s.distanceKm || 0),
    weightTons: Number(s.weightTons || 0),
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
    invoiceFileName: s.invoiceFileName || '',
    date: s.date || '',
  };
}

const DEFAULT_NOTIFY_PREFS = {
  ai: true,
  reports: true,
  alerts: true,
  digest: false,
};

const STORAGE_KEY = 'carbontrack_state_v2';
const DEFAULT_ORGANIZATION = {
  id: '',
  email: '',
  companyName: '',
  industry: '',
  location: '',
  ownerName: '',
  notifyPrefs: { ...DEFAULT_NOTIFY_PREFS },
  teamMembers: [],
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

function getHashParam(name) {
  const qIdx = window.location.hash.indexOf('?');
  if (qIdx === -1) return '';
  try {
    const params = new URLSearchParams(window.location.hash.slice(qIdx + 1));
    return params.get(name) || '';
  } catch {
    return '';
  }
}

function loadInitialPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.organization && Array.isArray(parsed.shipments)) {
        return {
          isAuthenticated: false,
          pendingEmail: parsed.pendingEmail || '',
          organization: {
            ...DEFAULT_ORGANIZATION,
            ...parsed.organization,
            notifyPrefs: {
              ...DEFAULT_NOTIFY_PREFS,
              ...(parsed.organization.notifyPrefs || {}),
            },
            teamMembers: Array.isArray(parsed.organization.teamMembers)
              ? parsed.organization.teamMembers
              : [],
          },
          shipments: parsed.shipments,
          savedScenarios: Array.isArray(parsed.savedScenarios) ? parsed.savedScenarios : [],
          verifiedReports: Array.isArray(parsed.verifiedReports) ? parsed.verifiedReports : [],
          selectedSupplierId: parsed.selectedSupplierId || '',
          corbelTheme: parsed.corbelTheme === 'dark' ? 'dark' : 'light',
          corbelPaletteCustomized: Boolean(parsed.corbelPaletteCustomized),
          corbelPalette:
            parsed.corbelPaletteCustomized &&
            (parsed.corbelPalette === 'mono' ||
              parsed.corbelPalette === 'pastel' ||
              parsed.corbelPalette === 'ocean' ||
              parsed.corbelPalette === 'sage')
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
    selectedSupplierId: '',
    corbelTheme: 'light',
    corbelPaletteCustomized: false,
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
  authResolved: false,
  route: getRouteFromHash(),
  selectedShipmentId: persisted.shipments[0]?.id || '',
  selectedSupplierId: getHashParam('id') || persisted.selectedSupplierId || '',
  activeVerifyHash: getHashParam('hash') || persisted.verifiedReports[0]?.hash || '',
  toasts: [],
};

const routeListeners = new Set();
const toastListeners = new Set();
const themeListeners = new Set();
const routeHistory = [];

const PRE_AUTH_ROUTES = new Set(['landing', 'register', 'onboarding']);

function applyOrgFromApi(orgObj, fallbackEmail = '') {
  if (!orgObj) return;
  state.organization = {
    ...DEFAULT_ORGANIZATION,
    ...state.organization,
    id: orgObj.id || state.organization.id || '',
    email: fallbackEmail || state.organization.email || '',
    companyName: orgObj.name ?? orgObj.companyName ?? state.organization.companyName ?? '',
    industry: orgObj.industry ?? state.organization.industry ?? '',
    location: orgObj.location ?? state.organization.location ?? '',
    ownerName: orgObj.ownerName ?? state.organization.ownerName ?? '',
    notifyPrefs: {
      ...DEFAULT_NOTIFY_PREFS,
      ...(orgObj.notifyPrefs || state.organization.notifyPrefs || {}),
    },
    teamMembers: Array.isArray(orgObj.teamMembers)
      ? orgObj.teamMembers
      : state.organization.teamMembers || [],
  };
}

function persist() {
  try {
    const toSave = {
      pendingEmail: state.pendingEmail,
      organization: state.organization,
      shipments: state.shipments,
      savedScenarios: state.savedScenarios,
      verifiedReports: state.verifiedReports,
      selectedSupplierId: state.selectedSupplierId,
      corbelTheme: state.corbelTheme,
      corbelPaletteCustomized: Boolean(state.corbelPaletteCustomized),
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
  const hashParam = getHashParam('hash');
  const idParam = getHashParam('id');
  if (hashParam) state.activeVerifyHash = hashParam;
  if (idParam) state.selectedSupplierId = idParam;
  if (next !== state.route || hashParam || idParam) {
    if (next !== state.route && routeHistory[routeHistory.length - 1] !== state.route) {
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

export function getPendingRegistration() {
  return {
    email: state.pendingEmail || state.organization.email || '',
    hasPassword: Boolean(pendingPassword),
  };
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
  if (options.supplierId) {
    state.selectedSupplierId = options.supplierId;
    persist();
  }
  if (options.verifyHash) state.activeVerifyHash = options.verifyHash;

  if (!options.isBack && state.route && nextRoute !== state.route) {
    if (routeHistory[routeHistory.length - 1] !== state.route) {
      routeHistory.push(state.route);
      if (routeHistory.length > 30) routeHistory.shift();
    }
  }

  state.route = nextRoute;
  let targetHash = `#/${nextRoute}`;
  if (nextRoute === 'verify' && state.activeVerifyHash) {
    targetHash = `#/verify?hash=${encodeURIComponent(state.activeVerifyHash)}`;
  } else if (nextRoute === 'supplier-profile' && state.selectedSupplierId) {
    targetHash = `#/supplier-profile?id=${encodeURIComponent(state.selectedSupplierId)}`;
  }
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

async function hydrateWorkspaceData() {
  const [shipRes, repRes, scnRes] = await Promise.allSettled([
    apiListShipments(),
    apiListReports(),
    apiListScenarios(),
  ]);
  if (shipRes.status === 'fulfilled') {
    state.shipments = (shipRes.value.shipments || []).map(mapApiShipmentToUi);
    state.selectedShipmentId = state.shipments[0]?.id || '';
  }
  if (repRes.status === 'fulfilled') {
    state.verifiedReports = repRes.value.reports || [];
    state.activeVerifyHash = getHashParam('hash') || state.verifiedReports[0]?.hash || '';
  }
  if (scnRes.status === 'fulfilled') {
    state.savedScenarios = scnRes.value.scenarios || [];
  }
}

export async function login(email, password = '') {
  const cleanEmail = (email || '').trim();
  const res = await apiLogin({ email: cleanEmail, password });
  state.isAuthenticated = true;
  applyOrgFromApi(res.organization, res.user?.email || cleanEmail);
  await hydrateWorkspaceData();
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

  if (!email || !pendingPassword) {
    throw new Error('Your registration step expired. Return to Step 1 to re-enter your email and password.');
  }

  const res = await apiRegister({
    email,
    password: pendingPassword,
    companyName,
    industry,
    location,
  });
  pendingPassword = '';
  applyOrgFromApi(res.organization, res.user?.email || email);

  state.isAuthenticated = true;
  state.pendingEmail = '';
  state.shipments = [];
  state.verifiedReports = [];
  state.savedScenarios = [];
  routeHistory.length = 0;
  persist();
  navigate('dashboard', { isBack: true });
}

export function logout() {
  state.isAuthenticated = false;
  apiLogout();
  pendingPassword = '';
  state.shipments = [];
  state.verifiedReports = [];
  state.savedScenarios = [];
  state.organization = { ...DEFAULT_ORGANIZATION };
  routeHistory.length = 0;
  persist();
  navigate('landing', { isBack: true });
}

export async function refreshShipmentsFromApi() {
  if (!getToken()) return state.shipments;
  await hydrateWorkspaceData();
  persist();
  return state.shipments;
}

export async function addShipment(shipment) {
  if (getToken()) {
    const res = await apiCreateShipment({
      supplierName: shipment.supplier || shipment.supplierName,
      origin: shipment.origin || '',
      destination: shipment.destination || '',
      costInr: Number(shipment.costInr || 0),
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

const PROTECTED_ROUTES = new Set([
  'dashboard',
  'add-shipment',
  'shipments',
  'simulator',
  'reports',
  'settings',
]);

// Hydrate session cleanly via server session cookie on startup
apiMe()
  .then(async (res) => {
    const wasAuthenticated = state.isAuthenticated;
    state.authResolved = true;
    state.isAuthenticated = true;
    applyOrgFromApi(res.organization, res.user?.email || '');
    await hydrateWorkspaceData();
    persist();
    if (PROTECTED_ROUTES.has(state.route) || !wasAuthenticated) {
      notifyRoute();
    }
  })
  .catch(() => {
    const wasAuthenticated = state.isAuthenticated;
    state.authResolved = true;
    state.isAuthenticated = false;
    setToken('');
    if (PROTECTED_ROUTES.has(state.route)) {
      navigate('landing', { isBack: true });
    } else if (wasAuthenticated) {
      notifyRoute();
    }
  });

export async function saveScenario(scenario) {
  if (getToken()) {
    try {
      const res = await apiCreateScenario(scenario);
      if (res?.scenario) {
        state.savedScenarios = [res.scenario, ...state.savedScenarios];
        persist();
        return res.scenario;
      }
    } catch {
      // Fallback to local state if request fails
    }
  }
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
  if (getToken()) {
    const res = await apiCreateReport({ periodStart, periodEnd });
    const report = res.report;
    state.verifiedReports = [report, ...state.verifiedReports];
    state.activeVerifyHash = report.hash;
    persist();
    return report;
  }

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
    factorVersion: included[0]?.factorVersion || 'GLEC_v3',
    uploadDate: new Date().toISOString(),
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
  const valid = palette === 'mono' || palette === 'pastel' || palette === 'ocean' || palette === 'sage';
  state.corbelPalette = valid ? palette : 'sage';
  state.corbelPaletteCustomized = true;
  persist();
  notifyTheme();
}

export async function updateOrganization(patch) {
  if (getToken()) {
    const res = await apiUpdateOrganization(patch);
    applyOrgFromApi(res.organization, patch.email || state.organization.email);
  } else {
    state.organization = { ...state.organization, ...patch };
  }
  persist();
  return state.organization;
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

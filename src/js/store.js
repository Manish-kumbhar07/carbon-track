import {
  DEFAULT_ORGANIZATION,
  SEED_SHIPMENTS,
  SEED_SUPPLIERS,
  SEED_VERIFIED_REPORTS,
} from './seedData.js';
import { computeSha256Hex } from './emissions.js';

const STORAGE_KEY = 'carbontrack_state_v1';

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
          organization: {
            ownerName: 'Aarav Mehta',
            ...parsed.organization,
          },
          shipments: parsed.shipments,
          savedScenarios: Array.isArray(parsed.savedScenarios) ? parsed.savedScenarios : [],
          verifiedReports:
            Array.isArray(parsed.verifiedReports) && parsed.verifiedReports.length > 0
              ? parsed.verifiedReports
              : SEED_VERIFIED_REPORTS,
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
    // Fallback to seed data
  }
  return {
    isAuthenticated: false,
    pendingEmail: '',
    organization: { ...DEFAULT_ORGANIZATION },
    shipments: [...SEED_SHIPMENTS],
    savedScenarios: [],
    verifiedReports: [...SEED_VERIFIED_REPORTS],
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
  selectedShipmentId: persisted.shipments[0]?.id || 'SHP-2026-1042',
  selectedSupplierId: SEED_SUPPLIERS[0].id,
  activeVerifyHash: SEED_VERIFIED_REPORTS[0].hash,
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
  return SEED_SUPPLIERS.map((s, idx) =>
    idx === 0
      ? {
          ...s,
          name: state.organization.companyName,
          industry: state.organization.industry,
          location: state.organization.location,
        }
      : s
  );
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

export function login(email) {
  const cleanEmail = (email || '').trim() || DEFAULT_ORGANIZATION.email;
  state.isAuthenticated = true;
  state.organization = { ...state.organization, email: cleanEmail };
  routeHistory.length = 0;
  persist();
  navigate('dashboard', { isBack: true });
}

export function startRegister(email) {
  state.pendingEmail = (email || '').trim();
  persist();
  navigate('onboarding');
}

export function completeOnboarding(org) {
  state.isAuthenticated = true;
  state.organization = {
    ...state.organization,
    email: state.pendingEmail || state.organization.email || DEFAULT_ORGANIZATION.email,
    companyName: (org.companyName || '').trim() || DEFAULT_ORGANIZATION.companyName,
    industry: org.industry || DEFAULT_ORGANIZATION.industry,
    location: (org.location || '').trim() || DEFAULT_ORGANIZATION.location,
  };
  state.pendingEmail = '';
  routeHistory.length = 0;
  persist();
  navigate('dashboard', { isBack: true });
}

export function logout() {
  state.isAuthenticated = false;
  routeHistory.length = 0;
  persist();
  navigate('landing', { isBack: true });
}

export function addShipment(shipment) {
  const nextNum = 1043 + state.shipments.length;
  const newShipment = { ...shipment, id: `SHP-2026-${nextNum}` };
  state.shipments = [newShipment, ...state.shipments];
  state.selectedShipmentId = newShipment.id;
  persist();
  return newShipment;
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
  const aiPct = included.length > 0 ? Math.round((aiCount / included.length) * 100) : 72;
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
    factorVersion: 'GLEC_v3_2026.1',
    uploadDate: nowUtc,
    shipmentId: included[0]?.id || 'SHP-2026-1042',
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

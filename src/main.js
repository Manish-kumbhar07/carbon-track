import { renderLandingPage } from './js/pages/landingPage.js';
import { getState, subscribeRoute } from './js/store.js';
import { cleanupWorkspaceShell } from './js/workspaceShell.js';

const PAGE_TITLES = {
  landing: 'CarbonTrack | Traceable Supply Chain Carbon Emissions',
  register: 'Create Account | CarbonTrack',
  onboarding: 'Setup Workspace | CarbonTrack',
  dashboard: 'Carbon Dashboard | CarbonTrack',
  'add-shipment': 'Add Shipment | CarbonTrack',
  shipments: 'Shipments Ledger | CarbonTrack',
  simulator: 'Scenario Simulator | CarbonTrack',
  reports: 'Traceable Reports | CarbonTrack',
  directory: 'Supplier Directory | CarbonTrack',
  'supplier-profile': 'Supplier Profile | CarbonTrack',
  verify: 'Verify Document | CarbonTrack',
  methodology: 'GLEC v3 Methodology | CarbonTrack',
  settings: 'Workspace Settings | CarbonTrack',
};

const ROUTE_LOADERS = {
  landing: () => Promise.resolve(renderLandingPage),
  register: () => import('./js/pages/registerPage.js').then((m) => m.renderRegisterPage),
  onboarding: () => import('./js/pages/onboardingPage.js').then((m) => m.renderOnboardingPage),
  dashboard: () => import('./js/pages/dashboardPage.js').then((m) => m.renderDashboardPage),
  'add-shipment': () => import('./js/pages/addShipmentPage.js').then((m) => m.renderAddShipmentPage),
  shipments: () => import('./js/pages/shipmentsListPage.js').then((m) => m.renderShipmentsListPage),
  simulator: () => import('./js/pages/simulatorPage.js').then((m) => m.renderSimulatorPage),
  reports: () => import('./js/pages/reportsPage.js').then((m) => m.renderReportsPage),
  directory: () => import('./js/pages/directoryPage.js').then((m) => m.renderDirectoryPage),
  'supplier-profile': () =>
    import('./js/pages/supplierProfilePage.js').then((m) => m.renderSupplierProfilePage),
  verify: () => import('./js/pages/verificationPage.js').then((m) => m.renderVerificationPage),
  methodology: () => import('./js/pages/methodologyPage.js').then((m) => m.renderMethodologyPage),
  settings: () => import('./js/pages/settingsPage.js').then((m) => m.renderSettingsPage),
};

const rootEl = document.getElementById('app') || document.getElementById('root');

const PROTECTED_ROUTES = new Set([
  'dashboard',
  'add-shipment',
  'shipments',
  'simulator',
  'reports',
  'settings',
]);

let activeRenderToken = 0;

async function renderCurrentRoute(state) {
  if (!rootEl) return;
  const renderToken = ++activeRenderToken;
  cleanupWorkspaceShell();
  let route = state.route in ROUTE_LOADERS ? state.route : 'landing';
  if (PROTECTED_ROUTES.has(route) && !state.isAuthenticated) {
    if (!state.authResolved) {
      rootEl.innerHTML = '';
      return;
    }
    route = 'landing';
  }
  document.title = PAGE_TITLES[route] || PAGE_TITLES.landing;

  if (route === 'landing') {
    renderLandingPage(rootEl);
    return;
  }

  try {
    const renderer = await ROUTE_LOADERS[route]();
    if (renderToken !== activeRenderToken || !rootEl) return;
    renderer(rootEl);
  } catch (err) {
    if (renderToken !== activeRenderToken) return;
    console.error('Failed to load route module:', route, err);
    renderLandingPage(rootEl);
  }
}

subscribeRoute(renderCurrentRoute);
renderCurrentRoute(getState());

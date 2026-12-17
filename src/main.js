import { renderAddShipmentPage } from './js/pages/addShipmentPage.js';
import { renderDashboardPage } from './js/pages/dashboardPage.js';
import { renderDirectoryPage } from './js/pages/directoryPage.js';
import { renderLandingPage } from './js/pages/landingPage.js';
import { renderMethodologyPage } from './js/pages/methodologyPage.js';
import { renderOnboardingPage } from './js/pages/onboardingPage.js';
import { renderRegisterPage } from './js/pages/registerPage.js';
import { renderReportsPage } from './js/pages/reportsPage.js';
import { renderSettingsPage } from './js/pages/settingsPage.js';
import { renderShipmentsListPage } from './js/pages/shipmentsListPage.js';
import { renderSimulatorPage } from './js/pages/simulatorPage.js';
import { renderSupplierProfilePage } from './js/pages/supplierProfilePage.js';
import { renderVerificationPage } from './js/pages/verificationPage.js';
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

const ROUTE_RENDERERS = {
  landing: renderLandingPage,
  register: renderRegisterPage,
  onboarding: renderOnboardingPage,
  dashboard: renderDashboardPage,
  'add-shipment': renderAddShipmentPage,
  shipments: renderShipmentsListPage,
  simulator: renderSimulatorPage,
  reports: renderReportsPage,
  directory: renderDirectoryPage,
  'supplier-profile': renderSupplierProfilePage,
  verify: renderVerificationPage,
  methodology: renderMethodologyPage,
  settings: renderSettingsPage,
};

const rootEl = document.getElementById('app') || document.getElementById('root');

function renderCurrentRoute(state) {
  if (!rootEl) return;
  cleanupWorkspaceShell();
  const route = state.route in ROUTE_RENDERERS ? state.route : 'landing';
  document.title = PAGE_TITLES[route] || PAGE_TITLES.landing;
  const renderer = ROUTE_RENDERERS[route];
  renderer(rootEl);
}

subscribeRoute(renderCurrentRoute);
renderCurrentRoute(getState());

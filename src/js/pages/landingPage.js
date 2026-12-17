import {
  calculateCo2eKg,
  calculateUncertaintyRange,
  GLEC_FACTORS,
} from '../emissions.js';
import { apiVerifyHash } from '../api.js';
import { getState, login, navigate, startRegister } from '../store.js';

const ROCKY_LANDSCAPE_URL =
  'https://res.cloudinary.com/dgqd54pbl/image/upload/v1795585901/be227430-cfc2-44eb-89c5-dc2ffaf0a1ae_hbgoyn.jpg';

const IMG_TRUCK_HIGHWAY = '/src/assets/images/freight_truck_highway_1797518459008.jpg';
const IMG_RAIL_CORRIDOR = '/src/assets/images/hero_logistics_corridor_1797518461324.jpg';
const IMG_MARITIME_PORT = '/src/assets/images/maritime_port_containers_1797518461562.jpg';

const ROTATING_WORDS = ['receipt-verified.', 'GLEC-aligned.', 'hash-sealed.', 'tender-ready.'];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Dual-Entry Data',
    detail: 'Upload a freight bill for structured extraction, or enter lane details manually.',
    badge: 'AI + Manual Provenance',
    previewTitle: 'Shipment Ingestion Draft',
    rows: [
      { k: 'Entry Mode', v: 'Receipt Upload / Manual' },
      { k: 'Supplier', v: 'Pending operator sign-off' },
      { k: 'Validation', v: 'Schema & unit checked' },
      { k: 'Provenance Tag', v: 'Preserved on record' },
    ],
    ctaLabel: 'Create Organization →',
    action: 'register',
  },
  {
    step: '02',
    title: 'GLEC v3 Calculation',
    detail: 'Well-to-wheel factors under ISO 14083 with ±12% reporting intervals.',
    badge: 'GLEC_v3 · ISO 14083',
    previewTitle: 'Deterministic Emissions Statement',
    rows: [
      { k: 'Scope Coverage', v: 'Category 4 & Category 9' },
      { k: 'Formula', v: 'Mass (t) × Distance (km) × Factor' },
      { k: 'Point Footprint', v: '— kg CO₂e' },
      { k: 'Reporting Band', v: '±12% uncertainty interval' },
    ],
    ctaLabel: 'Read Methodology →',
    action: 'methodology',
  },
  {
    step: '03',
    title: 'Mode-Switch Simulator',
    detail: 'Compare Truck, Rail, Sea, and Air lanes by cost and ₹ per kg CO₂e avoided.',
    badge: 'Mode-Switch Modeling',
    previewTitle: 'Lane Reduction Comparison',
    rows: [
      { k: 'Baseline Mode', v: 'Heavy Truck (Road)' },
      { k: 'Alternative Modes', v: 'Rail · Sea · Air' },
      { k: 'Abatement Metric', v: '₹ per kg CO₂e avoided' },
      { k: 'Output', v: 'Deterministic lane delta' },
    ],
    ctaLabel: 'Try Estimator Below ↓',
    action: 'estimator',
  },
  {
    step: '04',
    title: 'SHA-256 Receipt Proof',
    detail: 'Seal reporting periods into PDFs that enterprise buyers verify in seconds.',
    badge: 'SHA-256 Verified',
    previewTitle: 'Buyer Disclosure Certificate',
    rows: [
      { k: 'Report Format', v: 'Procurement-ready PDF' },
      { k: 'Integrity Seal', v: 'SHA-256 cryptographic hash' },
      { k: 'Provenance Mix', v: 'AI-Extracted vs Manual share' },
      { k: 'Buyer Access', v: 'One-click public verify' },
    ],
    ctaLabel: 'Verify a Document →',
    action: 'verify',
  },
];

const ABOUT_FREIGHT_CARDS = [
  {
    img: IMG_TRUCK_HIGHWAY,
    alt: 'Commercial freight truck transporting industrial cargo on a regional highway',
    tag: 'Road Freight · Scope 3 Cat 4 & 9',
    title: 'Primary Highway Dispatch',
    detail: 'Capture weight, corridor distance, and vehicle class from everyday carrier bills.',
  },
  {
    img: IMG_RAIL_CORRIDOR,
    alt: 'Intermodal freight rail and logistics corridor',
    tag: 'Intermodal Rail · Mode Shift',
    title: 'Lower-Carbon Rail Corridors',
    detail: 'Model road-to-rail lane transitions with cost-per-kg CO₂e avoided before tender renewals.',
  },
  {
    img: IMG_MARITIME_PORT,
    alt: 'Maritime container port terminal for export shipments',
    tag: 'Maritime Ports · Export Lanes',
    title: 'Cross-Border Supply Chains',
    detail: 'Equip SME exporters with verifiable PDF disclosures that meet global buyer mandates.',
  },
];

const SOCIAL_STATS = [
  { value: '23.47%', label: 'SME carbon software CAGR through 2031' },
  { value: '36', label: 'Jurisdictions adopting sustainability standards in 2025' },
  { value: '70–90%', label: 'Scope 3 share of corporate carbon footprint' },
  { value: '4%', label: 'Indian MSMEs currently tracking emissions' },
];

const METHODOLOGY_TABS = [
  {
    id: 'scope',
    label: '01 Scope & Formula',
    blocks: [
      {
        title: 'Scope 3 Categories Covered',
        body: 'CarbonTrack covers Scope 3 Category 4 (Upstream Transportation & Distribution) and Category 9 (Downstream Transportation & Distribution) across road, rail, sea, and air freight.',
      },
      {
        title: 'Deterministic Calculation Formula',
        body: 'Weight is measured in metric tons, distance in kilometers (via OSRM road routing or port/rail corridors), and factors in kg CO₂e per ton-km.',
        formula: 'CO₂e = Weight (t) × Distance (km) × Emission Factor',
      },
    ],
  },
  {
    id: 'factors',
    label: '02 GLEC v3 & ±12%',
    blocks: [
      {
        title: 'GLEC Framework v3 & ISO 14083',
        body: 'All default well-to-wheel (WTW) emission factors are sourced from GLEC Framework v3 and ISO 14083. Every generated report records the exact factor version used.',
      },
      {
        title: 'Explicit ±12% Uncertainty Band',
        body: 'Activity-based freight calculations carry a ±12% uncertainty band to account for vehicle load factors, empty backhauls, and regional fuel mix variations—giving buyers honest bounds.',
      },
    ],
  },
  {
    id: 'provenance',
    label: '03 Provenance & Limits',
    blocks: [
      {
        title: 'AI vs. Manual Data Provenance',
        body: 'Every shipment preserves whether it was AI-extracted (from an uploaded freight receipt with mandatory operator sign-off) or entered manually. Exported PDFs are sealed with SHA-256 hashing.',
      },
      {
        title: 'Scope Limitations',
        body: 'CarbonTrack produces traceable emissions disclosures for buyer procurement and reduction planning. Reports are traceable disclosures—not third-party certified ISO audits.',
      },
    ],
  },
];

export function renderLandingPage(container) {
  const { isAuthenticated, verifiedReports } = getState();
  let activeStepIdx = 0;
  let activeMethTab = 'scope';
  let activeAboutTab = 'corridors';
  let simWeight = 12.0;
  let simDistance = 480;
  let simVehicle = 'Heavy Truck';

  container.innerHTML = `
    <div id="top" class="ct-landing">
      <!-- Focused Navbar (Workflow, Methodology, Verification, About Us + Supplier Portal) -->
      <header class="ct-nav-header">
        <div class="ct-container ct-nav-inner">
          <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
            <span class="ct-brand-mark" aria-hidden="true">
              <span class="material-symbols-outlined" style="font-size: 16px;">eco</span>
            </span>
            <span>CarbonTrack</span>
          </button>

          <nav class="ct-nav-links" aria-label="Primary">
            <a href="#workflow" class="ct-nav-link">How It Works</a>
            <button type="button" id="ct-open-meth" class="ct-nav-link">Methodology</button>
            <button type="button" id="ct-open-verify" class="ct-nav-link">Verification</button>
            <button type="button" id="ct-open-about" class="ct-nav-link">About Us</button>
          </nav>

          <div class="ct-nav-actions">
            <span class="ct-status-pill" style="background: rgba(20, 83, 45, 0.08); border-color: rgba(20, 83, 45, 0.16); color: #14532D;">
              <span class="ct-status-dot" aria-hidden="true"></span>
              GLEC v3
            </span>
            <button type="button" id="ct-portal-btn" class="ct-btn ct-btn-primary">
              ${isAuthenticated ? 'Open Dashboard →' : 'Supplier Portal →'}
            </button>
          </div>

          <button type="button" id="ct-mobile-menu-btn" class="ct-mobile-toggle" aria-expanded="false" aria-controls="ct-mobile-drawer" aria-label="Toggle navigation menu">
            <span class="material-symbols-outlined" style="font-size: 20px;">menu</span>
          </button>
        </div>

        <div id="ct-mobile-drawer" class="ct-mobile-drawer">
          <a href="#workflow" class="ct-nav-link">How It Works</a>
          <button type="button" id="ct-mobile-meth" class="ct-nav-link" style="text-align: left;">Methodology</button>
          <button type="button" id="ct-mobile-verify" class="ct-nav-link" style="text-align: left;">Verification</button>
          <button type="button" id="ct-mobile-about" class="ct-nav-link" style="text-align: left;">About Us</button>
          <button type="button" id="ct-mobile-portal" class="ct-btn ct-btn-primary" style="width: 100%; margin-top: 6px;">
            ${isAuthenticated ? 'Open Dashboard →' : 'Supplier Portal →'}
          </button>
        </div>
      </header>

      <main>
        <!-- Centered Hero Section with Rotating Word Animation + Panoramic Backdrop -->
        <section class="ct-hero" aria-labelledby="ct-hero-heading">
          <div class="ct-hero-landscape" aria-hidden="true">
            <div id="ct-landscape-parallax" class="ct-hero-landscape-inner">
              <img
                id="ct-landscape-img"
                src="${ROCKY_LANDSCAPE_URL}"
                alt=""
                referrerpolicy="no-referrer"
                class="ct-hero-landscape-img"
              />
              <div id="ct-landscape-fallback" class="ct-hero-landscape-fallback" style="display: none;"></div>
            </div>
          </div>

          <div class="ct-container ct-hero-grid ct-hero-content">
            <div class="ct-eyebrow">
              <span class="ct-eyebrow-dot" aria-hidden="true"></span>
              <span>Scope 3 Category 4 &amp; 9 · ISO 14083</span>
            </div>

            <h1 id="ct-hero-heading" class="ct-hero-title">
              Every shipment,<br />
              <span class="ct-rotating-wrap">
                <span id="ct-rotating-word" class="ct-rotating-word">receipt-verified.</span>
              </span>
            </h1>

            <p class="ct-hero-sub">
              Turn carrier bills and route kilometers into GLEC v3 Scope 3 disclosures. Built for freight suppliers answering buyer tenders—without $50k enterprise software.
            </p>

            <form id="ct-hero-form" class="ct-hero-form" novalidate>
              <label for="ct-hero-email" class="sr-only">Work email address</label>
              <input
                id="ct-hero-email"
                name="email"
                type="email"
                autocomplete="email"
                placeholder="Enter your work email"
                class="ct-hero-input"
                aria-invalid="false"
              />
              <button type="submit" class="ct-btn ct-btn-primary">Create Account</button>
            </form>
            <p id="ct-hero-err" class="ct-form-error" role="status" aria-live="polite"></p>

            <div class="ct-trust-strip" aria-label="Compliance highlights">
              <span>75%+ Scope 3 supply chain</span>
              <span class="ct-trust-sep" aria-hidden="true">|</span>
              <span>GLEC v3 ISO 14083</span>
              <span class="ct-trust-sep" aria-hidden="true">|</span>
              <span>SHA-256 Receipt Proof</span>
            </div>
          </div>
        </section>

        <!-- Section 1: Interactive 4-Step Workflow ("How It Works") -->
        <section id="workflow" class="ct-section ct-section-white" aria-labelledby="ct-workflow-heading">
          <div class="ct-container">
            <p class="ct-section-kicker">How It Works</p>
            <h2 id="ct-workflow-heading" class="ct-section-heading">
              From freight bill to buyer-verified PDF.
            </h2>
            <p class="ct-section-lead">
              Select a step to inspect how raw dispatch records become traceable Scope 3 disclosures.
            </p>

            <div class="ct-workflow-grid">
              <div id="ct-step-tabs" class="ct-step-tabs" role="tablist" aria-label="CarbonTrack workflow steps"></div>
              <div id="ct-step-preview" class="ct-step-preview" role="tabpanel"></div>
            </div>
          </div>
        </section>

        <!-- Section 2: Helpful Live Scope 3 Freight Estimator -->
        <section id="estimator" class="ct-section" aria-labelledby="ct-estimator-heading">
          <div class="ct-container">
            <p class="ct-section-kicker">Interactive Lane Tool</p>
            <h2 id="ct-estimator-heading" class="ct-section-heading">
              Estimate a shipment's footprint right now.
            </h2>
            <p class="ct-section-lead">
              Adjust cargo mass, lane distance, and vehicle mode to compare deterministic GLEC v3 emissions and rail reduction potential.
            </p>

            <div class="ct-estimator-grid">
              <div class="ct-estimator-controls">
                <div class="ct-range-row">
                  <label class="ct-range-label">
                    <div class="ct-range-head">
                      <span>Cargo Mass</span>
                      <span id="ct-sim-weight-val" class="ct-range-val">12.0 tons</span>
                    </div>
                    <input id="ct-sim-weight" type="range" min="0.5" max="25" step="0.5" value="12.0" class="ct-range-input" />
                  </label>

                  <label class="ct-range-label">
                    <div class="ct-range-head">
                      <span>Route Distance</span>
                      <span id="ct-sim-dist-val" class="ct-range-val">480 km</span>
                    </div>
                    <input id="ct-sim-dist" type="range" min="10" max="1500" step="10" value="480" class="ct-range-input" />
                  </label>
                </div>

                <div>
                  <div style="font-size: 13px; font-weight: 500; margin-bottom: 8px;">Transport Mode (kg CO₂e / t·km)</div>
                  <div id="ct-sim-modes" class="ct-mode-grid"></div>
                </div>
              </div>

              <div id="ct-sim-output" class="ct-estimator-output"></div>
            </div>
          </div>
        </section>

        <!-- Section 3: Compact Market Proof & Clear Next Steps -->
        <section class="ct-section ct-section-white" aria-labelledby="ct-next-heading">
          <div class="ct-container ct-next-band">
            <div class="ct-proof-panel">
              <div>
                <p class="ct-section-kicker" style="color: #10B981;">Procurement Reality</p>
                <h2 style="font-size: 22px; font-weight: 600; margin: 0 0 6px; letter-spacing: -0.02em;">
                  Why primary transport data wins tenders.
                </h2>
              </div>
              <div class="ct-proof-grid">
                ${SOCIAL_STATS.map(
                  (stat) => `
                  <div>
                    <div class="ct-proof-num">${stat.value}</div>
                    <div class="ct-proof-desc">${stat.label}</div>
                  </div>
                `
                ).join('')}
              </div>
            </div>

            <div class="ct-actions-panel">
              <div>
                <p class="ct-section-kicker">Next Steps</p>
                <h2 id="ct-next-heading" style="font-size: 22px; font-weight: 600; margin: 0 0 8px; letter-spacing: -0.02em;">
                  Choose where to begin.
                </h2>
                <p style="font-size: 14px; color: #4B5563; margin: 0; line-height: 1.55;">
                  Register your supplier workspace, verify a SHA-256 report hash, or browse the peer supplier directory.
                </p>
              </div>

              <div class="ct-action-list">
                <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'register'}" class="ct-btn ct-btn-primary" style="width: 100%; justify-content: space-between;">
                  <span>${isAuthenticated ? 'Open Workspace' : 'Create Supplier Workspace'}</span>
                  <span>→</span>
                </button>
                <button type="button" id="ct-next-verify" class="ct-btn ct-btn-secondary" style="width: 100%; justify-content: space-between;">
                  <span>Verify a Report Hash (SHA-256)</span>
                  <span>→</span>
                </button>
                <button type="button" data-nav="directory" class="ct-btn ct-btn-secondary" style="width: 100%; justify-content: space-between;">
                  <span>Browse Supplier Directory</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <!-- Advanced Dark Obsidian Footer -->
      <footer class="ct-footer-advanced">
        <div class="ct-container">
          <div class="ct-footer-grid">
            <div>
              <button type="button" data-nav="landing" class="ct-brand">
                <span class="ct-brand-mark" aria-hidden="true">
                  <span class="material-symbols-outlined" style="font-size: 15px;">eco</span>
                </span>
                <span>CarbonTrack</span>
              </button>
              <p class="ct-footer-desc">
                Deterministic Scope 3 Category 4 &amp; 9 transport emissions reporting for SME suppliers and procurement teams.
              </p>
              <div class="ct-status-pill">
                <span class="ct-status-dot" aria-hidden="true"></span>
                <span>All GLEC v3 Factors Active</span>
              </div>
            </div>

            <div class="ct-footer-col">
              <h4>Platform</h4>
              <ul class="ct-footer-col-list">
                <li><a href="#workflow" class="ct-footer-link">How It Works</a></li>
                <li><a href="#estimator" class="ct-footer-link">Lane Estimator</a></li>
                <li><button type="button" data-nav="directory" class="ct-footer-link">Supplier Directory</button></li>
              </ul>
            </div>

            <div class="ct-footer-col">
              <h4>Standards</h4>
              <ul class="ct-footer-col-list">
                <li><button type="button" id="ct-footer-meth" class="ct-footer-link">GLEC v3 Methodology</button></li>
                <li><button type="button" id="ct-footer-verify" class="ct-footer-link">Hash Verification</button></li>
                <li><button type="button" id="ct-footer-about" class="ct-footer-link">About CarbonTrack</button></li>
              </ul>
            </div>

            <div class="ct-footer-col">
              <h4>Workspace</h4>
              <ul class="ct-footer-col-list">
                <li><button type="button" data-nav="register" class="ct-footer-link">Create Organization</button></li>
                <li><button type="button" id="ct-footer-portal" class="ct-footer-link">Supplier Portal</button></li>
                <li><button type="button" id="ct-footer-contact" class="ct-footer-link">Contact</button></li>
              </ul>
            </div>
          </div>

          <!-- Quick Hash Verification Bar in Footer -->
          <div class="ct-footer-verify-bar">
            <div>
              <strong style="font-size: 13.5px; font-weight: 600;">Received a CarbonTrack PDF?</strong>
              <span style="display: block; font-size: 12.5px; color: rgba(255,255,255,0.62);">Confirm its SHA-256 fingerprint without creating an account.</span>
            </div>
            <button type="button" id="ct-footer-verify-btn" class="ct-btn" style="background: #10B981; color: #042419; border: none; font-weight: 600;">
              Open Hash Verifier →
            </button>
          </div>

          <div class="ct-footer-bottom">
            <span>© 2026 CarbonTrack. Measure. Improve. Prove.</span>
            <span>Traceable emissions disclosures — not a certified ISO audit.</span>
          </div>
        </div>
      </footer>

      <!-- 1. Redesigned Verification Slide-Over Drawer (Self-Contained, No 2-Option Jump) -->
      <div id="ct-verify-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="ct-verify-title">
        <div class="ct-drawer-panel">
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">SHA-256 INTEGRITY CHECK</span>
              <h2 id="ct-verify-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">Verify Report Authenticity</h2>
            </div>
            <button type="button" id="ct-close-verify" aria-label="Close verification drawer" style="background: transparent; border: none; font-size: 22px; cursor: pointer; color: #6B7280;">×</button>
          </div>
          <div class="ct-drawer-body">
            <div class="ct-meth-block">
              <h4>Enter SHA-256 Document Fingerprint</h4>
              <p style="margin-bottom: 12px;">Paste the 64-character SHA-256 hash printed on any CarbonTrack supplier PDF to inspect its seal status.</p>
              <form id="ct-verify-form" style="display: flex; flex-direction: column; gap: 10px;">
                <input id="ct-verify-hash-input" type="text" placeholder="e.g. 64-character hex SHA-256 hash" class="ct-verify-input" />
                <button type="submit" class="ct-btn ct-btn-primary" style="width: 100%;">Verify Fingerprint</button>
              </form>
              <div id="ct-verify-result" style="margin-top: 12px;"></div>
            </div>

            <div class="ct-meth-block">
              <h4>What Verification Confirms</h4>
              <p>Every CarbonTrack PDF embeds a cryptographic SHA-256 digest of its shipment ledger, GLEC v3 factor revision, AI-vs-Manual provenance mix, and ±12% reporting interval.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. Methodology Slide-Over Drawer -->
      <div id="ct-meth-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="ct-meth-title">
        <div class="ct-drawer-panel">
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">GLEC v3 · ISO 14083</span>
              <h2 id="ct-meth-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">How We Calculate Emissions</h2>
            </div>
            <button type="button" id="ct-close-meth" aria-label="Close methodology drawer" style="background: transparent; border: none; font-size: 22px; cursor: pointer; color: #6B7280;">×</button>
          </div>
          <div id="ct-meth-tabs" class="ct-drawer-tabs" role="tablist" aria-label="Methodology sections"></div>
          <div id="ct-meth-body" class="ct-drawer-body"></div>
        </div>
      </div>

      <!-- 3. Advanced About Us Slide-Over Drawer -->
      <div id="ct-about-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="ct-about-title">
        <div class="ct-drawer-panel">
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">ABOUT CARBONTRACK</span>
              <h2 id="ct-about-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">Built for Supply Chain Reality</h2>
            </div>
            <button type="button" id="ct-close-about" aria-label="Close about drawer" style="background: transparent; border: none; font-size: 22px; cursor: pointer; color: #6B7280;">×</button>
          </div>
          <div id="ct-about-tabs" class="ct-drawer-tabs" role="tablist" aria-label="About sections"></div>
          <div id="ct-about-body" class="ct-drawer-body"></div>
        </div>
      </div>

      <!-- Supplier Portal (Sign-In) Modal -->
      <div id="ct-signin-modal" class="ct-modal-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="ct-signin-title">
        <div class="ct-modal">
          <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: 1px solid rgba(0,0,0,0.08);">
            <h2 id="ct-signin-title" style="margin: 0; font-size: 17px; font-weight: 600;">Supplier Portal</h2>
            <button type="button" id="ct-close-signin" aria-label="Close portal dialog" style="background: transparent; border: none; font-size: 20px; cursor: pointer; color: #6B7280;">×</button>
          </div>
          <form id="ct-login-form" style="margin-top: 16px; display: flex; flex-direction: column; gap: 14px;">
            <label style="display: flex; flex-direction: column; gap: 6px;">
              <span style="font-size: 13px; font-weight: 500;">Work Email</span>
              <input type="email" name="email" placeholder="name@company.com" required class="ct-hero-input" style="height: 40px;" />
            </label>
            <label style="display: flex; flex-direction: column; gap: 6px;">
              <span style="font-size: 13px; font-weight: 500;">Password</span>
              <input type="password" name="password" placeholder="Enter your password" required class="ct-hero-input" style="height: 40px;" />
            </label>
            <p id="ct-login-err" role="alert" style="display: none; margin: 0; font-size: 12.5px; color: #B91C1C;"></p>
            <button type="submit" class="ct-btn ct-btn-primary" style="width: 100%; margin-top: 4px;">
              Enter Workspace →
            </button>
          </form>
          <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(0,0,0,0.08); display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: #6B7280;">
            <span>New supplier organization?</span>
            <button type="button" data-nav="register" style="background: transparent; border: none; font-weight: 600; color: #0A0A0A; cursor: pointer;">Create account →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Navigation wiring
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.nav);
    });
  });

  // Mobile menu toggle
  const mobileMenuBtn = container.querySelector('#ct-mobile-menu-btn');
  const mobileDrawer = container.querySelector('#ct-mobile-drawer');
  mobileMenuBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer.classList.toggle('is-open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });

  // Rotating Hero Word Animation
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rotatingWordEl = container.querySelector('#ct-rotating-word');
  if (!reducedMotion && rotatingWordEl) {
    let wordIdx = 0;
    const intervalId = window.setInterval(() => {
      if (!document.body.contains(rotatingWordEl)) {
        window.clearInterval(intervalId);
        return;
      }
      rotatingWordEl.classList.add('is-exiting');
      window.setTimeout(() => {
        wordIdx = (wordIdx + 1) % ROTATING_WORDS.length;
        rotatingWordEl.textContent = ROTATING_WORDS[wordIdx];
        rotatingWordEl.classList.remove('is-exiting');
        rotatingWordEl.classList.add('is-entering');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            rotatingWordEl.classList.remove('is-entering');
          });
        });
      }, 380);
    }, 2800);
  }

  // Landscape fallback & mouse parallax
  const landscapeImg = container.querySelector('#ct-landscape-img');
  const landscapeFallback = container.querySelector('#ct-landscape-fallback');
  const landscapeParallax = container.querySelector('#ct-landscape-parallax');
  landscapeImg?.addEventListener('error', () => {
    landscapeImg.style.display = 'none';
    if (landscapeFallback) landscapeFallback.style.display = 'block';
  });

  if (!reducedMotion && landscapeParallax) {
    const onMouseMove = (e) => {
      if (!document.body.contains(landscapeParallax)) {
        window.removeEventListener('mousemove', onMouseMove);
        return;
      }
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      landscapeParallax.style.transform = `translate3d(${(-nx * 3).toFixed(2)}px, ${(-ny * 1.5).toFixed(2)}px, 0)`;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });
  }

  // Hero Email Form -> startRegister(email)
  const heroEmailInput = container.querySelector('#ct-hero-email');
  const heroForm = container.querySelector('#ct-hero-form');
  const heroErr = container.querySelector('#ct-hero-err');
  heroEmailInput?.addEventListener('input', () => {
    heroEmailInput.classList.remove('is-error');
    heroEmailInput.setAttribute('aria-invalid', 'false');
    heroErr.textContent = '';
  });
  heroForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const trimmed = heroEmailInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailPattern.test(trimmed)) {
      heroEmailInput.classList.add('is-error');
      heroEmailInput.setAttribute('aria-invalid', 'true');
      heroErr.textContent = 'Please enter a valid work email address.';
      heroEmailInput.focus();
      return;
    }
    startRegister(trimmed);
  });

  container.querySelector('#ct-footer-contact')?.addEventListener('click', () => {
    heroEmailInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    heroEmailInput?.focus({ preventScroll: true });
  });

  // 1. Verification Drawer (Redesigned, Self-Contained)
  const verifyDrawer = container.querySelector('#ct-verify-drawer');
  const verifyForm = container.querySelector('#ct-verify-form');
  const verifyInput = container.querySelector('#ct-verify-hash-input');
  const verifyResult = container.querySelector('#ct-verify-result');

  function openVerifyDrawer() {
    mobileDrawer?.classList.remove('is-open');
    verifyDrawer?.classList.remove('is-hidden');
    verifyInput?.focus();
  }

  container.querySelector('#ct-open-verify')?.addEventListener('click', openVerifyDrawer);
  container.querySelector('#ct-mobile-verify')?.addEventListener('click', openVerifyDrawer);
  container.querySelector('#ct-next-verify')?.addEventListener('click', openVerifyDrawer);
  container.querySelector('#ct-footer-verify')?.addEventListener('click', openVerifyDrawer);
  container.querySelector('#ct-footer-verify-btn')?.addEventListener('click', openVerifyDrawer);
  container.querySelector('#ct-close-verify')?.addEventListener('click', () => verifyDrawer?.classList.add('is-hidden'));
  verifyDrawer?.addEventListener('click', (e) => {
    if (e.target === verifyDrawer) verifyDrawer.classList.add('is-hidden');
  });

  verifyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = verifyInput.value.trim().toLowerCase();
    const isHex64 = /^[a-f0-9]{64}$/.test(raw);
    if (!isHex64) {
      verifyResult.innerHTML = `
        <div style="padding: 10px 12px; border-radius: 6px; background: #FEE2E2; color: #991B1B; font-size: 12.5px; font-weight: 500;">
          Enter a valid 64-character hexadecimal SHA-256 fingerprint.
        </div>
      `;
      return;
    }
    try {
      const res = await apiVerifyHash(raw);
      verifyResult.innerHTML = `
        <div style="padding: 12px; border-radius: 6px; background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); color: #14532D; font-size: 12.5px;">
          <strong>Verified Record Found</strong><br />
          Organization: ${res.organization?.name || 'Verified'} · Status: Integrity Confirmed
        </div>
      `;
    } catch {
      const match = (verifiedReports || []).find((r) => (r.hash || '').toLowerCase() === raw);
      if (match) {
        verifyResult.innerHTML = `
          <div style="padding: 12px; border-radius: 6px; background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); color: #14532D; font-size: 12.5px;">
            <strong>Verified Record Found</strong><br />
            Factor: ${match.factorVersion || 'GLEC_v3'} · Status: Integrity Confirmed
          </div>
        `;
      } else {
        verifyResult.innerHTML = `
          <div style="padding: 12px; border-radius: 6px; background: #FAFAF9; border: 1px solid rgba(0,0,0,0.1); color: #4B5563; font-size: 12.5px;">
            Valid SHA-256 format, but no matching report was found.
          </div>
        `;
      }
    }
  });

  // 2. Methodology Drawer
  const methDrawer = container.querySelector('#ct-meth-drawer');
  const methTabsEl = container.querySelector('#ct-meth-tabs');
  const methBodyEl = container.querySelector('#ct-meth-body');

  function renderMethodologyDrawer() {
    const current = METHODOLOGY_TABS.find((t) => t.id === activeMethTab) || METHODOLOGY_TABS[0];
    methTabsEl.innerHTML = METHODOLOGY_TABS.map(
      (tab) => `
      <button type="button" role="tab" aria-selected="${tab.id === current.id}" data-meth-tab="${tab.id}" class="ct-drawer-tab ${tab.id === current.id ? 'is-active' : ''}">
        ${tab.label}
      </button>
    `
    ).join('');

    methBodyEl.innerHTML = current.blocks
      .map(
        (b) => `
      <div class="ct-meth-block">
        <h4>${b.title}</h4>
        <p>${b.body}</p>
        ${b.formula ? `<div class="ct-formula-box">${b.formula}</div>` : ''}
      </div>
    `
      )
      .join('');
  }

  function openMethDrawer(tabId = 'scope') {
    activeMethTab = tabId;
    mobileDrawer?.classList.remove('is-open');
    renderMethodologyDrawer();
    methDrawer?.classList.remove('is-hidden');
  }

  container.querySelector('#ct-open-meth')?.addEventListener('click', () => openMethDrawer('scope'));
  container.querySelector('#ct-mobile-meth')?.addEventListener('click', () => openMethDrawer('scope'));
  container.querySelector('#ct-footer-meth')?.addEventListener('click', () => openMethDrawer('scope'));
  container.querySelector('#ct-close-meth')?.addEventListener('click', () => methDrawer?.classList.add('is-hidden'));
  methDrawer?.addEventListener('click', (e) => {
    if (e.target === methDrawer) methDrawer.classList.add('is-hidden');
  });
  methTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-meth-tab]');
    if (!btn) return;
    activeMethTab = btn.dataset.methTab;
    renderMethodologyDrawer();
  });

  // 3. Advanced About Us Drawer
  const aboutDrawer = container.querySelector('#ct-about-drawer');
  const aboutTabsEl = container.querySelector('#ct-about-tabs');
  const aboutBodyEl = container.querySelector('#ct-about-body');

  function renderAboutDrawer() {
    const tabs = [
      { id: 'corridors', label: '01 Freight Corridors' },
      { id: 'mission', label: '02 Mission & Scope' },
    ];
    aboutTabsEl.innerHTML = tabs
      .map(
        (t) => `
      <button type="button" role="tab" aria-selected="${t.id === activeAboutTab}" data-about-tab="${t.id}" class="ct-drawer-tab ${t.id === activeAboutTab ? 'is-active' : ''}">
        ${t.label}
      </button>
    `
      )
      .join('');

    if (activeAboutTab === 'corridors') {
      aboutBodyEl.innerHTML = `
        <div class="ct-about-drawer-cards">
          ${ABOUT_FREIGHT_CARDS.map(
            (card) => `
            <article class="ct-about-drawer-card">
              <img src="${card.img}" alt="${card.alt}" onerror="this.style.display='none'" class="ct-gallery-img" />
              <div class="ct-gallery-overlay" style="padding: 16px;">
                <div class="ct-gallery-tag">${card.tag}</div>
                <h3 style="font-size: 15px; margin: 0 0 3px;">${card.title}</h3>
                <p style="font-size: 12px;">${card.detail}</p>
              </div>
            </article>
          `
          ).join('')}
        </div>
      `;
    } else {
      aboutBodyEl.innerHTML = `
        <div class="ct-meth-block">
          <h4>Why CarbonTrack Exists</h4>
          <p>Enterprise buyers face legal mandates to report Scope 3 emissions and increasingly require primary data from SME suppliers. CarbonTrack replaces error-prone spreadsheets and $50k+ enterprise suites with practical freight accounting.</p>
        </div>
        <div class="ct-meth-block">
          <h4>Modes &amp; Standards Supported</h4>
          <p>Covers Heavy Truck, Rail Freight, Sea Freight, and Air Freight under GLEC Framework v3 and ISO 14083, preserving AI-vs-Manual provenance and ±12% reporting intervals on every PDF.</p>
        </div>
      `;
    }
  }

  function openAboutDrawer() {
    mobileDrawer?.classList.remove('is-open');
    renderAboutDrawer();
    aboutDrawer?.classList.remove('is-hidden');
  }

  container.querySelector('#ct-open-about')?.addEventListener('click', openAboutDrawer);
  container.querySelector('#ct-mobile-about')?.addEventListener('click', openAboutDrawer);
  container.querySelector('#ct-footer-about')?.addEventListener('click', openAboutDrawer);
  container.querySelector('#ct-close-about')?.addEventListener('click', () => aboutDrawer?.classList.add('is-hidden'));
  aboutDrawer?.addEventListener('click', (e) => {
    if (e.target === aboutDrawer) aboutDrawer.classList.add('is-hidden');
  });
  aboutTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-about-tab]');
    if (!btn) return;
    activeAboutTab = btn.dataset.aboutTab;
    renderAboutDrawer();
  });

  // Interactive 4-Step Workflow
  const stepTabsEl = container.querySelector('#ct-step-tabs');
  const stepPreviewEl = container.querySelector('#ct-step-preview');

  function renderWorkflow() {
    const active = WORKFLOW_STEPS[activeStepIdx];
    stepTabsEl.innerHTML = WORKFLOW_STEPS.map((item, idx) => {
      const on = idx === activeStepIdx;
      return `
        <button type="button" role="tab" aria-selected="${on}" data-step-idx="${idx}" class="ct-step-tab ${on ? 'is-active' : ''}">
          <span class="ct-step-num">${item.step}</span>
          <div>
            <h3>${item.title}</h3>
            <p>${item.detail}</p>
          </div>
        </button>
      `;
    }).join('');

    stepPreviewEl.innerHTML = `
      <div>
        <div class="ct-step-preview-head">
          <strong style="font-size: 14.5px; font-weight: 600;">${active.previewTitle}</strong>
          <span class="ct-step-badge">${active.badge}</span>
        </div>
        <dl class="ct-step-kv" style="margin-top: 16px;">
          ${active.rows
            .map(
              (r) => `
            <div class="ct-step-kv-row">
              <dt>${r.k}</dt>
              <dd>${r.v}</dd>
            </div>
          `
            )
            .join('')}
        </dl>
      </div>
      <div>
        <button type="button" id="ct-step-action-btn" class="ct-btn ct-btn-primary" style="width: 100%;">
          ${active.ctaLabel}
        </button>
      </div>
    `;

    stepPreviewEl.querySelector('#ct-step-action-btn')?.addEventListener('click', () => {
      if (active.action === 'verify') openVerifyDrawer();
      else if (active.action === 'methodology') openMethDrawer('factors');
      else if (active.action === 'estimator') {
        container.querySelector('#estimator')?.scrollIntoView({ behavior: 'smooth' });
      } else navigate(active.action);
    });
  }

  stepTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-idx]');
    if (!btn) return;
    activeStepIdx = Number(btn.dataset.stepIdx);
    renderWorkflow();
  });
  renderWorkflow();

  // Live Scope 3 Lane Estimator
  const weightInput = container.querySelector('#ct-sim-weight');
  const distInput = container.querySelector('#ct-sim-dist');
  const weightLabel = container.querySelector('#ct-sim-weight-val');
  const distLabel = container.querySelector('#ct-sim-dist-val');
  const modeContainer = container.querySelector('#ct-sim-modes');
  const outputContainer = container.querySelector('#ct-sim-output');

  function renderEstimator() {
    weightLabel.textContent = `${simWeight.toFixed(1)} tons`;
    distLabel.textContent = `${simDistance} km`;

    const modes = ['Heavy Truck', 'Rail Freight', 'Sea Freight', 'Air Freight'];
    modeContainer.innerHTML = modes
      .map((mode) => {
        const active = simVehicle === mode;
        return `
          <button type="button" data-est-mode="${mode}" class="ct-mode-btn ${active ? 'is-active' : ''}">
            <div class="ct-mode-btn-name">${mode}</div>
            <div class="ct-mode-btn-factor">${GLEC_FACTORS[mode] ?? ''}</div>
          </button>
        `;
      })
      .join('');

    const co2 = calculateCo2eKg(simWeight, simDistance, simVehicle);
    const range = calculateUncertaintyRange(co2);
    const truckBaseline = calculateCo2eKg(simWeight, simDistance, 'Heavy Truck');
    const railCo2 = calculateCo2eKg(simWeight, simDistance, 'Rail Freight');
    const savingsVsTruck = Number((truckBaseline - co2).toFixed(1));
    const railSavingsPct = truckBaseline > 0 ? Math.round(((truckBaseline - railCo2) / truckBaseline) * 100) : 0;

    outputContainer.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 14px;">
        <span style="font-size: 12px; color: rgba(255,255,255,0.65);">Deterministic Output</span>
        <span style="font-family: var(--ct-font-mono); font-size: 11.5px; color: #10B981;">±12% Margin</span>
      </div>
      <div>
        <div style="font-size: 12.5px; color: rgba(255,255,255,0.68);">Estimated Footprint (${simVehicle})</div>
        <div style="font-size: 34px; font-weight: 600; letter-spacing: -0.025em; line-height: 1.15; margin-top: 4px;">
          ${co2.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          <span style="font-size: 15px; font-weight: 400; color: rgba(255,255,255,0.65);">kg CO₂e</span>
        </div>
        <div style="font-family: var(--ct-font-mono); font-size: 12px; color: rgba(255,255,255,0.6); margin-top: 4px;">
          Reporting range: ${range.min} – ${range.max} kg CO₂e
        </div>
      </div>
      <div style="border-top: 1px solid rgba(255,255,255,0.12); padding-top: 14px; display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
        <div style="display: flex; justify-content: space-between;">
          <span style="color: rgba(255,255,255,0.68);">Heavy Truck baseline</span>
          <span style="font-family: var(--ct-font-mono);">${truckBaseline.toFixed(1)} kg</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span style="color: rgba(255,255,255,0.68);">Rail Intermodal</span>
          <span style="font-family: var(--ct-font-mono); color: #10B981;">${railCo2.toFixed(1)} kg (−${railSavingsPct}%)</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span style="color: rgba(255,255,255,0.68);">Delta vs Road</span>
          <span style="font-family: var(--ct-font-mono); color: ${savingsVsTruck >= 0 ? '#10B981' : '#FBBF24'};">
            ${savingsVsTruck >= 0 ? `saves ${savingsVsTruck} kg` : `+${Math.abs(savingsVsTruck)} kg`}
          </span>
        </div>
      </div>
      <button type="button" id="ct-open-full-sim" class="ct-btn" style="width: 100%; background: #FFFFFF; color: #0A0A0A; border: none; font-weight: 600;">
        Save &amp; Compare in Full Simulator →
      </button>
    `;

    outputContainer.querySelector('#ct-open-full-sim')?.addEventListener('click', () => {
      navigate(isAuthenticated ? 'simulator' : 'register');
    });
  }

  weightInput?.addEventListener('input', (e) => {
    simWeight = parseFloat(e.target.value);
    renderEstimator();
  });
  distInput?.addEventListener('input', (e) => {
    simDistance = parseInt(e.target.value, 10);
    renderEstimator();
  });
  modeContainer?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-est-mode]');
    if (!btn) return;
    simVehicle = btn.dataset.estMode;
    renderEstimator();
  });
  renderEstimator();

  // Supplier Portal (Sign-In) Modal
  const signinModal = container.querySelector('#ct-signin-modal');
  const closeSigninBtn = container.querySelector('#ct-close-signin');
  const loginForm = container.querySelector('#ct-login-form');
  const loginErr = container.querySelector('#ct-login-err');

  function handlePortalClick() {
    if (isAuthenticated) {
      navigate('dashboard');
      return;
    }
    mobileDrawer?.classList.remove('is-open');
    signinModal?.classList.remove('is-hidden');
    signinModal?.querySelector('input[name="email"]')?.focus();
  }

  container.querySelector('#ct-portal-btn')?.addEventListener('click', handlePortalClick);
  container.querySelector('#ct-mobile-portal')?.addEventListener('click', handlePortalClick);
  container.querySelector('#ct-footer-portal')?.addEventListener('click', handlePortalClick);
  closeSigninBtn?.addEventListener('click', () => signinModal?.classList.add('is-hidden'));
  signinModal?.addEventListener('click', (e) => {
    if (e.target === signinModal) signinModal.classList.add('is-hidden');
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = loginForm.email.value;
    const password = loginForm.password.value;
    if (!email.trim() || !email.includes('@')) {
      loginErr.textContent = 'Enter a valid work email address.';
      loginErr.style.display = 'block';
      return;
    }
    if (!password || password.length < 4) {
      loginErr.textContent = 'Enter your workspace password.';
      loginErr.style.display = 'block';
      return;
    }
    loginErr.style.display = 'none';
    try {
      await login(email, password);
    } catch (err) {
      loginErr.textContent = err?.message || 'Invalid email or password.';
      loginErr.style.display = 'block';
    }
  });
}

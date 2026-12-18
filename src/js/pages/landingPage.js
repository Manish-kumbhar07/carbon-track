import {
  calculateCo2eKg,
  calculateUncertaintyRange,
  computeSha256Hex,
  COST_MULTIPLIER_VS_HEAVY_TRUCK,
  formatDisplayDate,
  GLEC_FACTORS,
} from '../emissions.js';
import { apiGetVerifySamples, apiVerifyHash } from '../api.js';
import { getState, login, navigate, startRegister } from '../store.js';
import { esc, icon } from '../ui.js';

const THEME_STORAGE_KEY = 'ct_landing_theme';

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
    ctaLabel: 'Create Supplier Workspace →',
    action: 'register',
  },
  {
    step: '02',
    title: 'GLEC v3 Calculation',
    detail: 'Well-to-wheel factors under ISO 14083 with the official ±12% reporting interval.',
    badge: 'GLEC v3 · ISO 14083',
    previewTitle: 'Deterministic Emissions Statement',
    rows: [
      { k: 'Scope Coverage', v: 'Category 4 & Category 9' },
      { k: 'Formula', v: 'Mass (t) × Distance (km) × Factor' },
      { k: 'Intensity Benchmark', v: '0.080 kg CO₂e/t·km (Road)' },
      { k: 'Reporting Band', v: '±12% GLEC v3 uncertainty' },
    ],
    ctaLabel: 'Read Methodology →',
    action: 'methodology',
  },
  {
    step: '03',
    title: 'Mode-Switch Simulator',
    detail: 'Compare Truck, Rail, Sea, and Air lanes by freight spend and kg CO₂e avoided.',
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
    detail: 'Seal reporting periods into buyer PDFs verified publicly in one click.',
    badge: 'SHA-256 Verified',
    previewTitle: 'Buyer Disclosure Certificate',
    rows: [
      { k: 'Report Format', v: 'Procurement-ready PDF' },
      { k: 'Integrity Seal', v: 'SHA-256 cryptographic hash' },
      { k: 'Provenance Mix', v: 'AI-Extracted vs Manual share' },
      { k: 'Buyer Access', v: 'Offline & live verification' },
    ],
    ctaLabel: 'Verify a Document →',
    action: 'verify',
  },
];

const ABOUT_FREIGHT_CARDS = [
  {
    base: '/src/assets/images/opt/freight_truck',
    alt: 'Commercial heavy freight truck hauling containerized industrial cargo along a paved national highway',
    tag: 'Road Freight · Scope 3 Cat 4 & 9',
    title: 'Primary Highway Dispatch',
    detail: 'Capture weight, corridor distance, and vehicle class from everyday carrier bills.',
  },
  {
    base: '/src/assets/images/opt/rail_corridor',
    alt: 'Dedicated freight railway corridor with intermodal container wagons crossing regional rail infrastructure',
    tag: 'Intermodal Rail · Mode Shift',
    title: 'Lower-Carbon Rail Corridors',
    detail: 'Model road-to-rail lane transitions with cost-per-kg CO₂e avoided before tender renewals.',
  },
  {
    base: '/src/assets/images/opt/maritime_port',
    alt: 'Deep-water container port cranes loading export freight vessels at a coastal maritime terminal',
    tag: 'Maritime Ports · Export Lanes',
    title: 'Cross-Border Supply Chains',
    detail: 'Equip SME exporters with verifiable PDF disclosures that meet global buyer mandates.',
  },
];

const SOCIAL_STATS = [
  { value: '40+', label: 'Freight suppliers across India reporting Scope 3 lanes' },
  { value: '75%+', label: 'Supply-chain emissions typically concentrated in Scope 3' },
  { value: 'GLEC v3', label: 'ISO 14083 compliant factors with ±12% reporting range' },
  { value: 'SHA-256', label: 'Cryptographic PDF seal verifiable offline in seconds' },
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
        body: 'Weight is measured in metric tons, distance in kilometers across road, rail, sea, and air freight corridors, and factors in kg CO₂e per ton-km.',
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
        title: 'Official ±12% Uncertainty Range',
        body: 'Activity-based freight estimates include the official ±12% uncertainty range required by GLEC v3 to account for vehicle load utilization, empty backhauls, and regional fuel blend variance.',
      },
    ],
  },
  {
    id: 'provenance',
    label: '03 Provenance & Limits',
    blocks: [
      {
        title: 'AI vs. Manual Data Provenance',
        body: 'Every shipment preserves whether it was extracted from an uploaded freight receipt with mandatory operator sign-off or entered manually. Exported PDFs are sealed with SHA-256 hashing.',
      },
      {
        title: 'Scope Limitations',
        body: 'CarbonTrack produces traceable emissions disclosures for buyer procurement and reduction planning. Reports are traceable disclosures—not third-party certified ISO audits.',
      },
    ],
  },
];

const SECTION_RAIL_ITEMS = [
  { id: 'hero-sec', label: 'Overview' },
  { id: 'proof', label: 'Reliability' },
  { id: 'workflow', label: 'Workflow' },
  { id: 'estimator', label: 'Estimator' },
  { id: 'verify-demo', label: 'Live Verify' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'corridors', label: 'Corridors' },
];

function pictureMarkup(basePath, alt, sizes, attrs = '', imgClass = 'ct-gallery-img') {
  return `
    <picture class="ct-gallery-picture">
      <source type="image/avif" srcset="${basePath}-480.avif 480w, ${basePath}-800.avif 800w" sizes="${sizes}" />
      <source type="image/webp" srcset="${basePath}-480.webp 480w, ${basePath}-800.webp 800w" sizes="${sizes}" />
      <img
        src="${basePath}-480.webp"
        alt="${esc(alt)}"
        ${attrs}
        referrerpolicy="no-referrer"
        onerror="this.closest('picture').style.display='none'"
        class="${imgClass}"
      />
    </picture>
  `;
}

function estimateFreightCostInr(weightTons, distanceKm, vehicleType) {
  const multiplier = COST_MULTIPLIER_VS_HEAVY_TRUCK[vehicleType] ?? 1.0;
  const loadScale = 0.45 + 0.55 * (weightTons / 12);
  return Math.max(450, Math.round((distanceKm * 28 * loadScale * multiplier) / 50) * 50);
}

function trapFocus(containerEl, e) {
  if (e.key !== 'Tab') return;
  const focusables = Array.from(
    containerEl.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

export function renderLandingPage(container) {
  const { isAuthenticated, verifiedReports } = getState();
  let currentTheme =
    typeof localStorage !== 'undefined' && localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
      ? 'dark'
      : 'light';

  let activeStepIdx = 0;
  let activeMethTab = 'scope';
  let activeAboutTab = 'corridors';
  let simWeight = 12.0;
  let simDistance = 480;
  let simVehicle = 'Heavy Truck';
  let estMetricMode = 'emissions'; // 'emissions' | 'cost'
  let hasEstInteracted = false;
  let isMobileEstCollapsed = typeof window !== 'undefined' ? window.innerWidth <= 768 : false;

  let displayedHeadlineVal = calculateCo2eKg(simWeight, simDistance, simVehicle) || 0;
  let tweenRafId = 0;
  let loadedSamples = [];

  container.innerHTML = `
    <div id="top" class="ct-landing ${currentTheme === 'dark' ? 'dark' : ''}">
      <a href="#ct-main-content" class="ct-skip-link">Skip to main content</a>

      <!-- Strict 3-Zone Top Bar Contract -->
      <header class="ct-nav-header">
        <div class="ct-container ct-nav-inner">
          <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
            <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
            <span>CarbonTrack</span>
          </button>

          <nav class="ct-nav-links" aria-label="Primary navigation">
            <a href="#workflow" class="ct-nav-link">How It Works</a>
            <a href="#estimator" class="ct-nav-link">Estimator</a>
            <button type="button" id="ct-open-meth" class="ct-nav-link">Methodology</button>
            <button type="button" id="ct-open-verify" class="ct-nav-link">Verification</button>
            <button type="button" id="ct-open-about" class="ct-nav-link">About Us</button>
          </nav>

          <div class="ct-nav-actions">
            <button type="button" id="ct-portal-btn" class="ct-btn ct-btn-primary">
              ${isAuthenticated ? 'Open Dashboard →' : 'Supplier Portal →'}
            </button>
          </div>

          <button type="button" id="ct-mobile-menu-btn" class="ct-mobile-toggle" aria-expanded="false" aria-controls="ct-mobile-drawer" aria-label="Toggle navigation menu">
            ${icon('menu', 19)}
          </button>
        </div>

        <div id="ct-mobile-drawer" class="ct-mobile-drawer" aria-label="Mobile navigation">
          <a href="#workflow" class="ct-nav-link">How It Works</a>
          <a href="#estimator" class="ct-nav-link">Lane Estimator</a>
          <button type="button" id="ct-mobile-meth" class="ct-nav-link" style="text-align: left;">Methodology</button>
          <button type="button" id="ct-mobile-verify" class="ct-nav-link" style="text-align: left;">Verification</button>
          <button type="button" id="ct-mobile-about" class="ct-nav-link" style="text-align: left;">About Us</button>
          <button type="button" id="ct-mobile-theme-btn" class="ct-btn ct-btn-secondary" style="width: 100%; justify-content: space-between;" aria-pressed="${currentTheme === 'dark'}">
            <span>Appearance</span>
            <span id="ct-mobile-theme-lbl">${currentTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
          <button type="button" id="ct-mobile-portal" class="ct-btn ct-btn-primary" style="width: 100%;">
            ${isAuthenticated ? 'Open Dashboard →' : 'Supplier Portal →'}
          </button>
        </div>
      </header>

      <!-- Desktop Scroll Progress Rail + Light/Dark Theme Toggle -->
      <aside id="ct-section-rail" class="ct-section-rail" aria-label="Page section progress and appearance">
        <div class="ct-rail-track">
          <div class="ct-rail-progress" aria-hidden="true">
            <div id="ct-rail-progress-fill" class="ct-rail-progress-fill"></div>
          </div>
          ${SECTION_RAIL_ITEMS.map(
            (item, idx) => `
            <button
              type="button"
              data-rail-target="${item.id}"
              aria-label="Jump to ${item.label}"
              title="${item.label}"
              class="ct-rail-dot ${idx === 0 ? 'is-active' : ''}"
            ></button>
          `
          ).join('')}
        </div>
        <button
          type="button"
          id="ct-rail-theme-btn"
          class="ct-theme-btn"
          aria-pressed="${currentTheme === 'dark'}"
          aria-label="${currentTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}"
          title="${currentTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}"
        >
          ${currentTheme === 'dark' ? icon('sun', 14) : icon('moon', 14)}
        </button>
      </aside>

      <main id="ct-main-content" tabindex="-1">
        <!-- Hero Section -->
        <section id="hero-sec" class="ct-hero" aria-labelledby="ct-hero-heading">
          <!-- Transparent-Sky Misty Mountain Cutout Backdrop -->
          <div class="ct-hero-landscape" aria-hidden="true">
            <div id="ct-landscape-parallax" class="ct-hero-landscape-inner">
              <picture>
                <source
                  type="image/webp"
                  srcset="/src/assets/images/opt/hero_mountains-480.webp 480w, /src/assets/images/opt/hero_mountains-960.webp 960w, /src/assets/images/opt/hero_mountains-1440.webp 1440w"
                  sizes="100vw"
                />
                <img
                  id="ct-landscape-img"
                  src="/src/assets/images/opt/hero_mountains-960.webp"
                  alt=""
                  decoding="async"
                  fetchpriority="high"
                  referrerpolicy="no-referrer"
                  class="ct-hero-landscape-img"
                />
              </picture>
              <div id="ct-landscape-fallback" class="ct-hero-landscape-fallback" style="display: none;"></div>
            </div>
          </div>

          <div class="ct-container ct-hero-content">
            <div class="ct-hero-grid">
              <h1 id="ct-hero-heading" class="ct-hero-title">
                Every shipment,
                <span class="ct-hero-title-accent">tender-ready.</span>
              </h1>

              <p class="ct-hero-sub">
                Turn everyday carrier bills into buyer-accepted Scope 3 reports — without expensive enterprise software.
              </p>

              <div class="ct-hero-form-wrap">
                <p class="ct-hero-form-caption">Ready to seal real monthly supplier PDFs?</p>
                <form id="ct-hero-form" novalidate>
                  <div id="ct-hero-form-box" class="ct-hero-form-box">
                    <span class="ct-hero-form-icon" aria-hidden="true">${icon('mail', 16)}</span>
                    <label for="ct-hero-email" class="sr-only">Work email address</label>
                    <input
                      id="ct-hero-email"
                      name="email"
                      type="email"
                      autocomplete="email"
                      placeholder="Enter your work email"
                      class="ct-hero-inline-input"
                      aria-invalid="false"
                      aria-describedby="ct-hero-err"
                    />
                    <button type="submit" class="ct-btn ct-btn-primary">Create Supplier Workspace</button>
                  </div>
                  <p id="ct-hero-err" class="ct-form-status" role="status" aria-live="polite"></p>
                </form>

                <div class="ct-tertiary-links">
                  <button type="button" id="ct-hero-verify-link" class="ct-text-link">Verify a Report Hash</button>
                  <button type="button" data-nav="directory" class="ct-text-link">Browse Supplier Directory</button>
                </div>
              </div>
            </div>

            <!-- Floating 3-Card Product Visualization Over Mountain Backdrop -->
            <div class="ct-hero-stage" aria-label="Carrier bill to verified Scope 3 report workflow preview">
              <!-- Curved Glowing Green Connectors (Left -> Center -> Right) -->
              <svg class="ct-hero-curves" viewBox="0 0 840 215" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <defs>
                  <filter id="ct-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <linearGradient id="ct-curve-grad-l" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#10B981" stop-opacity="0.35" />
                    <stop offset="60%" stop-color="#34D399" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="#34D399" stop-opacity="0.95" />
                  </linearGradient>
                  <linearGradient id="ct-curve-grad-r" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#34D399" stop-opacity="0.95" />
                    <stop offset="50%" stop-color="#34D399" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="#10B981" stop-opacity="0.45" />
                  </linearGradient>
                </defs>

                <!-- Left Card -> Center Card Curve -->
                <path
                  d="M 92 178 C 145 212, 200 116, 244 116"
                  fill="none"
                  stroke="url(#ct-curve-grad-l)"
                  stroke-width="1.8"
                  filter="url(#ct-glow)"
                />
                <circle cx="92" cy="178" r="3" fill="#34D399" filter="url(#ct-glow)" />
                <circle cx="171.4" cy="159.8" r="2.8" fill="#34D399" filter="url(#ct-glow)" />
                <circle cx="244" cy="116" r="3.5" fill="#34D399" filter="url(#ct-glow)" />

                <!-- Center Card -> Right Card Curve -->
                <path
                  d="M 596 116 C 648 116, 672 26, 745 50"
                  fill="none"
                  stroke="url(#ct-curve-grad-r)"
                  stroke-width="1.8"
                  filter="url(#ct-glow)"
                />
                <circle cx="596" cy="116" r="3.5" fill="#34D399" filter="url(#ct-glow)" />
                <circle cx="662.6" cy="74" r="2.8" fill="#34D399" filter="url(#ct-glow)" />
                <circle cx="745" cy="50" r="3" fill="#34D399" filter="url(#ct-glow)" />
              </svg>

              <div class="ct-hero-cards">
                <!-- Left Card: Carrier Bill Input -->
                <article class="ct-glass-card ct-glass-side ct-glass-left">
                  <div class="ct-pipe-icon-box" aria-hidden="true">${icon('fileCheck', 15)}</div>
                  <h2 class="ct-pipe-card-title">Carrier Bill Input</h2>
                  <p class="ct-pipe-card-sub">BOL #8842 · Rotterdam → Newark</p>
                  <p class="ct-pipe-card-spec ct-tabular">18.4 t · Ocean Freight</p>
                </article>

                <!-- Center Card: Verified Scope 3 Shipment Emissions -->
                <article class="ct-glass-card ct-glass-center">
                  <div class="ct-center-head">
                    <span class="ct-center-head-title">Verified Scope 3 Shipment Emissions</span>
                    <button
                      type="button"
                      id="ct-hero-card-verify-btn"
                      class="ct-verified-pill-btn"
                      aria-label="Inspect SHA-256 verification seal"
                    >
                      ${icon('shieldCheck', 12)}
                      <span>SHA-256 Verified</span>
                    </button>
                  </div>

                  <div class="ct-center-metric-row ct-tabular">
                    <span class="ct-center-metric">482.4 t CO₂e</span>
                    <span class="ct-center-delta">↓ -14.2% MoM</span>
                  </div>
                  <div class="ct-center-sub">Total Lane Emissions · Rotterdam → Newark · GLEC V3 Certified</div>

                  <div class="ct-center-chart-wrap" aria-hidden="true">
                    <svg viewBox="0 0 320 56" width="100%" height="56" style="display: block; overflow: visible;">
                      <defs>
                        <linearGradient id="ct-hero-area-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stop-color="#34D399" stop-opacity="0.32" />
                          <stop offset="100%" stop-color="#34D399" stop-opacity="0.01" />
                        </linearGradient>
                      </defs>
                      <line x1="0" y1="12" x2="320" y2="12" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
                      <line x1="0" y1="30" x2="320" y2="30" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
                      <line x1="0" y1="48" x2="320" y2="48" stroke="rgba(255,255,255,0.07)" stroke-width="1" />

                      <path
                        d="M 4 14 C 44 22, 76 24, 114 21 C 154 18, 178 36, 210 36 C 242 36, 270 38, 316 46 L 316 54 L 4 54 Z"
                        fill="url(#ct-hero-area-fill)"
                      />
                      <path
                        d="M 4 14 C 44 22, 76 24, 114 21 C 154 18, 178 36, 210 36 C 242 36, 270 38, 316 46"
                        fill="none"
                        stroke="#34D399"
                        stroke-width="1.8"
                        stroke-linecap="round"
                      />
                      <circle cx="316" cy="46" r="3" fill="#34D399" />
                    </svg>
                    <div class="ct-center-axis ct-tabular">
                      <span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span>
                    </div>
                  </div>

                  <div class="ct-center-foot ct-tabular">
                    <span>Carrier: <strong>Maersk Line</strong></span>
                    <span aria-hidden="true">|</span>
                    <span>Hash: <strong style="font-family: var(--ct-font-mono);">416bb…e2a</strong></span>
                    <span aria-hidden="true">|</span>
                    <span>Status: <strong>Tender-Ready</strong></span>
                  </div>
                </article>

                <!-- Right Card: Tender-Ready Seal -->
                <article class="ct-glass-card ct-glass-side ct-glass-right">
                  <div class="ct-pipe-icon-box" aria-hidden="true">${icon('shieldCheck', 15)}</div>
                  <h2 class="ct-pipe-card-title">Tender-Ready Seal</h2>
                  <p class="ct-pipe-card-sub">SHA-256 Sealed PDF</p>
                  <p class="ct-pipe-card-spec ct-tabular">Buyer-Accepted · ±12%</p>
                </article>
              </div>
            </div>
          </div>
        </section>

        <!-- Social Proof Bar + Testimonial + Deterministic Reliability Assurances -->
        <section id="proof" class="ct-proof-band" aria-labelledby="ct-proof-heading">
          <div class="ct-container">
            <h2 id="ct-proof-heading" class="sr-only">Adoption and verification guarantees</h2>
            <div class="ct-proof-top-row">
              <div class="ct-proof-metrics ct-tabular">
                <div>
                  <div class="ct-proof-metric-val">40+</div>
                  <div class="ct-proof-metric-lbl">Freight suppliers across India generating primary disclosures</div>
                </div>
                <div>
                  <div class="ct-proof-metric-val">Tata &amp; Mahindra</div>
                  <div class="ct-proof-metric-lbl">Aligned for automotive &amp; OEM procurement tenders</div>
                </div>
                <div>
                  <div class="ct-proof-metric-val">&lt; 3 min</div>
                  <div class="ct-proof-metric-lbl">From carrier bill upload to sealed GLEC v3 PDF report</div>
                </div>
              </div>

              <blockquote class="ct-testimonial-card">
                <p class="ct-testimonial-quote">
                  “We used to spend three weeks reconciling diesel receipts in spreadsheets before every OEM tender. CarbonTrack turned our monthly carrier bills into SHA-256 sealed GLEC v3 reports in under an hour.”
                </p>
                <footer class="ct-testimonial-author">
                  Rajesh Nair · Logistics &amp; Sustainability Lead, Kaveri Auto Components Pvt Ltd (Pune)
                </footer>
              </blockquote>
            </div>

            <div class="ct-reliability-row" aria-label="Engineering reliability guarantees">
              <div class="ct-reliability-item">
                <h3>Deterministic calculations</h3>
                <p>No black-box estimates. Every figure traces cleanly to Mass (t) × Distance (km) × published GLEC factor.</p>
              </div>
              <div class="ct-reliability-item">
                <h3>SHA-256 sealed reports</h3>
                <p>Exported PDFs embed a cryptographic fingerprint that procurement teams can verify offline or live below.</p>
              </div>
              <div class="ct-reliability-item">
                <h3>Aligned to GLEC v3 + ISO 14083</h3>
                <p>Well-to-wheel transport factors paired with the official ±12% uncertainty range mandated for honest disclosure.</p>
              </div>
            </div>
          </div>
        </section>

        <!-- Interactive 4-Step Workflow ("How It Works") -->
        <section id="workflow" class="ct-section" aria-labelledby="ct-workflow-heading">
          <div class="ct-container">
            <div class="ct-workflow-head-row">
              <div>
                <p class="ct-section-kicker">How It Works</p>
                <h2 id="ct-workflow-heading" class="ct-section-heading">
                  From freight bill to buyer-verified PDF.
                </h2>
                <p class="ct-section-lead">
                  Inspect each step in the reporting ledger, or generate a sample disclosure report in one click.
                </p>
              </div>
              <button type="button" id="ct-workflow-sample-btn" class="ct-btn ct-btn-primary">
                Generate Sample Report
              </button>
            </div>

            <div class="ct-workflow-grid">
              <div id="ct-step-tabs" class="ct-step-tabs" role="tablist" aria-label="CarbonTrack workflow steps"></div>
              <div id="ct-step-preview" class="ct-step-preview" role="tabpanel" aria-live="polite"></div>
            </div>
          </div>
        </section>

        <!-- Interactive Lane Estimator + Live Verification Demo -->
        <section id="estimator" class="ct-section ct-section-white" aria-labelledby="ct-estimator-heading">
          <div class="ct-container">
            <div class="ct-estimator-head-row">
              <div>
                <p class="ct-section-kicker">Interactive Lane Tool</p>
                <h2 id="ct-estimator-heading" class="ct-section-heading">
                  Compare emissions, cost, and uncertainty by mode.
                </h2>
                <p class="ct-section-lead">
                  Adjust cargo weight, route kilometers, and mode to inspect Truck vs Rail vs Sea intensity and GLEC v3 ±12% bounds.
                </p>
              </div>

              <div class="ct-seg-control" role="group" aria-label="Estimator comparison metric">
                <button type="button" data-metric-mode="emissions" aria-pressed="true" class="ct-seg-btn is-active">
                  Emissions (kg CO₂e)
                </button>
                <button type="button" data-metric-mode="cost" aria-pressed="false" class="ct-seg-btn">
                  Cost vs Carbon (₹)
                </button>
              </div>
            </div>

            <!-- Mobile Collapsible Quick Estimate Summary -->
            <div class="ct-mobile-est-summary">
              <div style="font-size: 13px;">
                <strong>Quick Estimate</strong>
                <div id="ct-mobile-est-caption" class="ct-tabular" style="font-family: var(--ct-font-mono); font-size: 12px; color: var(--ct-ink-muted);">
                  12.0 t · 480 km · Heavy Truck
                </div>
              </div>
              <button type="button" id="ct-mobile-est-toggle" class="ct-btn ct-btn-secondary" aria-expanded="${!isMobileEstCollapsed}" aria-controls="ct-estimator-controls">
                ${isMobileEstCollapsed ? 'Edit Inputs' : 'Hide Inputs'}
              </button>
            </div>

            <div id="ct-estimator-grid" class="ct-estimator-grid ${isMobileEstCollapsed ? 'is-mobile-collapsed' : ''}">
              <div id="ct-estimator-controls" class="ct-estimator-controls">
                <div class="ct-range-row">
                  <label class="ct-range-label">
                    <div class="ct-range-head">
                      <span>Cargo Mass</span>
                      <span id="ct-sim-weight-val" class="ct-range-val ct-tabular">12.0 tons</span>
                    </div>
                    <input id="ct-sim-weight" type="range" min="0.5" max="25" step="0.5" value="12.0" aria-label="Cargo mass in metric tons" class="ct-range-input" />
                  </label>

                  <label class="ct-range-label">
                    <div class="ct-range-head">
                      <span>Route Distance</span>
                      <span id="ct-sim-dist-val" class="ct-range-val ct-tabular">480 km</span>
                    </div>
                    <input id="ct-sim-dist" type="range" min="10" max="1500" step="10" value="480" aria-label="Route distance in kilometers" class="ct-range-input" />
                  </label>
                </div>

                <div>
                  <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">Transport Mode (kg CO₂e / t·km)</div>
                  <div id="ct-sim-modes" class="ct-mode-grid" role="group" aria-label="Select transport mode"></div>
                </div>

                <!-- Visual Mode Comparison Bar Chart (Truck vs Rail vs Sea) -->
                <div class="ct-compare-bars" aria-label="Mode comparison bars">
                  <div id="ct-compare-title" class="ct-compare-bars-title">Mode Comparison: Truck vs Rail vs Sea (kg CO₂e)</div>
                  <div id="ct-compare-bars-list" class="ct-tabular" style="display: flex; flex-direction: column; gap: 8px;"></div>
                </div>
              </div>

              <div id="ct-sim-output" class="ct-estimator-output" aria-live="polite">
                <div class="ct-output-head">
                  <span>Deterministic Output</span>
                  <span style="font-family: var(--ct-font-mono); color: #34D399; font-weight: 600;">±12% GLEC v3 Band</span>
                </div>

                <div>
                  <div id="ct-out-subtitle" style="font-size: 12.5px; color: var(--ct-output-muted);">
                    Estimated Footprint (Heavy Truck)
                  </div>
                  <div class="ct-output-hero-num ct-tabular">
                    <span id="ct-out-hero-val">460.8</span>
                    <span id="ct-out-hero-unit" style="font-size: 15px; font-weight: 400; color: var(--ct-output-muted);">kg CO₂e</span>
                  </div>
                  <div id="ct-out-secondary-line" class="ct-tabular" style="font-family: var(--ct-font-mono); font-size: 12px; color: var(--ct-output-muted); margin-top: 4px;">
                    Est. freight spend: ₹13,450 (~₹28/km road benchmark)
                  </div>

                  <!-- ±12% Uncertainty Range Band -->
                  <div class="ct-uncertainty-wrap">
                    <div style="display: flex; justify-content: space-between; font-size: 11.5px; font-family: var(--ct-font-mono); color: var(--ct-output-muted);">
                      <span id="ct-band-min">−12%: 405.5 kg</span>
                      <span style="color: #FFFFFF; font-weight: 600;">Point: <span id="ct-band-mid">460.8 kg</span></span>
                      <span id="ct-band-max">+12%: 516.1 kg</span>
                    </div>
                    <div class="ct-uncertainty-track" aria-hidden="true">
                      <div class="ct-uncertainty-fill"></div>
                      <div class="ct-uncertainty-pin"></div>
                    </div>
                    <div style="font-size: 11.5px; color: var(--ct-output-muted);">
                      Includes the official ±12% uncertainty range required by GLEC v3.
                    </div>
                  </div>
                </div>

                <div class="ct-output-rows ct-tabular">
                  <div class="ct-output-row">
                    <span style="color: var(--ct-output-muted);">Heavy Truck baseline</span>
                    <span id="ct-row-truck" style="font-family: var(--ct-font-mono);">460.8 kg</span>
                  </div>
                  <div class="ct-output-row">
                    <span style="color: var(--ct-output-muted);">Rail Intermodal</span>
                    <span id="ct-row-rail" style="font-family: var(--ct-font-mono); color: #34D399;">172.8 kg (−63%)</span>
                  </div>
                  <div class="ct-output-row">
                    <span style="color: var(--ct-output-muted);">Delta vs Heavy Truck</span>
                    <span id="ct-row-delta" style="font-family: var(--ct-font-mono); color: #34D399;">Baseline mode selected</span>
                  </div>
                </div>

                <button type="button" id="ct-est-sample-btn" class="ct-btn" style="width: 100%; background: #FFFFFF; color: #0A0A0A; border: none;">
                  Generate Sample Report
                </button>
              </div>
            </div>

            <!-- Contextual Soft-Conversion Prompt (Revealed after interaction) -->
            <div id="ct-est-soft-convert" class="ct-soft-convert is-hidden" role="region" aria-label="Save lane scenario">
              <div style="font-size: 14px; font-weight: 500;">
                Want to save this scenario and generate a buyer-ready PDF?
              </div>
              <button type="button" id="ct-soft-convert-btn" class="ct-btn ct-btn-primary">
                ${isAuthenticated ? 'Open Full Lane Simulator →' : 'Save & Generate Buyer PDF →'}
              </button>
            </div>

            <!-- Always-Visible Live SHA-256 Report Verification Demo -->
            <div id="verify-demo" class="ct-verify-demo-card" aria-labelledby="ct-live-verify-title">
              <div class="ct-verify-demo-head">
                <div>
                  <p class="ct-section-kicker" style="margin-bottom: 4px;">Live Verification Demo</p>
                  <h3 id="ct-live-verify-title" style="margin: 0; font-size: 18px; font-weight: 700;">
                    Verify a real report seal right now
                  </h3>
                  <p style="margin: 4px 0 0; font-size: 13.5px; color: var(--ct-ink-secondary);">
                    Test one-click SHA-256 verification against pre-seeded Q3 2026 Indian SME reports, or paste your own seal.
                  </p>
                </div>
                <button type="button" id="ct-demo-open-drawer" class="ct-btn ct-btn-secondary">
                  Enter Custom Hash →
                </button>
              </div>

              <div id="ct-verify-samples-list" class="ct-verify-samples-grid">
                <div class="ct-sample-hash-card">
                  <div style="font-size: 13px; color: var(--ct-ink-muted);">Loading pre-sealed sample reports…</div>
                </div>
              </div>

              <div id="ct-verify-live-result" class="ct-verify-live-result" aria-live="polite"></div>
            </div>
          </div>
        </section>

        <!-- Transparency Block ("How we stay accurate") -->
        <section id="accuracy" class="ct-section" aria-labelledby="ct-accuracy-heading">
          <div class="ct-container">
            <p class="ct-section-kicker">Methodology Transparency</p>
            <h2 id="ct-accuracy-heading" class="ct-section-heading">How we stay accurate.</h2>
            <p class="ct-section-lead">
              Every supplier report includes its factor source, revision date, and uncertainty range so sustainability reviewers can audit numbers in plain sight.
            </p>

            <div class="ct-transparency-grid">
              <div class="ct-transparency-cell">
                <span class="ct-transparency-meta">Factor Sources</span>
                <h3>GLEC v3.0 &amp; ISO 14083</h3>
                <p>
                  Well-to-wheel intensities calibrated for Heavy Truck (0.08), Rail Freight (0.03), Sea Freight (0.016), and Air Freight (0.60) in kg CO₂e/t·km.
                </p>
              </div>
              <div class="ct-transparency-cell">
                <span class="ct-transparency-meta">Last Factor Update</span>
                <h3>December 2026</h3>
                <p>
                  Reviewed quarterly against Smart Freight Centre updates and Indian grid electricity traction coefficients for electric rail corridors.
                </p>
              </div>
              <div class="ct-transparency-cell">
                <span class="ct-transparency-meta">±12% Uncertainty Range</span>
                <h3>Honest Activity Bounds</h3>
                <p>
                  Includes the official ±12% uncertainty range required by GLEC v3 to account for vehicle load factors, empty return legs, and seasonal fuel blends.
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Freight Corridors Gallery (Lazy-Loaded Responsive AVIF + WebP) -->
        <section id="corridors" class="ct-section ct-section-white" aria-labelledby="ct-corridors-heading">
          <div class="ct-container">
            <p class="ct-section-kicker">Freight Coverage</p>
            <h2 id="ct-corridors-heading" class="ct-section-heading">
              Built for road, rail, and port dispatch reality.
            </h2>
            <p class="ct-section-lead">
              Upload carrier bills across domestic trucking lanes, dedicated rail corridors, and containerized maritime exports in one ledger.
            </p>

            <div class="ct-gallery-grid">
              ${ABOUT_FREIGHT_CARDS.map(
                (card) => `
                <article class="ct-gallery-card">
                  ${pictureMarkup(
                    card.base,
                    card.alt,
                    '(max-width: 960px) 100vw, 33vw',
                    'loading="lazy" decoding="async"'
                  )}
                  <div class="ct-gallery-overlay">
                    <div class="ct-gallery-tag">${card.tag}</div>
                    <h3>${card.title}</h3>
                    <p>${card.detail}</p>
                  </div>
                </article>
              `
              ).join('')}
            </div>
          </div>
        </section>

        <!-- Compact Proof & Clear Next Steps -->
        <section class="ct-section" aria-labelledby="ct-next-heading">
          <div class="ct-container ct-next-band">
            <div class="ct-proof-panel">
              <div>
                <p class="ct-section-kicker" style="color: #34D399;">Procurement Reality</p>
                <h2 style="font-size: 22px; font-weight: 700; margin: 0 0 6px; letter-spacing: -0.02em;">
                  Why primary transport data wins tenders.
                </h2>
              </div>
              <div class="ct-proof-grid ct-tabular">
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
                <h2 id="ct-next-heading" style="font-size: 22px; font-weight: 700; margin: 0 0 8px; letter-spacing: -0.02em;">
                  Choose where to begin.
                </h2>
                <p style="font-size: 14px; color: var(--ct-ink-secondary); margin: 0; line-height: 1.55;">
                  Preview a sample report instantly, register your supplier workspace, or verify a document hash.
                </p>
              </div>

              <div class="ct-action-list">
                <button type="button" id="ct-next-sample-btn" class="ct-btn ct-btn-primary" style="width: 100%; justify-content: space-between;">
                  <span>Generate Sample Report</span>
                  <span>→</span>
                </button>
                <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'register'}" class="ct-btn ct-btn-secondary" style="width: 100%; justify-content: space-between;">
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

      <!-- Mobile Quick Estimate Sticky Jump Bar (<= 40px height, visible when scrolled) -->
      <button type="button" id="ct-mobile-quickbar" class="ct-mobile-quickbar is-hidden" aria-label="Jump to interactive lane estimator">
        <span>Quick Estimate</span>
        <span id="ct-mobile-quickbar-val" class="ct-tabular" style="font-family: var(--ct-font-mono); color: #34D399;">460.8 kg CO₂e ↑</span>
      </button>

      <!-- Advanced Dark Footer -->
      <footer class="ct-footer-advanced">
        <div class="ct-container">
          <div class="ct-footer-grid">
            <div>
              <button type="button" data-nav="landing" class="ct-brand">
                <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
                <span>CarbonTrack</span>
              </button>
              <p class="ct-footer-desc">
                Deterministic Scope 3 Category 4 &amp; 9 transport emissions reporting for SME suppliers and procurement teams.
              </p>
              <div class="ct-footer-meta-text">
                GLEC v3 · ISO 14083 · SHA-256 Sealed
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

          <div class="ct-footer-verify-bar">
            <div>
              <strong style="font-size: 13.5px; font-weight: 600;">Received a CarbonTrack PDF?</strong>
              <span style="display: block; font-size: 12.5px; color: rgba(255,255,255,0.72);">Confirm its SHA-256 fingerprint without creating an account.</span>
            </div>
            <button type="button" id="ct-footer-verify-btn" class="ct-btn" style="background: #10B981; color: #042419; border: none; font-weight: 600;">
              Open Hash Verifier →
            </button>
          </div>

          <div class="ct-footer-bottom">
            <span>© 2026 CarbonTrack. Data methodology last updated: December 2026.</span>
            <span>Traceable emissions disclosures — not a certified ISO audit.</span>
          </div>
        </div>
      </footer>

      <!-- 1. Verification Slide-Over Drawer -->
      <div id="ct-verify-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-verify-title">
        <div class="ct-drawer-panel">
          <div class="ct-sheet-handle" data-sheet-close="verify" aria-hidden="true"><span class="ct-sheet-handle-bar"></span></div>
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">SHA-256 Integrity Check</span>
              <h2 id="ct-verify-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">Verify Report Authenticity</h2>
            </div>
            <button type="button" id="ct-close-verify" aria-label="Close verification drawer" class="ct-close-btn">${icon('x', 18)}</button>
          </div>
          <div class="ct-drawer-body">
            <div class="ct-meth-block">
              <h4>Enter SHA-256 Document Fingerprint</h4>
              <p style="margin-bottom: 12px;">Paste the 12-character short seal or full 64-character SHA-256 hash printed on any CarbonTrack supplier PDF to inspect its seal status.</p>
              <form id="ct-verify-form" style="display: flex; flex-direction: column; gap: 10px;">
                <label for="ct-verify-hash-input" class="sr-only">SHA-256 fingerprint or 12-character seal</label>
                <input id="ct-verify-hash-input" type="text" placeholder="e.g. 12-char seal or 64-char SHA-256 hex" class="ct-verify-input" />
                <button type="submit" id="ct-verify-submit-btn" class="ct-btn ct-btn-primary" style="width: 100%;">Verify Fingerprint</button>
              </form>
              <div id="ct-verify-result" style="margin-top: 12px;" aria-live="polite"></div>
            </div>

            <div class="ct-meth-block">
              <h4>What Verification Confirms</h4>
              <p>Every CarbonTrack PDF embeds a cryptographic SHA-256 digest of its shipment ledger, GLEC v3 factor revision, AI-vs-Manual provenance mix, and ±12% reporting interval.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. Methodology Slide-Over Drawer -->
      <div id="ct-meth-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-meth-title">
        <div class="ct-drawer-panel">
          <div class="ct-sheet-handle" data-sheet-close="meth" aria-hidden="true"><span class="ct-sheet-handle-bar"></span></div>
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">GLEC v3 · ISO 14083</span>
              <h2 id="ct-meth-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">How We Calculate Emissions</h2>
            </div>
            <button type="button" id="ct-close-meth" aria-label="Close methodology drawer" class="ct-close-btn">${icon('x', 18)}</button>
          </div>
          <div id="ct-meth-tabs" class="ct-drawer-tabs" role="tablist" aria-label="Methodology sections"></div>
          <div id="ct-meth-body" class="ct-drawer-body" role="tabpanel"></div>
        </div>
      </div>

      <!-- 3. About Us Slide-Over Drawer -->
      <div id="ct-about-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-about-title">
        <div class="ct-drawer-panel">
          <div class="ct-sheet-handle" data-sheet-close="about" aria-hidden="true"><span class="ct-sheet-handle-bar"></span></div>
          <div class="ct-drawer-head">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">About CarbonTrack</span>
              <h2 id="ct-about-title" style="margin: 2px 0 0; font-size: 17px; font-weight: 600;">Built for Supply Chain Reality</h2>
            </div>
            <button type="button" id="ct-close-about" aria-label="Close about drawer" class="ct-close-btn">${icon('x', 18)}</button>
          </div>
          <div id="ct-about-tabs" class="ct-drawer-tabs" role="tablist" aria-label="About sections"></div>
          <div id="ct-about-body" class="ct-drawer-body" role="tabpanel"></div>
        </div>
      </div>

      <!-- 4. Sample Report Preview Modal (Zero-Signup Primary CTA Target) -->
      <div id="ct-sample-modal" class="ct-modal-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-sample-title">
        <div class="ct-modal ct-modal-wide">
          <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: var(--ct-border);">
            <div>
              <span style="font-family: var(--ct-font-mono); font-size: 11px; color: var(--ct-forest); font-weight: 600;">Preview Disclosure Certificate</span>
              <h2 id="ct-sample-title" style="margin: 2px 0 0; font-size: 18px; font-weight: 700;">Sample Scope 3 Freight Report</h2>
            </div>
            <button type="button" id="ct-close-sample" aria-label="Close sample report dialog" class="ct-close-btn">${icon('x', 18)}</button>
          </div>

          <div id="ct-sample-body" class="ct-report-preview-sheet"></div>

          <div style="margin-top: 16px; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between;">
            <button type="button" id="ct-download-sample-btn" class="ct-btn ct-btn-secondary">
              Download Sample Summary (.txt)
            </button>
            <button type="button" id="ct-sample-register-btn" class="ct-btn ct-btn-primary">
              ${isAuthenticated ? 'Open Reports Workspace →' : 'Create Workspace to Seal Official PDF →'}
            </button>
          </div>
        </div>
      </div>

      <!-- 5. Supplier Portal (Sign-In) Modal -->
      <div id="ct-signin-modal" class="ct-modal-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-signin-title">
        <div class="ct-modal">
          <div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: var(--ct-border);">
            <h2 id="ct-signin-title" style="margin: 0; font-size: 17px; font-weight: 600;">Supplier Portal</h2>
            <button type="button" id="ct-close-signin" aria-label="Close portal dialog" class="ct-close-btn">${icon('x', 18)}</button>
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
            <p id="ct-login-err" role="alert" style="display: none; margin: 0; font-size: 12.5px; color: #DC2626;"></p>
            <button type="submit" class="ct-btn ct-btn-primary" style="width: 100%; margin-top: 4px;">
              Enter Workspace →
            </button>
          </form>
          <div style="margin-top: 16px; padding-top: 14px; border-top: var(--ct-border); display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: var(--ct-ink-muted);">
            <span>New supplier organization?</span>
            <button type="button" data-nav="register" style="background: transparent; border: none; font-weight: 600; color: var(--ct-ink); cursor: pointer;">Create account →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const rootLandingEl = container.querySelector('#top');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Navigation wiring
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.nav);
    });
  });

  // Theme Toggle Wiring
  const railThemeBtn = container.querySelector('#ct-rail-theme-btn');
  const mobileThemeBtn = container.querySelector('#ct-mobile-theme-btn');
  const mobileThemeLbl = container.querySelector('#ct-mobile-theme-lbl');

  function applyTheme(nextTheme) {
    currentTheme = nextTheme;
    rootLandingEl?.classList.toggle('dark', currentTheme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    } catch {
      // Ignore storage quota issues
    }
    const isDark = currentTheme === 'dark';
    if (railThemeBtn) {
      railThemeBtn.innerHTML = isDark ? icon('sun', 14) : icon('moon', 14);
      railThemeBtn.setAttribute('aria-pressed', String(isDark));
      railThemeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      railThemeBtn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    }
    if (mobileThemeBtn) {
      mobileThemeBtn.setAttribute('aria-pressed', String(isDark));
    }
    if (mobileThemeLbl) {
      mobileThemeLbl.textContent = isDark ? 'Dark Mode' : 'Light Mode';
    }
  }

  railThemeBtn?.addEventListener('click', () => applyTheme(currentTheme === 'dark' ? 'light' : 'dark'));
  mobileThemeBtn?.addEventListener('click', () => applyTheme(currentTheme === 'dark' ? 'light' : 'dark'));

  // Mobile menu toggle
  const mobileMenuBtn = container.querySelector('#ct-mobile-menu-btn');
  const mobileDrawer = container.querySelector('#ct-mobile-drawer');
  mobileMenuBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer.classList.toggle('is-open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });
  mobileDrawer?.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      mobileDrawer.classList.remove('is-open');
      mobileMenuBtn?.setAttribute('aria-expanded', 'false');
    });
  });

  // Hero Card Verification Badge click
  container.querySelector('#ct-hero-card-verify-btn')?.addEventListener('click', () => {
    const firstHash = loadedSamples[0]?.shortHash || 'f4f17cd2965e';
    openVerifyDrawer(firstHash);
  });

  // Hero Email Form with live inline validation (success & error states)
  const heroEmailInput = container.querySelector('#ct-hero-email');
  const heroForm = container.querySelector('#ct-hero-form');
  const heroFormBox = container.querySelector('#ct-hero-form-box');
  const heroErr = container.querySelector('#ct-hero-err');
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  heroEmailInput?.addEventListener('input', () => {
    const val = heroEmailInput.value.trim();
    heroFormBox?.classList.remove('is-error', 'is-valid');
    heroErr.classList.remove('is-error', 'is-valid');
    if (!val) {
      heroEmailInput.setAttribute('aria-invalid', 'false');
      heroErr.textContent = '';
      return;
    }
    if (emailPattern.test(val)) {
      heroFormBox?.classList.add('is-valid');
      heroEmailInput.setAttribute('aria-invalid', 'false');
      heroErr.classList.add('is-valid');
      heroErr.textContent = '✓ Valid work email — ready to create your supplier workspace.';
    } else {
      heroEmailInput.setAttribute('aria-invalid', 'false');
      heroErr.textContent = '';
    }
  });

  heroForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const trimmed = heroEmailInput.value.trim();
    if (!trimmed || !emailPattern.test(trimmed)) {
      heroFormBox?.classList.remove('is-valid');
      heroFormBox?.classList.add('is-error');
      heroEmailInput.setAttribute('aria-invalid', 'true');
      heroErr.classList.remove('is-valid');
      heroErr.classList.add('is-error');
      heroErr.textContent = 'Please enter a valid work email address (e.g. logistics@company.com).';
      heroEmailInput.focus();
      return;
    }
    startRegister(trimmed);
  });

  // Hero Landscape fallback & subtle mouse parallax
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

  ['#ct-hero-verify-link'].forEach((sel) =>
    container.querySelector(sel)?.addEventListener('click', () => openVerifyDrawer())
  );

  // Track dialog opener for focus restoration
  let lastTriggerEl = null;

  function openDialog(el, focusEl) {
    lastTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    mobileDrawer?.classList.remove('is-open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'false');
    el?.classList.remove('is-hidden');
    el?.setAttribute('aria-hidden', 'false');
    const panel = el?.querySelector('.ct-drawer-panel');
    if (panel) panel.style.transform = '';
    window.setTimeout(() => focusEl?.focus?.(), 20);
  }

  function closeDialog(el) {
    if (!el || el.classList.contains('is-hidden')) return;
    el.classList.add('is-hidden');
    el.setAttribute('aria-hidden', 'true');
    lastTriggerEl?.focus?.();
  }

  // 1. Verification Drawer
  const verifyDrawer = container.querySelector('#ct-verify-drawer');
  const verifyForm = container.querySelector('#ct-verify-form');
  const verifyInput = container.querySelector('#ct-verify-hash-input');
  const verifySubmitBtn = container.querySelector('#ct-verify-submit-btn');
  const verifyResult = container.querySelector('#ct-verify-result');

  const openVerifyDrawer = (prefillHash = '') => {
    if (prefillHash && verifyInput) verifyInput.value = prefillHash;
    openDialog(verifyDrawer, verifyInput);
  };
  const closeVerifyDrawer = () => closeDialog(verifyDrawer);

  ['#ct-open-verify', '#ct-mobile-verify', '#ct-next-verify', '#ct-footer-verify', '#ct-footer-verify-btn', '#ct-demo-open-drawer'].forEach(
    (sel) => container.querySelector(sel)?.addEventListener('click', () => openVerifyDrawer())
  );
  container.querySelector('#ct-close-verify')?.addEventListener('click', closeVerifyDrawer);
  verifyDrawer?.addEventListener('click', (e) => {
    if (e.target === verifyDrawer) closeVerifyDrawer();
  });

  async function executeVerification(hashStr) {
    const raw = String(hashStr || '').trim().toLowerCase();
    try {
      const res = await apiVerifyHash(raw);
      return { ok: true, res };
    } catch {
      const sampleMatch = loadedSamples.find(
        (s) => (s.hash || '').toLowerCase() === raw || (s.shortHash || '').toLowerCase() === raw
      );
      if (sampleMatch) {
        return {
          ok: true,
          res: {
            organization: { name: sampleMatch.organization },
            report: sampleMatch,
          },
        };
      }
      const localMatch = (verifiedReports || []).find(
        (r) => (r.hash || '').toLowerCase() === raw || (r.shortHash || '').toLowerCase() === raw
      );
      if (localMatch) {
        return {
          ok: true,
          res: {
            organization: { name: localMatch.organization || 'Verified Organization' },
            report: localMatch,
          },
        };
      }
      return { ok: false };
    }
  }

  verifyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = verifyInput.value.trim().toLowerCase();
    if (!/^[a-f0-9]{12,64}$/.test(raw)) {
      verifyResult.innerHTML = `
        <div style="padding: 10px 12px; border-radius: 6px; background: #FEE2E2; color: #991B1B; font-size: 12.5px; font-weight: 500;">
          Enter a valid 12-to-64 character hexadecimal SHA-256 fingerprint or short seal.
        </div>
      `;
      return;
    }
    if (verifySubmitBtn) {
      verifySubmitBtn.disabled = true;
      verifySubmitBtn.textContent = 'Verifying…';
    }
    const outcome = await executeVerification(raw);
    if (outcome.ok) {
      const rep = outcome.res?.report;
      const periodLine =
        rep?.periodStart && rep?.periodEnd
          ? `<br />Period: ${esc(formatDisplayDate(rep.periodStart))} – ${esc(formatDisplayDate(rep.periodEnd))} · ${Number(rep.totalCo2eKg || 0).toFixed(1)} kg CO₂e`
          : '';
      verifyResult.innerHTML = `
        <div class="ct-verify-badge-ok">
          <strong>Verified Record Confirmed</strong><br />
          Organization: ${esc(outcome.res.organization?.name || 'Verified')} · Factor: ${esc(rep?.factorVersion || 'GLEC_v3')}${periodLine}
        </div>
      `;
    } else {
      verifyResult.innerHTML = `
        <div style="padding: 12px; border-radius: 6px; background: var(--ct-surface-subtle); border: var(--ct-border); color: var(--ct-ink-secondary); font-size: 12.5px;">
          Valid fingerprint format, but no matching report was found.
        </div>
      `;
    }
    if (verifySubmitBtn) {
      verifySubmitBtn.disabled = false;
      verifySubmitBtn.textContent = 'Verify Fingerprint';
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
      <button
        type="button"
        role="tab"
        aria-selected="${tab.id === current.id}"
        aria-label="Methodology section: ${tab.label}"
        data-meth-tab="${tab.id}"
        class="ct-drawer-tab ${tab.id === current.id ? 'is-active' : ''}"
      >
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

  const closeMethDrawer = () => closeDialog(methDrawer);
  function openMethDrawer(tabId = 'scope') {
    activeMethTab = tabId;
    renderMethodologyDrawer();
    openDialog(methDrawer, container.querySelector('#ct-close-meth'));
  }

  ['#ct-open-meth', '#ct-mobile-meth', '#ct-footer-meth'].forEach((sel) =>
    container.querySelector(sel)?.addEventListener('click', () => openMethDrawer('scope'))
  );
  container.querySelector('#ct-close-meth')?.addEventListener('click', closeMethDrawer);
  methDrawer?.addEventListener('click', (e) => {
    if (e.target === methDrawer) closeMethDrawer();
  });
  methTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-meth-tab]');
    if (!btn) return;
    activeMethTab = btn.dataset.methTab;
    renderMethodologyDrawer();
  });
  methTabsEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const ids = METHODOLOGY_TABS.map((t) => t.id);
    const idx = ids.indexOf(activeMethTab);
    const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % ids.length : (idx - 1 + ids.length) % ids.length;
    activeMethTab = ids[nextIdx];
    renderMethodologyDrawer();
    methTabsEl.querySelector(`[data-meth-tab="${activeMethTab}"]`)?.focus();
  });

  // 3. About Us Drawer
  const aboutDrawer = container.querySelector('#ct-about-drawer');
  const aboutTabsEl = container.querySelector('#ct-about-tabs');
  const aboutBodyEl = container.querySelector('#ct-about-body');

  function renderAboutDrawer() {
    const tabs = [
      { id: 'corridors', label: '01 Freight Corridors' },
      { id: 'mission', label: '02 Mission & Contact' },
    ];
    aboutTabsEl.innerHTML = tabs
      .map(
        (t) => `
      <button
        type="button"
        role="tab"
        aria-selected="${t.id === activeAboutTab}"
        aria-label="About section: ${t.label}"
        data-about-tab="${t.id}"
        class="ct-drawer-tab ${t.id === activeAboutTab ? 'is-active' : ''}"
      >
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
              ${pictureMarkup(card.base, card.alt, '480px', 'loading="lazy" decoding="async"')}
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
          <p>Enterprise buyers face legal mandates to report Scope 3 emissions and require primary carrier data from SME suppliers. CarbonTrack replaces error-prone spreadsheets with verifiable GLEC v3 disclosures.</p>
        </div>
        <div class="ct-meth-block">
          <h4>Modes &amp; Standards Supported</h4>
          <p>Covers Heavy Truck, Rail Freight, Sea Freight, and Air Freight under GLEC Framework v3 and ISO 14083, preserving AI-vs-Manual provenance and ±12% reporting intervals on every PDF.</p>
        </div>
        <div class="ct-meth-block">
          <h4>Buyer &amp; Onboarding Support</h4>
          <p>Need onboarding guidance or help formatting carrier manifests? Email <a href="mailto:support@carbontrack.io" style="color:var(--ct-forest);font-weight:600;text-decoration:underline;">support@carbontrack.io</a> or browse the <button type="button" id="ct-about-dir-link" style="background:none;border:none;padding:0;color:var(--ct-forest);font-weight:600;text-decoration:underline;cursor:pointer;">Public Supplier Directory</button>.</p>
        </div>
      `;
      aboutBodyEl.querySelector('#ct-about-dir-link')?.addEventListener('click', () => {
        closeAboutDrawer();
        navigate('directory');
      });
    }
  }

  const closeAboutDrawer = () => closeDialog(aboutDrawer);
  function openAboutDrawer(tabId = 'corridors') {
    activeAboutTab = tabId;
    renderAboutDrawer();
    openDialog(aboutDrawer, container.querySelector('#ct-close-about'));
  }

  container.querySelector('#ct-open-about')?.addEventListener('click', () => openAboutDrawer('corridors'));
  container.querySelector('#ct-mobile-about')?.addEventListener('click', () => openAboutDrawer('corridors'));
  container.querySelector('#ct-footer-about')?.addEventListener('click', () => openAboutDrawer('corridors'));
  container.querySelector('#ct-footer-contact')?.addEventListener('click', () => openAboutDrawer('mission'));
  container.querySelector('#ct-close-about')?.addEventListener('click', closeAboutDrawer);
  aboutDrawer?.addEventListener('click', (e) => {
    if (e.target === aboutDrawer) closeAboutDrawer();
  });
  aboutTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-about-tab]');
    if (!btn) return;
    activeAboutTab = btn.dataset.aboutTab;
    renderAboutDrawer();
  });
  aboutTabsEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    activeAboutTab = activeAboutTab === 'corridors' ? 'mission' : 'corridors';
    renderAboutDrawer();
    aboutTabsEl.querySelector(`[data-about-tab="${activeAboutTab}"]`)?.focus();
  });

  // Mobile Touch Swipe-Down-to-Close on Drawers
  [
    { backdrop: verifyDrawer, closeFn: closeVerifyDrawer },
    { backdrop: methDrawer, closeFn: closeMethDrawer },
    { backdrop: aboutDrawer, closeFn: closeAboutDrawer },
  ].forEach(({ backdrop, closeFn }) => {
    const panel = backdrop?.querySelector('.ct-drawer-panel');
    const handle = backdrop?.querySelector('.ct-sheet-handle');
    if (!panel || !handle) return;
    let startY = 0;
    let deltaY = 0;
    handle.addEventListener(
      'touchstart',
      (e) => {
        if (window.innerWidth > 768) return;
        startY = e.touches[0].clientY;
        deltaY = 0;
        panel.style.transition = 'none';
      },
      { passive: true }
    );
    handle.addEventListener(
      'touchmove',
      (e) => {
        if (window.innerWidth > 768 || !startY) return;
        deltaY = Math.max(0, e.touches[0].clientY - startY);
        panel.style.transform = `translate3d(0, ${deltaY}px, 0)`;
      },
      { passive: true }
    );
    handle.addEventListener('touchend', () => {
      if (window.innerWidth > 768) return;
      panel.style.transition = '';
      if (deltaY > 90) {
        closeFn();
      } else {
        panel.style.transform = '';
      }
      startY = 0;
      deltaY = 0;
    });
  });

  // 4. Interactive 4-Step Workflow
  const stepTabsEl = container.querySelector('#ct-step-tabs');
  const stepPreviewEl = container.querySelector('#ct-step-preview');

  function renderWorkflow() {
    const active = WORKFLOW_STEPS[activeStepIdx];
    stepTabsEl.innerHTML = WORKFLOW_STEPS.map((item, idx) => {
      const on = idx === activeStepIdx;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${on}"
          aria-label="Step ${item.step}: ${item.title}"
          data-step-idx="${idx}"
          class="ct-step-tab ${on ? 'is-active' : ''}"
        >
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
          <span class="ct-step-meta">${active.badge}</span>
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
        container.querySelector('#estimator')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      } else navigate(active.action);
    });
  }

  stepTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-idx]');
    if (!btn) return;
    activeStepIdx = Number(btn.dataset.stepIdx);
    renderWorkflow();
  });
  stepTabsEl?.addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'ArrowDown') activeStepIdx = (activeStepIdx + 1) % WORKFLOW_STEPS.length;
    else if (e.key === 'ArrowUp') activeStepIdx = (activeStepIdx - 1 + WORKFLOW_STEPS.length) % WORKFLOW_STEPS.length;
    else if (e.key === 'Home') activeStepIdx = 0;
    else if (e.key === 'End') activeStepIdx = WORKFLOW_STEPS.length - 1;
    renderWorkflow();
    stepTabsEl.querySelector(`[data-step-idx="${activeStepIdx}"]`)?.focus();
  });
  renderWorkflow();

  // 5. Advanced Live Lane Estimator (Smooth Numeric Tweening + Comparison Bars + Cost Toggle + ±12% Band)
  const estGridEl = container.querySelector('#ct-estimator-grid');
  const weightInput = container.querySelector('#ct-sim-weight');
  const distInput = container.querySelector('#ct-sim-dist');
  const weightLabel = container.querySelector('#ct-sim-weight-val');
  const distLabel = container.querySelector('#ct-sim-dist-val');
  const modeContainer = container.querySelector('#ct-sim-modes');
  const compareTitleEl = container.querySelector('#ct-compare-title');
  const compareBarsEl = container.querySelector('#ct-compare-bars-list');
  const outSubtitleEl = container.querySelector('#ct-out-subtitle');
  const outHeroValEl = container.querySelector('#ct-out-hero-val');
  const outHeroUnitEl = container.querySelector('#ct-out-hero-unit');
  const outSecLineEl = container.querySelector('#ct-out-secondary-line');
  const bandMinEl = container.querySelector('#ct-band-min');
  const bandMidEl = container.querySelector('#ct-band-mid');
  const bandMaxEl = container.querySelector('#ct-band-max');
  const rowTruckEl = container.querySelector('#ct-row-truck');
  const rowRailEl = container.querySelector('#ct-row-rail');
  const rowDeltaEl = container.querySelector('#ct-row-delta');
  const softConvertEl = container.querySelector('#ct-est-soft-convert');
  const mobileEstToggleBtn = container.querySelector('#ct-mobile-est-toggle');
  const mobileEstCaption = container.querySelector('#ct-mobile-est-caption');
  const mobileQuickbar = container.querySelector('#ct-mobile-quickbar');
  const mobileQuickbarVal = container.querySelector('#ct-mobile-quickbar-val');

  const modes = ['Heavy Truck', 'Rail Freight', 'Sea Freight', 'Air Freight'];
  modeContainer.innerHTML = modes
    .map(
      (mode) => `
      <button
        type="button"
        data-est-mode="${mode}"
        aria-label="Select ${mode} mode (${GLEC_FACTORS[mode]} kg CO₂e per ton-km)"
        aria-pressed="${simVehicle === mode}"
        class="ct-mode-btn ${simVehicle === mode ? 'is-active' : ''}"
      >
        <div class="ct-mode-btn-name">${mode}</div>
        <div class="ct-mode-btn-factor">${GLEC_FACTORS[mode] ?? ''}</div>
      </button>
    `
    )
    .join('');

  function tweenNumber(targetVal, isCurrency) {
    if (tweenRafId) window.cancelAnimationFrame(tweenRafId);
    const startVal = displayedHeadlineVal;
    const formatNum = (v) =>
      isCurrency
        ? Math.round(v).toLocaleString('en-IN')
        : Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    if (reducedMotion || Math.abs(targetVal - startVal) < 0.05) {
      displayedHeadlineVal = targetVal;
      if (outHeroValEl) outHeroValEl.textContent = formatNum(targetVal);
      return;
    }

    const startTime = performance.now();
    const duration = 180;
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (targetVal - startVal) * eased;
      displayedHeadlineVal = current;
      if (outHeroValEl) outHeroValEl.textContent = formatNum(current);
      if (t < 1) {
        tweenRafId = window.requestAnimationFrame(step);
      } else {
        displayedHeadlineVal = targetVal;
        if (outHeroValEl) outHeroValEl.textContent = formatNum(targetVal);
      }
    };
    tweenRafId = window.requestAnimationFrame(step);
  }

  function updateEstimatorUI() {
    weightLabel.textContent = `${simWeight.toFixed(1)} tons`;
    distLabel.textContent = `${simDistance} km`;
    if (mobileEstCaption) {
      mobileEstCaption.textContent = `${simWeight.toFixed(1)} t · ${simDistance} km · ${simVehicle}`;
    }

    modeContainer.querySelectorAll('[data-est-mode]').forEach((btn) => {
      const active = btn.dataset.estMode === simVehicle;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const co2 = calculateCo2eKg(simWeight, simDistance, simVehicle) || 0;
    const range = calculateUncertaintyRange(co2) || { min: 0, max: 0 };
    const truckBaseline = calculateCo2eKg(simWeight, simDistance, 'Heavy Truck') || 0;
    const railCo2 = calculateCo2eKg(simWeight, simDistance, 'Rail Freight') || 0;
    const seaCo2 = calculateCo2eKg(simWeight, simDistance, 'Sea Freight') || 0;

    const selectedCost = estimateFreightCostInr(simWeight, simDistance, simVehicle);
    const truckCost = estimateFreightCostInr(simWeight, simDistance, 'Heavy Truck');
    const railCost = estimateFreightCostInr(simWeight, simDistance, 'Rail Freight');
    const seaCost = estimateFreightCostInr(simWeight, simDistance, 'Sea Freight');

    const savingsVsTruck = Number((truckBaseline - co2).toFixed(1));
    const railSavingsPct = truckBaseline > 0 ? Math.round(((truckBaseline - railCo2) / truckBaseline) * 100) : 0;

    if (estMetricMode === 'emissions') {
      outSubtitleEl.textContent = `Estimated Footprint (${simVehicle})`;
      outHeroUnitEl.textContent = 'kg CO₂e';
      outSecLineEl.textContent = `Est. freight spend: ₹${selectedCost.toLocaleString('en-IN')} (~₹28/km road benchmark)`;
      tweenNumber(co2, false);
    } else {
      outSubtitleEl.textContent = `Estimated Freight Cost (${simVehicle})`;
      outHeroUnitEl.textContent = 'INR';
      outSecLineEl.textContent = `Deterministic emissions: ${co2.toFixed(1)} kg CO₂e (${range.min} – ${range.max} kg band)`;
      tweenNumber(selectedCost, true);
    }

    if (mobileQuickbarVal) {
      mobileQuickbarVal.textContent = `${co2.toFixed(1)} kg CO₂e ↑`;
    }

    bandMinEl.textContent = `−12%: ${range.min} kg`;
    bandMidEl.textContent = `${co2.toFixed(1)} kg`;
    bandMaxEl.textContent = `+12%: ${range.max} kg`;

    rowTruckEl.textContent =
      estMetricMode === 'emissions' ? `${truckBaseline.toFixed(1)} kg` : `₹${truckCost.toLocaleString('en-IN')}`;
    rowRailEl.textContent =
      estMetricMode === 'emissions'
        ? `${railCo2.toFixed(1)} kg (−${railSavingsPct}%)`
        : `₹${railCost.toLocaleString('en-IN')} (−28%)`;

    if (simVehicle === 'Heavy Truck') {
      rowDeltaEl.style.color = '#34D399';
      rowDeltaEl.textContent = 'Baseline mode selected';
    } else if (savingsVsTruck > 0) {
      rowDeltaEl.style.color = '#34D399';
      rowDeltaEl.textContent = `saves ${savingsVsTruck.toFixed(1)} kg CO₂e`;
    } else {
      rowDeltaEl.style.color = '#FBBF24';
      rowDeltaEl.textContent = `+${Math.abs(savingsVsTruck).toFixed(1)} kg vs Truck`;
    }

    // Visual Comparison Bars (Truck vs Rail vs Sea)
    const compareRows =
      estMetricMode === 'emissions'
        ? [
            { name: 'Heavy Truck', val: truckBaseline, fmt: `${truckBaseline.toFixed(1)} kg` },
            { name: 'Rail Freight', val: railCo2, fmt: `${railCo2.toFixed(1)} kg` },
            { name: 'Sea Freight', val: seaCo2, fmt: `${seaCo2.toFixed(1)} kg` },
          ]
        : [
            { name: 'Heavy Truck', val: truckCost, fmt: `₹${truckCost.toLocaleString('en-IN')}` },
            { name: 'Rail Freight', val: railCost, fmt: `₹${railCost.toLocaleString('en-IN')}` },
            { name: 'Sea Freight', val: seaCost, fmt: `₹${seaCost.toLocaleString('en-IN')}` },
          ];
    const maxVal = Math.max(...compareRows.map((r) => r.val), 1);
    compareTitleEl.textContent =
      estMetricMode === 'emissions'
        ? 'Mode Comparison: Truck vs Rail vs Sea (kg CO₂e)'
        : 'Mode Comparison: Estimated Freight Cost (₹)';

    compareBarsEl.innerHTML = compareRows
      .map((row) => {
        const pct = Math.max(6, Math.round((row.val / maxVal) * 100));
        const fillClass =
          row.name === simVehicle ? 'is-selected' : row.name !== 'Heavy Truck' ? 'is-low' : '';
        return `
          <div class="ct-bar-row">
            <span class="ct-bar-label">${row.name}</span>
            <div class="ct-bar-track" aria-hidden="true">
              <div class="ct-bar-fill ${fillClass}" style="width: ${pct}%;"></div>
            </div>
            <span class="ct-bar-val">${row.fmt}</span>
          </div>
        `;
      })
      .join('');
  }

  function markEstimatorInteraction() {
    if (!hasEstInteracted) {
      hasEstInteracted = true;
      softConvertEl?.classList.remove('is-hidden');
    }
  }

  weightInput?.addEventListener('input', (e) => {
    simWeight = parseFloat(e.target.value);
    markEstimatorInteraction();
    updateEstimatorUI();
  });
  distInput?.addEventListener('input', (e) => {
    simDistance = parseInt(e.target.value, 10);
    markEstimatorInteraction();
    updateEstimatorUI();
  });
  modeContainer?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-est-mode]');
    if (!btn) return;
    simVehicle = btn.dataset.estMode;
    markEstimatorInteraction();
    updateEstimatorUI();
  });

  container.querySelectorAll('[data-metric-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      estMetricMode = btn.dataset.metricMode;
      container.querySelectorAll('[data-metric-mode]').forEach((b) => {
        const active = b.dataset.metricMode === estMetricMode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      markEstimatorInteraction();
      updateEstimatorUI();
    });
  });

  mobileEstToggleBtn?.addEventListener('click', () => {
    isMobileEstCollapsed = !isMobileEstCollapsed;
    estGridEl?.classList.toggle('is-mobile-collapsed', isMobileEstCollapsed);
    mobileEstToggleBtn.setAttribute('aria-expanded', String(!isMobileEstCollapsed));
    mobileEstToggleBtn.textContent = isMobileEstCollapsed ? 'Edit Inputs' : 'Hide Inputs';
  });

  container.querySelector('#ct-soft-convert-btn')?.addEventListener('click', () => {
    navigate(isAuthenticated ? 'simulator' : 'register');
  });

  mobileQuickbar?.addEventListener('click', () => {
    container.querySelector('#estimator')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });

  updateEstimatorUI();

  // 6. Live Pre-Seeded Verification Demo Section
  const verifySamplesListEl = container.querySelector('#ct-verify-samples-list');
  const verifyLiveResultEl = container.querySelector('#ct-verify-live-result');

  function renderSampleCards(samples) {
    if (!samples.length) {
      verifySamplesListEl.innerHTML = `
        <div class="ct-sample-hash-card">
          <p style="margin: 0; font-size: 13px; color: var(--ct-ink-muted);">
            Live sample records unavailable right now. Use "Enter Custom Hash" above to verify any SHA-256 PDF seal.
          </p>
        </div>
      `;
      return;
    }

    verifySamplesListEl.innerHTML = samples
      .map(
        (s) => `
      <div class="ct-sample-hash-card">
        <div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px;">
            <strong style="font-size: 14px;">${esc(s.organization)}</strong>
            <span class="ct-tabular" style="font-family: var(--ct-font-mono); font-size: 11.5px; color: var(--ct-forest); font-weight: 600;">
              ${Number(s.totalCo2eKg || 0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg CO₂e
            </span>
          </div>
          <div style="font-size: 12px; color: var(--ct-ink-muted); margin-bottom: 8px;">
            ${esc(s.industry)} · ${esc(formatDisplayDate(s.periodStart))} – ${esc(formatDisplayDate(s.periodEnd))} · ${Number(s.shipmentCount || 0)} shipments
          </div>
          <code class="ct-hash-code ct-tabular">${esc(s.hash)}</code>
        </div>

        <div style="display: flex; gap: 8px;">
          <button type="button" data-verify-sample="${esc(s.hash)}" class="ct-btn ct-btn-primary" style="flex: 1;">
            Verify Live
          </button>
          <button type="button" data-inspect-sample="${esc(s.shortHash)}" class="ct-btn ct-btn-secondary">
            Open Seal
          </button>
        </div>
      </div>
    `
      )
      .join('');

    verifySamplesListEl.querySelectorAll('[data-verify-sample]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const hash = btn.dataset.verifySample;
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Checking…';
        const outcome = await executeVerification(hash);
        if (outcome.ok && outcome.res?.report) {
          const rep = outcome.res.report;
          verifyLiveResultEl.innerHTML = `
            <div class="ct-verify-badge-ok">
              <strong>SHA-256 Live Match Confirmed</strong> — ${esc(outcome.res.organization?.name || 'Supplier')}<br />
              Period: ${esc(formatDisplayDate(rep.periodStart))} – ${esc(formatDisplayDate(rep.periodEnd))} · Total: <strong>${Number(rep.totalCo2eKg || 0).toFixed(1)} kg CO₂e</strong> (±12% bounds) · Provenance: ${Number(rep.aiPct || 0)}% AI-extracted / ${Number(rep.manualPct || 0)}% manual · Factor: ${esc(rep.factorVersion || 'GLEC_v3')}<br />
              <span style="font-family: var(--ct-font-mono); font-size: 11.5px;">Short seal: ${esc(rep.shortHash)}</span>
            </div>
          `;
        } else {
          verifyLiveResultEl.innerHTML = `
            <div style="padding: 12px; border-radius: 6px; background: #FEE2E2; color: #991B1B; font-size: 12.5px;">
              Unable to verify that fingerprint at the moment.
            </div>
          `;
        }
        btn.disabled = false;
        btn.textContent = original;
      });
    });

    verifySamplesListEl.querySelectorAll('[data-inspect-sample]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openVerifyDrawer(btn.dataset.inspectSample);
      });
    });
  }

  apiGetVerifySamples()
    .then((data) => {
      if (!container.isConnected) return;
      loadedSamples = Array.isArray(data?.samples) ? data.samples : [];
      renderSampleCards(loadedSamples);
    })
    .catch(() => {
      if (!container.isConnected) return;
      renderSampleCards([]);
    });

  // 7. Sample Report Preview Modal (Zero-Signup Primary CTA Target)
  const sampleModal = container.querySelector('#ct-sample-modal');
  const sampleBodyEl = container.querySelector('#ct-sample-body');
  const closeSampleBtn = container.querySelector('#ct-close-sample');
  let latestSampleSummaryText = '';

  async function openSampleModal(laneOverride = null) {
    const laneWeight = laneOverride?.weightTons ?? simWeight;
    const laneDistance = laneOverride?.distanceKm ?? simDistance;
    const laneVehicle = laneOverride?.vehicleType ?? simVehicle;
    const laneLabel = laneOverride?.billRef
      ? `${laneOverride.billRef}`
      : `${laneWeight.toFixed(1)} t × ${laneDistance} km (${laneVehicle})`;

    const co2 = calculateCo2eKg(laneWeight, laneDistance, laneVehicle) || 0;
    const range = calculateUncertaintyRange(co2) || { min: 0, max: 0 };
    const railCo2 = calculateCo2eKg(laneWeight, laneDistance, 'Rail Freight') || 0;
    const deltaRail = Number((co2 - railCo2).toFixed(1));
    const factor = GLEC_FACTORS[laneVehicle] ?? 0.08;
    const payload = JSON.stringify({
      sample: true,
      weightTons: laneWeight,
      distanceKm: laneDistance,
      vehicleType: laneVehicle,
      factorVersion: 'GLEC_v3',
      co2eKg: co2,
    });

    let previewHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
    try {
      previewHash = await computeSha256Hex(payload);
    } catch {
      // Fallback preview hex if WebCrypto unavailable
    }

    latestSampleSummaryText = [
      'CARBONTRACK — SAMPLE SCOPE 3 FREIGHT DISCLOSURE (PREVIEW)',
      '========================================================',
      `Standard: GLEC Framework v3.0 · ISO 14083`,
      `Lane Parameters: ${laneWeight.toFixed(1)} metric tons × ${laneDistance} km (${laneVehicle})`,
      `Emission Factor: ${factor} kg CO2e / ton-km`,
      `Deterministic Footprint: ${co2.toFixed(1)} kg CO2e`,
      `Official +-12% Reporting Band: ${range.min} – ${range.max} kg CO2e`,
      `Mode-Switch Opportunity (Rail Freight): ${railCo2.toFixed(1)} kg CO2e (${deltaRail > 0 ? `saves ${deltaRail.toFixed(1)} kg` : 'baseline'})`,
      `Preview SHA-256 Seal: ${previewHash}`,
      '',
      'Note: Create a free CarbonTrack Supplier Workspace to seal live multi-shipment PDFs from real freight bills.',
    ].join('\n');

    sampleBodyEl.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding-bottom: 10px; border-bottom: var(--ct-border);">
        <strong style="font-size: 14px;">Preview Supplier Disclosure Statement</strong>
        <span style="font-family: var(--ct-font-mono); font-size: 11.5px; color: var(--ct-forest); font-weight: 600;">GLEC_v3 · Preview</span>
      </div>
      <dl class="ct-step-kv ct-tabular" style="margin-top: 12px;">
        <div class="ct-step-kv-row">
          <dt>Shipment Parameters</dt>
          <dd>${esc(laneLabel)} · ${esc(laneVehicle)}</dd>
        </div>
        <div class="ct-step-kv-row">
          <dt>Deterministic Footprint</dt>
          <dd>${co2.toFixed(1)} kg CO₂e</dd>
        </div>
        <div class="ct-step-kv-row">
          <dt>Official ±12% Uncertainty Range</dt>
          <dd>${range.min} – ${range.max} kg CO₂e</dd>
        </div>
        <div class="ct-step-kv-row">
          <dt>Rail Mode-Switch Benchmark</dt>
          <dd>${railCo2.toFixed(1)} kg CO₂e</dd>
        </div>
      </dl>
      <div style="margin-top: 12px;">
        <div style="font-size: 11.5px; font-weight: 600; color: var(--ct-ink-muted); margin-bottom: 4px;">Preview SHA-256 Digest</div>
        <code class="ct-hash-code ct-tabular">${esc(previewHash)}</code>
      </div>
    `;

    openDialog(sampleModal, closeSampleBtn);
  }

  const closeSampleModal = () => closeDialog(sampleModal);
  ['#ct-workflow-sample-btn', '#ct-est-sample-btn', '#ct-next-sample-btn'].forEach((sel) =>
    container.querySelector(sel)?.addEventListener('click', () => openSampleModal())
  );
  closeSampleBtn?.addEventListener('click', closeSampleModal);
  sampleModal?.addEventListener('click', (e) => {
    if (e.target === sampleModal) closeSampleModal();
  });
  container.querySelector('#ct-download-sample-btn')?.addEventListener('click', () => {
    const blob = new Blob([latestSampleSummaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `carbontrack-sample-${simVehicle.toLowerCase().replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  container.querySelector('#ct-sample-register-btn')?.addEventListener('click', () => {
    closeSampleModal();
    navigate(isAuthenticated ? 'reports' : 'register');
  });

  // 8. Supplier Portal (Sign-In) Modal
  const signinModal = container.querySelector('#ct-signin-modal');
  const closeSigninBtn = container.querySelector('#ct-close-signin');
  const loginForm = container.querySelector('#ct-login-form');
  const loginErr = container.querySelector('#ct-login-err');

  const closeSigninModal = () => closeDialog(signinModal);
  function handlePortalClick() {
    if (isAuthenticated) {
      navigate('dashboard');
      return;
    }
    openDialog(signinModal, signinModal?.querySelector('input[name="email"]'));
  }

  ['#ct-portal-btn', '#ct-mobile-portal', '#ct-footer-portal'].forEach((sel) =>
    container.querySelector(sel)?.addEventListener('click', handlePortalClick)
  );
  closeSigninBtn?.addEventListener('click', closeSigninModal);
  signinModal?.addEventListener('click', (e) => {
    if (e.target === signinModal) closeSigninModal();
  });

  // Global Keyboard Handler (Escape + Tab Focus Traps)
  const onModalKeyDown = (e) => {
    if (!container.isConnected) {
      window.removeEventListener('keydown', onModalKeyDown);
      return;
    }
    const openBackdrop = [sampleModal, signinModal, verifyDrawer, methDrawer, aboutDrawer].find(
      (el) => el && !el.classList.contains('is-hidden')
    );

    if (e.key === 'Tab' && openBackdrop) {
      trapFocus(openBackdrop, e);
      return;
    }

    if (e.key !== 'Escape') return;
    if (sampleModal && !sampleModal.classList.contains('is-hidden')) closeSampleModal();
    else if (signinModal && !signinModal.classList.contains('is-hidden')) closeSigninModal();
    else if (verifyDrawer && !verifyDrawer.classList.contains('is-hidden')) closeVerifyDrawer();
    else if (methDrawer && !methDrawer.classList.contains('is-hidden')) closeMethDrawer();
    else if (aboutDrawer && !aboutDrawer.classList.contains('is-hidden')) closeAboutDrawer();
    else if (mobileDrawer && mobileDrawer.classList.contains('is-open')) {
      mobileDrawer.classList.remove('is-open');
      mobileMenuBtn?.setAttribute('aria-expanded', 'false');
      mobileMenuBtn?.focus();
    }
  };
  window.addEventListener('keydown', onModalKeyDown);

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
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const originalLabel = submitBtn?.textContent || 'Enter Workspace →';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in…';
    }
    try {
      await login(email, password);
    } catch (err) {
      loginErr.textContent = err?.message || 'Invalid email or password.';
      loginErr.style.display = 'block';
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }
  });

  // 9. Desktop Scroll Progress Rail + Mobile Sticky Quick Estimate Toggle
  const railFillEl = container.querySelector('#ct-rail-progress-fill');
  const railDots = Array.from(container.querySelectorAll('[data-rail-target]'));

  railDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = container.querySelector(`#${dot.dataset.railTarget}`);
      target?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  });

  const onWindowScroll = () => {
    if (!container.isConnected) {
      window.removeEventListener('scroll', onWindowScroll);
      return;
    }
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    if (railFillEl) railFillEl.style.height = `${pct.toFixed(1)}%`;

    if (mobileQuickbar) {
      const estEl = container.querySelector('#estimator');
      const estTop = estEl ? estEl.getBoundingClientRect().top : 9999;
      const pastHero = window.scrollY > 360 && estTop > 220;
      mobileQuickbar.classList.toggle('is-hidden', !pastHero);
    }

    let currentSectionId = SECTION_RAIL_ITEMS[0].id;
    for (const item of SECTION_RAIL_ITEMS) {
      const sec = container.querySelector(`#${item.id}`);
      if (sec && sec.getBoundingClientRect().top <= window.innerHeight * 0.42) {
        currentSectionId = item.id;
      }
    }
    railDots.forEach((dot) => {
      dot.classList.toggle('is-active', dot.dataset.railTarget === currentSectionId);
    });
  };
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  onWindowScroll();
}

import {
  calculateCo2eKg,
  calculateUncertaintyRange,
  computeSha256Hex,
  COST_MULTIPLIER_VS_HEAVY_TRUCK,
  formatDisplayDate,
  GLEC_FACTORS,
} from '../emissions.js';
import { apiVerifyHash } from '../api.js';
import { getState, login, navigate, startRegister } from '../store.js';
import { esc, icon } from '../ui.js';

const THEME_STORAGE_KEY = 'ct_landing_theme';
let hasPlayedBrandIntro = false;

const HERO_ROTATING_PHRASES = [
  'greener tomorrow.',
  'cleaner air.',
  'verified data.',
  'lower footprint.',
  'trusted proof.',
];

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
    alt: 'Heavy semi-trailer freight truck hauling cargo along an interstate highway',
    tag: 'Road Freight · 0.080 kg CO₂e/t·km',
    title: 'Primary Highway Dispatch',
    detail: 'Capture tonnage, lane kilometers, and truck class straight from everyday carrier bills.',
  },
  {
    base: '/src/assets/images/opt/rail_corridor',
    alt: 'Double-stack intermodal container freight train travelling along a main railway corridor',
    tag: 'Intermodal Rail · 0.030 kg CO₂e/t·km',
    title: 'Lower-Carbon Rail Corridors',
    detail: 'Model road-to-rail lane shifts with cost-per-kg CO₂e avoided ahead of tender renewals.',
  },
  {
    base: '/src/assets/images/opt/maritime_port',
    alt: 'Ocean container ship loaded with intermodal cargo containers and deck cranes in harbor',
    tag: 'Maritime Ports · 0.016 kg CO₂e/t·km',
    title: 'Cross-Border Ocean Lanes',
    detail: 'Equip SME exporters with SHA-256 sealed Scope 3 reports accepted by global buyers.',
  },
  {
    base: '/src/assets/images/opt/air_cargo',
    alt: 'Boeing 747-8F cargo freighter aircraft with nose door open being loaded at night',
    tag: 'Air Cargo · 0.600 kg CO₂e/t·km',
    title: 'Express Air Freighters',
    detail: 'Track time-critical air legs separately so high-intensity lanes never skew fleet averages.',
  },
  {
    base: '/src/assets/images/opt/electric_van',
    alt: 'Modern electric commercial delivery van parked on a city street for last-mile distribution',
    tag: 'Electric Last-Mile · EV Fleet',
    title: 'Zero-Tailpipe Urban Vans',
    detail: 'Credit electrified regional depots and city parcel deliveries under ISO 14083 accounting.',
  },
  {
    base: '/src/assets/images/opt/inland_barge',
    alt: 'Container barge vessel carrying stacked shipping containers along an inland river waterway',
    tag: 'Inland Waterway · River Freight',
    title: 'Low-Intensity Barge Routes',
    detail: 'Quantify river and canal container moves for industrial corridors near coastal ports.',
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
  { id: 'proof', label: 'Standards' },
  { id: 'workflow', label: 'Workflow' },
  { id: 'estimator', label: 'Estimator' },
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

  const shouldShowIntro =
    !hasPlayedBrandIntro &&
    !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (shouldShowIntro) hasPlayedBrandIntro = true;

  const marqueeCardMarkup = (card, isClone = false) => `
    <article class="ct-gallery-card ct-marquee-card"${isClone ? ' aria-hidden="true"' : ''}>
      ${pictureMarkup(
        card.base,
        isClone ? '' : card.alt,
        '(max-width: 768px) 82vw, 376px',
        'loading="lazy" decoding="async"'
      )}
      <div class="ct-gallery-overlay">
        <div class="ct-gallery-tag">${card.tag}</div>
        <h3>${card.title}</h3>
        <p>${card.detail}</p>
      </div>
    </article>
  `;

  container.innerHTML = `
    <div id="top" class="ct-landing ${currentTheme === 'dark' ? 'dark' : ''}">
      <a href="#ct-main-content" class="ct-skip-link">Skip to main content</a>

      <!-- Full-Width Official Top Navigation Bar -->
      <header class="ct-nav-header">
        <div class="ct-nav-shell">
          <div class="ct-nav-inner">
            <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
              <span class="ct-brand-mark ct-brand-mark-lg" aria-hidden="true">${icon('leaf', 18)}</span>
              <span class="ct-nav-divider" aria-hidden="true"></span>
              <span class="ct-brand-text">
                <span class="ct-brand-name">CarbonTrack</span>
                <span class="ct-brand-sub">India's Carbon Intelligence Platform</span>
              </span>
            </button>

            <nav class="ct-nav-links" aria-label="Primary navigation">
              <a href="#workflow" class="ct-nav-link">How It Works</a>
              <a href="#estimator" class="ct-nav-link">Estimator</a>
              <button type="button" id="ct-open-meth" class="ct-nav-link">Methodology</button>
              <button type="button" id="ct-open-verify" class="ct-nav-link">Verification</button>
              <button type="button" id="ct-open-about" class="ct-nav-link">About Us</button>
            </nav>

            <div class="ct-nav-actions">
              <span class="ct-nav-divider" aria-hidden="true"></span>
              <button type="button" id="ct-portal-btn" class="ct-nav-portal-btn">
                <span>${isAuthenticated ? 'Open Dashboard' : 'Supplier Portal'}</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </button>
            </div>

            <button type="button" id="ct-mobile-menu-btn" class="ct-mobile-toggle" aria-expanded="false" aria-controls="ct-mobile-drawer" aria-label="Toggle navigation menu">
              ${icon('menu', 19)}
            </button>
          </div>

          <div id="ct-mobile-drawer" class="ct-mobile-drawer" aria-label="Mobile navigation">
            <a href="#workflow" class="ct-nav-link">How It Works</a>
            <a href="#estimator" class="ct-nav-link">Estimator</a>
            <button type="button" id="ct-mobile-meth" class="ct-nav-link" style="text-align: left;">Methodology</button>
            <button type="button" id="ct-mobile-verify" class="ct-nav-link" style="text-align: left;">Verification</button>
            <button type="button" id="ct-mobile-about" class="ct-nav-link" style="text-align: left;">About Us</button>
            <button type="button" id="ct-mobile-theme-btn" class="ct-btn ct-btn-secondary" style="width: 100%; justify-content: space-between;" aria-pressed="${currentTheme === 'dark'}">
              <span>Appearance</span>
              <span id="ct-mobile-theme-lbl">${currentTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
            <button type="button" id="ct-mobile-portal" class="ct-nav-portal-btn" style="width: 100%; justify-content: center;">
              <span>${isAuthenticated ? 'Open Dashboard' : 'Supplier Portal'}</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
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
          <!-- Full-Bleed Responsive Hero Background Image (Desktop + Mobile) -->
          <div class="ct-hero-landscape" aria-hidden="true">
            <div id="ct-landscape-parallax" class="ct-hero-landscape-inner">
              <picture class="ct-hero-landscape-picture">
                <source media="(max-width: 768px)" srcset="/assets/aistudio/image_ba6e2783.png" />
                <img
                  id="ct-landscape-img"
                  src="/assets/aistudio/image_eb1a522d.png"
                  alt=""
                  decoding="async"
                  fetchpriority="high"
                  class="ct-hero-landscape-img"
                />
              </picture>
              <div id="ct-landscape-fallback" class="ct-hero-landscape-fallback" style="display: none;"></div>
            </div>
            <div class="ct-hero-scrim"></div>
          </div>

          <div class="ct-container ct-hero-content">
            <div class="ct-hero-grid">
              <h1 id="ct-hero-heading" class="ct-hero-title">
                Every shipment,
                <span class="ct-hero-rotator">
                  <span id="ct-hero-rotating-phrase" class="ct-hero-title-accent ct-hero-rotator-text">greener tomorrow.</span>
                </span>
              </h1>

              <p class="ct-hero-sub">
                Turn everyday carrier bills into accurate Scope 3 reports —<br class="ct-hero-br" />
                with real emissions data, for a sustainable India.
              </p>

              <div class="ct-hero-ctas">
                <button type="button" id="ct-hero-workspace-btn" class="ct-hero-btn-primary">
                  <span>${isAuthenticated ? 'Open Dashboard' : 'Join Us'}</span>
                  <span aria-hidden="true">→</span>
                </button>
                <a href="#workflow" id="ct-hero-learn-btn" class="ct-hero-btn-secondary">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="13" y2="17" />
                  </svg>
                  <span>Learn More</span>
                </a>
              </div>

              <!-- Dual Frosted Emissions Stats Pill -->
              <div class="ct-hero-stats-pill" role="region" aria-label="Platform emissions summary">
                <div class="ct-hero-stat">
                  <span class="ct-hero-stat-icon" aria-hidden="true">
                    <svg width="34" height="34" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M8 25c0-10.5 6.8-18.5 18-19 0 11.2-7.8 18-18 19Z" />
                      <path d="M8 25 22 10" />
                    </svg>
                  </span>
                  <div class="ct-hero-stat-body">
                    <div id="ct-hero-stat-co2" class="ct-hero-stat-val ct-tabular">482.41 <span>tCO<sub>2</sub>e</span></div>
                    <div class="ct-hero-stat-lbl-row">
                      <span>Total CO<sub>2</sub> Emissions</span>
                      <button
                        type="button"
                        id="ct-stat-info-co2"
                        class="ct-hero-info-btn"
                        aria-expanded="false"
                        aria-controls="ct-popover-co2"
                        aria-label="About Total CO2 Emissions metric"
                      >i</button>
                    </div>
                  </div>
                  <div id="ct-popover-co2" class="ct-stat-popover" role="dialog" aria-label="Total CO2 Emissions methodology note" hidden>
                    <p>Calculated using deterministic GLEC Framework v3 &amp; ISO 14083 well-to-wheel factors with a ±12% reporting band.</p>
                    <button type="button" id="ct-pop-open-meth" class="ct-stat-popover-link">View Methodology →</button>
                  </div>
                </div>

                <span class="ct-hero-stat-divider" aria-hidden="true"></span>

                <div class="ct-hero-stat">
                  <span class="ct-hero-stat-icon" aria-hidden="true">
                    <svg width="36" height="36" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 9h15v13H3z" />
                      <path d="M18 13h5l4 4v5h-9z" />
                      <circle cx="8.5" cy="23.5" r="2.6" />
                      <circle cx="22.5" cy="23.5" r="2.6" />
                    </svg>
                  </span>
                  <div class="ct-hero-stat-body">
                    <div id="ct-hero-stat-shipments" class="ct-hero-stat-val ct-tabular">12,530</div>
                    <div class="ct-hero-stat-lbl-row">
                      <span>Shipments Analysed</span>
                      <button
                        type="button"
                        id="ct-stat-info-shipments"
                        class="ct-hero-info-btn"
                        aria-expanded="false"
                        aria-controls="ct-popover-shipments"
                        aria-label="About Shipments Analysed metric"
                      >i</button>
                    </div>
                  </div>
                  <div id="ct-popover-shipments" class="ct-stat-popover" role="dialog" aria-label="Shipments Analysed data note" hidden>
                    <p>Covers road, rail, sea, and air lanes across Indian freight corridors with carrier-bill provenance preserved.</p>
                    <button type="button" data-nav="directory" class="ct-stat-popover-link">Browse Directory →</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Full-Width Edge-to-Edge Dark Forest Feature Strip -->
          <div class="ct-hero-strip-wrap">
            <div class="ct-container ct-hero-strip-inner">
              <div class="ct-hero-feature-bar" role="navigation" aria-label="Platform highlights">
                <button type="button" id="ct-feat-calc" class="ct-hero-feat-item">
                  <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="15" width="4" height="8" rx="1" />
                    <rect x="9" y="11" width="4" height="12" rx="1" />
                    <rect x="15" y="7" width="4" height="16" rx="1" />
                    <rect x="21" y="13" width="4" height="10" rx="1" />
                    <path d="M2 23h24" />
                  </svg>
                  <span>Accurate Emissions<br />Calculation</span>
                </button>

                <span class="ct-hero-feat-sep" aria-hidden="true"></span>

                <button type="button" id="ct-feat-verify" class="ct-hero-feat-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 2 4 5v6c0 5.25 3.4 9.74 8 11 4.6-1.26 8-5.75 8-11V5l-8-3Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <span>Verified &amp; Trusted Data</span>
                </button>

                <span class="ct-hero-feat-sep" aria-hidden="true"></span>

                <button type="button" id="ct-feat-climate" class="ct-hero-feat-item">
                  <svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 10h18" />
                    <path d="M12 3 3 9h18L12 3Z" />
                    <path d="M6 10v8" />
                    <path d="M10 10v8" />
                    <path d="M14 10v8" />
                    <path d="M18 10v8" />
                    <path d="M3 20h18" />
                  </svg>
                  <span>Supports India's<br />Climate Goals</span>
                </button>
              </div>
            </div>

            <!-- Decorative India Gate & Sustainable City Skyline Line Art -->
            <svg class="ct-hero-strip-skyline" viewBox="0 0 560 92" fill="none" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
              <!-- Rolling horizon road curve -->
              <path d="M0 90 C130 68, 250 76, 370 68 C450 63, 510 60, 560 66" stroke="#6EE79D" stroke-opacity="0.28" stroke-width="1.2" />
              <path d="M170 90 C280 78, 410 80, 560 88" stroke="#6EE79D" stroke-opacity="0.2" stroke-width="1" />
              <!-- Left city silhouette -->
              <g stroke="#86EFAC" stroke-opacity="0.62" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">
                <path d="M238 89 V68 H250 V89" />
                <path d="M242 73 H246 M242 78 H246" stroke-opacity="0.45" />
                <path d="M254 89 V59 H266 V89" />
                <path d="M258 64 H262 M258 70 H262 M258 76 H262 M258 82 H262" stroke-opacity="0.45" />
                <path d="M270 89 V48 H286 V89" />
                <path d="M274 54 H282 M274 60 H282 M274 66 H282 M274 72 H282 M274 78 H282" stroke-opacity="0.45" />
                <path d="M290 89 V60 H304 V89" />
                <path d="M294 66 H300 M294 72 H300 M294 78 H300" stroke-opacity="0.45" />
                <path d="M308 89 V52 H321 V89" />
                <path d="M312 58 H317 M312 64 H317 M312 70 H317 M312 76 H317" stroke-opacity="0.45" />
                <!-- India Gate centerpiece -->
                <path d="M332 89 V24 H396 V89" stroke-opacity="0.88" stroke-width="1.35" />
                <path d="M326 24 H402" stroke-opacity="0.88" stroke-width="1.35" />
                <path d="M336 24 V16 H392 V24" stroke-opacity="0.85" stroke-width="1.25" />
                <path d="M342 16 V11 H386 V16" stroke-opacity="0.85" stroke-width="1.2" />
                <path d="M350 11 C355 5, 373 5, 378 11" stroke-opacity="0.85" stroke-width="1.2" />
                <path d="M336 30 H392" stroke-opacity="0.6" />
                <path d="M336 36 H392" stroke-opacity="0.55" />
                <!-- Central arch -->
                <path d="M350 89 V58 C350 48, 378 48, 378 58 V89" stroke-opacity="0.92" stroke-width="1.4" />
                <path d="M354 89 V60 C354 52, 374 52, 374 60 V89" stroke-opacity="0.48" />
                <!-- Pillar accents -->
                <path d="M340 44 V82 M344 44 V82 M384 44 V82 M388 44 V82" stroke-opacity="0.45" />
                <path d="M339 48 H345 M383 48 H389" stroke-opacity="0.5" />
                <!-- Right city silhouette -->
                <path d="M406 89 V54 H422 V89" />
                <path d="M410 60 H418 M410 66 H418 M410 72 H418 M410 78 H418" stroke-opacity="0.45" />
                <path d="M426 89 V36 H442 V89" />
                <path d="M434 36 V26" stroke-opacity="0.7" />
                <path d="M430 42 H438 M430 49 H438 M430 56 H438 M430 63 H438 M430 70 H438 M430 77 H438" stroke-opacity="0.45" />
                <path d="M446 89 V48 H460 V89" />
                <path d="M450 54 H456 M450 61 H456 M450 68 H456 M450 75 H456" stroke-opacity="0.45" />
                <path d="M464 89 V60 H478 V89" />
                <path d="M468 66 H474 M468 72 H474 M468 78 H474" stroke-opacity="0.45" />
                <path d="M482 89 V44 H496 V89" />
                <path d="M486 50 H492 M486 57 H492 M486 64 H492 M486 71 H492 M486 78 H492" stroke-opacity="0.45" />
                <path d="M500 89 V64 H514 V89" />
                <path d="M504 70 H510 M504 76 H510" stroke-opacity="0.45" />
                <!-- Stylized trees / greenery -->
                <circle cx="226" cy="80" r="6" stroke-opacity="0.45" />
                <path d="M226 86 V89" stroke-opacity="0.45" />
                <circle cx="524" cy="79" r="6" stroke-opacity="0.48" />
                <path d="M524 85 V89" stroke-opacity="0.48" />
                <circle cx="538" cy="82" r="4.5" stroke-opacity="0.4" />
                <path d="M538 86.5 V89" stroke-opacity="0.4" />
              </g>
              <line x1="212" y1="89" x2="552" y2="89" stroke="#86EFAC" stroke-opacity="0.55" stroke-width="1.2" />
            </svg>
          </div>
        </section>

        <!-- Aligned Standards & Reliability Band (No Third-Party Company Names) -->
        <section id="proof" class="ct-proof-band" aria-labelledby="ct-proof-heading">
          <div class="ct-container">
            <div class="ct-proof-header">
              <div>
                <p class="ct-section-kicker" style="margin-bottom: 6px;">Platform Standards</p>
                <h2 id="ct-proof-heading" class="ct-proof-title">Built for transparent Scope 3 freight accounting.</h2>
              </div>
              <p class="ct-proof-lead">
                Deterministic formulas, published emission factors, and cryptographic seals across every shipment corridor.
              </p>
            </div>

            <div class="ct-proof-metrics ct-tabular">
              <div class="ct-proof-metric-cell">
                <div class="ct-proof-metric-val">40+</div>
                <div class="ct-proof-metric-lbl">Active reporting lanes across India</div>
              </div>
              <div class="ct-proof-metric-cell">
                <div class="ct-proof-metric-val">6 Modes</div>
                <div class="ct-proof-metric-lbl">Road, rail, sea, air, EV &amp; river barge</div>
              </div>
              <div class="ct-proof-metric-cell">
                <div class="ct-proof-metric-val">ISO 14083</div>
                <div class="ct-proof-metric-lbl">Aligned with GLEC Framework v3.0</div>
              </div>
              <div class="ct-proof-metric-cell">
                <div class="ct-proof-metric-val">&lt; 3 min</div>
                <div class="ct-proof-metric-lbl">Carrier bill upload to sealed PDF</div>
              </div>
            </div>

            <div class="ct-reliability-row" aria-label="Engineering reliability guarantees">
              <article class="ct-reliability-item">
                <span class="ct-reliability-icon" aria-hidden="true">${icon('sliders', 18)}</span>
                <div>
                  <h3>Deterministic calculations</h3>
                  <p>Every figure traces cleanly to Mass (t) × Distance (km) × published GLEC factor — zero black-box estimates.</p>
                </div>
              </article>
              <article class="ct-reliability-item">
                <span class="ct-reliability-icon" aria-hidden="true">${icon('shieldCheck', 18)}</span>
                <div>
                  <h3>SHA-256 sealed reports</h3>
                  <p>Exported PDFs embed a cryptographic fingerprint verifiable anytime via the Verification tool in the top bar.</p>
                </div>
              </article>
              <article class="ct-reliability-item">
                <span class="ct-reliability-icon" aria-hidden="true">${icon('checkCircle', 18)}</span>
                <div>
                  <h3>Official ±12% uncertainty band</h3>
                  <p>Well-to-wheel transport factors paired with the reporting interval mandated for honest Scope 3 disclosure.</p>
                </div>
              </article>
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

        <!-- Freight Corridors Slow Horizontal Marquee (6 Real Freight Mode Photos) -->
        <section id="corridors" class="ct-section ct-section-white" aria-labelledby="ct-corridors-heading">
          <div class="ct-container">
            <div class="ct-corridors-head-row">
              <div>
                <p class="ct-section-kicker">Freight Coverage</p>
                <h2 id="ct-corridors-heading" class="ct-section-heading">
                  Six freight modes. One traceable ledger.
                </h2>
                <p class="ct-section-lead">
                  Upload carrier bills across highway trucks, intermodal rail, container ships, air freighters, electric city vans, and river barges.
                </p>
              </div>
              <button
                type="button"
                id="ct-marquee-toggle"
                class="ct-marquee-toggle"
                aria-pressed="false"
                aria-label="Pause freight gallery scrolling"
              >
                Pause motion
              </button>
            </div>
          </div>

          <div id="ct-marquee-shell" class="ct-marquee-shell" role="region" aria-label="Scrolling freight transport modes">
            <div class="ct-marquee-track">
              <div class="ct-marquee-group">
                ${ABOUT_FREIGHT_CARDS.map((card) => marqueeCardMarkup(card, false)).join('')}
              </div>
              <div class="ct-marquee-group" aria-hidden="true">
                ${ABOUT_FREIGHT_CARDS.map((card) => marqueeCardMarkup(card, true)).join('')}
              </div>
            </div>
          </div>

          <div class="ct-container">
            <div class="ct-corridors-attribution">
              <span>Hover any card or use the button above to pause scrolling.</span>
              <span>Photography: Wikimedia Commons (CC-licensed real freight operations)</span>
            </div>
          </div>
        </section>

        <!-- Compact Proof & Clear Next Steps -->
        <section id="next-steps" class="ct-section" aria-labelledby="ct-next-heading">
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
          <div class="ct-drawer-head ct-drawer-head-forest">
            <div class="ct-drawer-head-info">
              <span class="ct-drawer-icon" aria-hidden="true">${icon('shieldCheck', 19)}</span>
              <div>
                <span class="ct-drawer-kicker">SHA-256 Integrity Check</span>
                <h2 id="ct-verify-title" class="ct-drawer-title">Verify Report Authenticity</h2>
              </div>
            </div>
            <button type="button" id="ct-close-verify" aria-label="Close verification drawer" class="ct-close-btn">${icon('x', 18)}</button>
          </div>
          <div class="ct-drawer-body">
            <div class="ct-drawer-card">
              <h4 class="ct-drawer-card-title">Enter Document Fingerprint</h4>
              <p class="ct-drawer-card-text">
                Paste the 12-character short seal or full 64-character SHA-256 hex digest printed on any CarbonTrack disclosure PDF to confirm it has not been altered.
              </p>
              <form id="ct-verify-form" class="ct-verify-form">
                <label for="ct-verify-hash-input" class="ct-field-label">SHA-256 hash or short seal</label>
                <input id="ct-verify-hash-input" type="text" placeholder="e.g. a1b2c3d4e5f6 or full 64-char hex" class="ct-verify-input" autocomplete="off" spellcheck="false" />
                <button type="submit" id="ct-verify-submit-btn" class="ct-btn ct-btn-primary" style="width: 100%; height: 44px;">
                  ${icon('shieldCheck', 16)}
                  <span>Verify Fingerprint</span>
                </button>
              </form>
              <div id="ct-verify-result" style="margin-top: 14px;" aria-live="polite"></div>
            </div>

            <div class="ct-drawer-card">
              <h4 class="ct-drawer-card-title">What Each Seal Confirms</h4>
              <ul class="ct-drawer-checklist">
                <li>
                  <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
                  <div><strong>Ledger integrity</strong> — Confirms shipment weights, distances, and totals match the sealed snapshot.</div>
                </li>
                <li>
                  <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
                  <div><strong>Factor provenance</strong> — Records the exact GLEC v3 / ISO 14083 factor version and ±12% band used.</div>
                </li>
                <li>
                  <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
                  <div><strong>AI vs. manual mix</strong> — Preserves how much of the report originated from carrier receipts vs. manual entry.</div>
                </li>
              </ul>
            </div>

            <div class="ct-drawer-note">
              <span>No account required to verify a report seal. Have a supplier PDF ready? Paste its footer hash above.</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. Methodology Slide-Over Drawer -->
      <div id="ct-meth-drawer" class="ct-drawer-backdrop is-hidden" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="ct-meth-title">
        <div class="ct-drawer-panel">
          <div class="ct-sheet-handle" data-sheet-close="meth" aria-hidden="true"><span class="ct-sheet-handle-bar"></span></div>
          <div class="ct-drawer-head ct-drawer-head-forest">
            <div class="ct-drawer-head-info">
              <span class="ct-drawer-icon" aria-hidden="true">${icon('book', 19)}</span>
              <div>
                <span class="ct-drawer-kicker">GLEC v3.0 · ISO 14083</span>
                <h2 id="ct-meth-title" class="ct-drawer-title">How We Calculate Emissions</h2>
              </div>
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
          <div class="ct-drawer-head ct-drawer-head-forest">
            <div class="ct-drawer-head-info">
              <span class="ct-drawer-icon" aria-hidden="true">${icon('leaf', 19)}</span>
              <div>
                <span class="ct-drawer-kicker">About CarbonTrack</span>
                <h2 id="ct-about-title" class="ct-drawer-title">Built for Supply Chain Reality</h2>
              </div>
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
          <div class="ct-modal-head">
            <div>
              <span class="ct-drawer-kicker">Preview Disclosure Certificate</span>
              <h2 id="ct-sample-title" class="ct-modal-title">Sample Scope 3 Freight Report</h2>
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
        <div class="ct-modal ct-signin-modal">
          <div class="ct-signin-accent-bar" aria-hidden="true"></div>
          <div class="ct-signin-head">
            <div class="ct-signin-brand-row">
              <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 16)}</span>
              <div>
                <h2 id="ct-signin-title" class="ct-modal-title">Sign in to CarbonTrack</h2>
                <p class="ct-modal-sub">Access your Scope 3 freight workspace &amp; sealed reports.</p>
              </div>
            </div>
            <button type="button" id="ct-close-signin" aria-label="Close portal dialog" class="ct-close-btn">${icon('x', 18)}</button>
          </div>
          <form id="ct-login-form" class="ct-signin-form">
            <label class="ct-signin-field">
              <span>Work Email</span>
              <input type="email" name="email" placeholder="name@company.com" required autocomplete="email" class="ct-hero-input" />
            </label>
            <label class="ct-signin-field">
              <span>Password</span>
              <input type="password" name="password" placeholder="Enter your password" required autocomplete="current-password" class="ct-hero-input" />
            </label>
            <p id="ct-login-err" role="alert" class="ct-signin-err" style="display: none;"></p>
            <button type="submit" class="ct-btn ct-btn-primary ct-signin-submit">
              <span>Enter Workspace</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <div class="ct-signin-footer">
            <span>New to CarbonTrack?</span>
            <button type="button" data-nav="register" class="ct-signin-link">Create account →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const rootLandingEl = container.querySelector('#top');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Official "Green Corridor Dawn" Opening Sequence (~4.8s + 0.9s Horizon Shutter Reveal)
  // Echoes the hero's sunrise sky, deep forest green earth, living highway corridor & India Gate skyline.
  if (shouldShowIntro && !document.getElementById('ct-intro-splash')) {
    const introSplashEl = document.createElement('div');
    introSplashEl.id = 'ct-intro-splash';
    introSplashEl.className = 'ct-intro-splash';
    introSplashEl.setAttribute('role', 'presentation');
    introSplashEl.innerHTML = `
      <!-- Deep Forest Dawn Backdrop + Soft Sunrise Glow -->
      <div class="ct-intro-sky" aria-hidden="true">
        <div class="ct-intro-sunrise"></div>
        <div class="ct-intro-grid-overlay"></div>
      </div>

      <!-- Subtle Top Official Institutional Line -->
      <div class="ct-intro-topbar" aria-hidden="true">
        <span>CarbonTrack · India</span>
        <span>GLEC v3 · ISO 14083</span>
      </div>

      <!-- Background-Matched Horizon, Freight Highway Arc & India Gate Skyline -->
      <svg class="ct-intro-horizon-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="ct-dawn-road" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#86EFAC" stop-opacity="0" />
            <stop offset="30%" stop-color="#86EFAC" stop-opacity="0.55" />
            <stop offset="68%" stop-color="#ECFDF5" stop-opacity="0.92" />
            <stop offset="100%" stop-color="#86EFAC" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="ct-dawn-leaf" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#34D399" stop-opacity="0.06" />
            <stop offset="100%" stop-color="#A7F3D0" stop-opacity="0.18" />
          </linearGradient>
        </defs>

        <!-- Sweeping Botanical Leaf Silhouette echoing Hero Right Sky -->
        <path
          class="ct-intro-sky-leaf"
          d="M 1020 580 C 1045 340, 1215 160, 1465 110 C 1425 360, 1255 540, 1020 580 Z"
        />
        <path
          class="ct-intro-sky-leaf-vein"
          d="M 1020 580 C 1160 440, 1300 285, 1455 128"
        />

        <!-- Distant Rolling Hills / Agricultural Horizon -->
        <path class="ct-intro-hill is-far" d="M -20 755 C 210 680, 420 735, 650 695 C 880 655, 1120 730, 1460 672 L 1460 920 L -20 920 Z" />
        <path class="ct-intro-hill is-near" d="M -20 806 C 260 762, 540 818, 860 778 C 1120 746, 1310 788, 1460 760 L 1460 920 L -20 920 Z" />

        <!-- Subtle India Gate & Skyline Linework Along the Right Horizon -->
        <g class="ct-intro-skyline" stroke="#86EFAC" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M 980 818 V 778 H 1002 V 818" />
          <path d="M 1010 818 V 760 H 1036 V 818" />
          <path d="M 1044 818 V 738 H 1072 V 818" />
          <!-- India Gate -->
          <path d="M 1094 818 V 714 H 1192 V 818" stroke-opacity="0.92" stroke-width="1.6" />
          <path d="M 1084 714 H 1202" stroke-opacity="0.92" stroke-width="1.6" />
          <path d="M 1102 714 V 700 H 1184 V 714" stroke-opacity="0.88" />
          <path d="M 1114 700 V 692 H 1172 V 700" stroke-opacity="0.85" />
          <path d="M 1124 692 C 1134 682, 1152 682, 1162 692" stroke-opacity="0.85" />
          <path d="M 1122 818 V 766 C 1122 748, 1164 748, 1164 766 V 818" stroke-opacity="0.95" stroke-width="1.7" />
          <!-- Right towers -->
          <path d="M 1212 818 V 752 H 1240 V 818" />
          <path d="M 1248 818 V 728 H 1278 V 818" />
          <path d="M 1263 728 V 708" />
          <path d="M 1286 818 V 764 H 1316 V 818" />
          <path d="M 1324 818 V 742 H 1352 V 818" />
        </g>

        <!-- Clean Highway Corridor Curve & Luminous Freight Node -->
        <path
          id="ct-dawn-corridor-path"
          class="ct-intro-corridor-path"
          d="M -40 842 C 260 778, 560 830, 880 792 C 1120 764, 1300 798, 1480 768"
        />
        <circle class="ct-intro-transit-node" r="4.5">
          <animateMotion dur="2.6s" begin="0.35s" fill="freeze" path="M -40 842 C 260 778, 560 830, 880 792 C 1120 764, 1300 798, 1480 768" />
        </circle>
        <circle class="ct-intro-transit-halo" r="14">
          <animateMotion dur="2.6s" begin="0.35s" fill="freeze" path="M -40 842 C 260 778, 560 830, 880 792 C 1120 764, 1300 798, 1480 768" />
        </circle>

        <line x1="0" y1="818" x2="1440" y2="818" stroke="rgba(134, 239, 172, 0.22)" stroke-width="1" />
      </svg>

      <!-- Official Centered Brand Lockup -->
      <div class="ct-intro-stage">
        <div class="ct-intro-emblem" aria-hidden="true">
          <svg class="ct-intro-compass-svg" viewBox="0 0 180 180">
            <circle class="ct-intro-arc-outer" cx="90" cy="90" r="82" />
            <circle class="ct-intro-arc-track" cx="90" cy="90" r="64" />
            <circle class="ct-intro-arc-fill" cx="90" cy="90" r="64" />
          </svg>
          <div class="ct-intro-logo-tile">
            ${icon('leaf', 38)}
          </div>
        </div>

        <div class="ct-intro-wordmask">
          <div class="ct-intro-wordmark" aria-label="CarbonTrack">
            <span class="ct-intro-wm-part">Carbon</span><span class="ct-intro-wm-part is-accent">Track</span>
          </div>
        </div>

        <div class="ct-intro-rule" aria-hidden="true"></div>

        <p class="ct-intro-subtitle">India’s Carbon Intelligence Platform</p>

        <div class="ct-intro-progress-wrap" aria-hidden="true">
          <div class="ct-intro-progress">
            <div class="ct-intro-progress-bar"></div>
          </div>
          <div id="ct-intro-caption" class="ct-intro-caption">Connecting Indian freight corridors…</div>
        </div>
      </div>

      <button type="button" id="ct-intro-skip" class="ct-intro-skip">Skip intro</button>
    `;
    document.body.appendChild(introSplashEl);
    try {
      introSplashEl.querySelector('.ct-intro-horizon-svg')?.setCurrentTime?.(0);
    } catch {
      // Ignore if SVG timeline reset is unavailable
    }

    let dismissed = false;
    const timers = [];
    const captionEl = introSplashEl.querySelector('#ct-intro-caption');

    const setCaption = (txt) => {
      if (!captionEl) return;
      captionEl.style.opacity = '0';
      const t = window.setTimeout(() => {
        if (!dismissed && captionEl) {
          captionEl.textContent = txt;
          captionEl.style.opacity = '1';
        }
      }, 200);
      timers.push(t);
    };

    const onIntroEsc = (e) => {
      if (e.key === 'Escape') dismissIntro();
    };
    const dismissIntro = () => {
      if (dismissed) return;
      dismissed = true;
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('keydown', onIntroEsc);
      introSplashEl.classList.add('is-leaving');
      window.setTimeout(() => introSplashEl.remove(), 920);
    };

    timers.push(window.setTimeout(() => setCaption('Calibrating GLEC v3 emission factors…'), 1550));
    timers.push(window.setTimeout(() => setCaption('Scope 3 Ledger · Ready'), 3100));
    timers.push(window.setTimeout(dismissIntro, 4700));

    introSplashEl.querySelector('#ct-intro-skip')?.addEventListener('click', dismissIntro);
    window.addEventListener('keydown', onIntroEsc);
  }

  // Freight Coverage Marquee Pause/Play Toggle
  const marqueeShellEl = container.querySelector('#ct-marquee-shell');
  const marqueeToggleBtn = container.querySelector('#ct-marquee-toggle');
  let isMarqueePaused = false;
  marqueeToggleBtn?.addEventListener('click', () => {
    isMarqueePaused = !isMarqueePaused;
    marqueeShellEl?.classList.toggle('is-paused', isMarqueePaused);
    marqueeToggleBtn.setAttribute('aria-pressed', String(isMarqueePaused));
    marqueeToggleBtn.setAttribute(
      'aria-label',
      isMarqueePaused ? 'Resume freight gallery scrolling' : 'Pause freight gallery scrolling'
    );
    marqueeToggleBtn.textContent = isMarqueePaused ? 'Resume motion' : 'Pause motion';
  });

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

  // Hero Primary Workspace CTA ("Join Us" / Open Dashboard)
  container.querySelector('#ct-hero-workspace-btn')?.addEventListener('click', () => {
    navigate(isAuthenticated ? 'dashboard' : 'register');
  });

  // Hero Rotating Second-Line Headline ("greener tomorrow." → related phrases)
  const rotatingPhraseEl = container.querySelector('#ct-hero-rotating-phrase');
  if (rotatingPhraseEl && !reducedMotion) {
    let phraseIdx = 0;
    const phraseInterval = window.setInterval(() => {
      if (!container.isConnected) {
        window.clearInterval(phraseInterval);
        return;
      }
      rotatingPhraseEl.classList.add('is-swapping-out');
      window.setTimeout(() => {
        if (!container.isConnected) return;
        phraseIdx = (phraseIdx + 1) % HERO_ROTATING_PHRASES.length;
        rotatingPhraseEl.textContent = HERO_ROTATING_PHRASES[phraseIdx];
        rotatingPhraseEl.classList.remove('is-swapping-out');
        rotatingPhraseEl.classList.add('is-swapping-in');
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            rotatingPhraseEl.classList.remove('is-swapping-in');
          });
        });
      }, 420);
    }, 3600);
  }

  // Hero Learn More smooth scroll
  container.querySelector('#ct-hero-learn-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    container.querySelector('#workflow')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });

  // Hero Stats Info Popovers (accessible toggle + outside-click + Escape)
  const statPopovers = [
    {
      btn: container.querySelector('#ct-stat-info-co2'),
      pop: container.querySelector('#ct-popover-co2'),
    },
    {
      btn: container.querySelector('#ct-stat-info-shipments'),
      pop: container.querySelector('#ct-popover-shipments'),
    },
  ];
  const closeAllStatPopovers = () => {
    statPopovers.forEach(({ btn, pop }) => {
      btn?.setAttribute('aria-expanded', 'false');
      if (pop) pop.hidden = true;
    });
  };
  statPopovers.forEach(({ btn, pop }) => {
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = Boolean(pop?.hidden);
      closeAllStatPopovers();
      if (willOpen && pop) {
        pop.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
  container.querySelector('#ct-pop-open-meth')?.addEventListener('click', () => {
    closeAllStatPopovers();
    openMethDrawer('factors');
  });
  document.addEventListener('click', (e) => {
    if (!container.isConnected) return;
    if (!(e.target instanceof Element) || !e.target.closest('.ct-hero-stat')) {
      closeAllStatPopovers();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && container.isConnected) closeAllStatPopovers();
  });

  // Smooth count-up on hero stats card (respects reduced motion)
  const co2StatEl = container.querySelector('#ct-hero-stat-co2');
  const shipStatEl = container.querySelector('#ct-hero-stat-shipments');
  if (!reducedMotion && (co2StatEl || shipStatEl)) {
    const startTs = performance.now();
    const dur = 1100;
    const stepStats = (now) => {
      if (!container.isConnected) return;
      const p = Math.min(1, (now - startTs) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      if (co2StatEl) {
        co2StatEl.innerHTML = `${(482.41 * eased).toFixed(2)} <span>tCO<sub>2</sub>e</span>`;
      }
      if (shipStatEl) {
        shipStatEl.textContent = Math.round(12530 * eased).toLocaleString('en-US');
      }
      if (p < 1) window.requestAnimationFrame(stepStats);
    };
    window.requestAnimationFrame(stepStats);
  }

  // Hero Bottom Feature Strip Actions
  container.querySelector('#ct-feat-calc')?.addEventListener('click', () => {
    container.querySelector('#estimator')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });
  container.querySelector('#ct-feat-verify')?.addEventListener('click', () => openVerifyDrawer());
  container.querySelector('#ct-feat-climate')?.addEventListener('click', () => openMethDrawer('factors'));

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

  ['#ct-open-verify', '#ct-mobile-verify', '#ct-next-verify', '#ct-footer-verify', '#ct-footer-verify-btn'].forEach(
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

    const factorTableHtml =
      current.id === 'factors'
        ? `
        <div class="ct-drawer-card">
          <h4 class="ct-drawer-card-title">Published Mode Intensity Factors (WTW)</h4>
          <table class="ct-factor-table">
            <thead>
              <tr>
                <th>Freight Mode</th>
                <th style="text-align: right;">kg CO₂e / t·km</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Sea Freight (Container)</td><td class="ct-tabular" style="text-align: right;">0.016</td></tr>
              <tr><td>Rail Freight (Intermodal)</td><td class="ct-tabular" style="text-align: right;">0.030</td></tr>
              <tr><td>Heavy Truck (Road)</td><td class="ct-tabular" style="text-align: right;">0.080</td></tr>
              <tr><td>Air Freight (Express)</td><td class="ct-tabular" style="text-align: right;">0.600</td></tr>
            </tbody>
          </table>
        </div>
      `
        : '';

    methBodyEl.innerHTML =
      current.blocks
        .map(
          (b) => `
      <div class="ct-drawer-card">
        <h4 class="ct-drawer-card-title">${b.title}</h4>
        <p class="ct-drawer-card-text">${b.body}</p>
        ${b.formula ? `<div class="ct-formula-box">${b.formula}</div>` : ''}
      </div>
    `
        )
        .join('') + factorTableHtml;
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
      { id: 'mission', label: '01 Mission & Standards' },
      { id: 'corridors', label: '02 Freight Modes' },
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
        <div class="ct-drawer-card">
          <h4 class="ct-drawer-card-title">Why CarbonTrack Exists</h4>
          <p class="ct-drawer-card-text">Scope 3 transport emissions account for a major share of supply chain footprints. CarbonTrack replaces error-prone spreadsheets with clean, traceable GLEC v3 disclosures built directly from carrier bills.</p>
        </div>
        <div class="ct-drawer-stats-grid">
          <div class="ct-drawer-mini-stat">
            <strong>6</strong>
            <span>Freight modes covered</span>
          </div>
          <div class="ct-drawer-mini-stat">
            <strong>±12%</strong>
            <span>GLEC uncertainty range</span>
          </div>
          <div class="ct-drawer-mini-stat">
            <strong>SHA-256</strong>
            <span>Cryptographic seal</span>
          </div>
        </div>
        <div class="ct-drawer-card">
          <h4 class="ct-drawer-card-title">Core Principles</h4>
          <ul class="ct-drawer-checklist">
            <li>
              <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
              <div><strong>Transparent methodology</strong> — Every calculation documents the exact factor version and source standard.</div>
            </li>
            <li>
              <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
              <div><strong>Honest data provenance</strong> — Preserves uploaded receipt extractions alongside manual shipment logs.</div>
            </li>
            <li>
              <span class="ct-check-dot" aria-hidden="true">${icon('check', 12)}</span>
              <div><strong>Zero-friction verification</strong> — Reviewers verify document fingerprints directly without needing an account.</div>
            </li>
          </ul>
        </div>
        <div class="ct-drawer-card">
          <h4 class="ct-drawer-card-title">Support &amp; Onboarding</h4>
          <p class="ct-drawer-card-text">Need help formatting carrier manifests or configuring your workspace? Email <a href="mailto:support@carbontrack.io" style="color:var(--ct-forest);font-weight:600;text-decoration:underline;">support@carbontrack.io</a> or browse the <button type="button" id="ct-about-dir-link" style="background:none;border:none;padding:0;color:var(--ct-forest);font-weight:600;text-decoration:underline;cursor:pointer;">Public Supplier Directory</button>.</p>
        </div>
      `;
      aboutBodyEl.querySelector('#ct-about-dir-link')?.addEventListener('click', () => {
        closeAboutDrawer();
        navigate('directory');
      });
    }
  }

  const closeAboutDrawer = () => closeDialog(aboutDrawer);
  function openAboutDrawer(tabId = 'mission') {
    activeAboutTab = tabId;
    renderAboutDrawer();
    openDialog(aboutDrawer, container.querySelector('#ct-close-about'));
  }

  container.querySelector('#ct-open-about')?.addEventListener('click', () => openAboutDrawer('mission'));
  container.querySelector('#ct-mobile-about')?.addEventListener('click', () => openAboutDrawer('mission'));
  container.querySelector('#ct-footer-about')?.addEventListener('click', () => openAboutDrawer('mission'));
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

  // Smooth bidirectional scroll fade-in / slow fade-out choreography for sections after the hero
  const heroContentEl = container.querySelector('#hero-sec .ct-hero-content');
  const scrollSections = Array.from(
    container.querySelectorAll('#proof, #workflow, #estimator, #accuracy, #corridors, #next-steps')
  );
  const scrollRevealItems = Array.from(
    container.querySelectorAll(
      '.ct-proof-metric-cell, .ct-reliability-item, .ct-step-tab, .ct-transparency-cell, .ct-proof-panel, .ct-actions-panel'
    )
  );

  if (!reducedMotion) {
    scrollSections.forEach((sec) => sec.classList.add('ct-scroll-fx'));
    scrollRevealItems.forEach((el, idx) => {
      el.classList.add('ct-scroll-item');
      el.style.setProperty('--ct-stagger', `${(idx % 4) * 65}ms`);
    });

    if ('IntersectionObserver' in window) {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-inview');
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
      );
      scrollRevealItems.forEach((el) => revealObserver.observe(el));
    } else {
      scrollRevealItems.forEach((el) => el.classList.add('is-inview'));
    }
  }

  let scrollTicking = false;
  const applyScrollChoreography = () => {
    scrollTicking = false;
    if (!container.isConnected) return;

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

    if (reducedMotion) return;

    const vh = window.innerHeight || 800;

    // Gentle fade & lift on hero content as user scrolls past it
    if (heroContentEl) {
      const heroProgress = Math.min(1, Math.max(0, window.scrollY / (vh * 0.72)));
      const heroOpacity = 1 - heroProgress * 0.82;
      const heroLift = heroProgress * -28;
      const heroScale = 1 - heroProgress * 0.025;
      heroContentEl.style.opacity = heroOpacity.toFixed(3);
      heroContentEl.style.transform = `translate3d(0, ${heroLift.toFixed(1)}px, 0) scale(${heroScale.toFixed(4)})`;
    }

    // Slow fade-in entering from bottom & slow fade-out scrolling past top for every section after hero
    scrollSections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      let opacity = 1;
      let shiftY = 0;
      let scale = 1;

      // Entering from bottom viewport edge
      if (rect.top > vh * 0.62) {
        const enterT = Math.min(1, Math.max(0, (rect.top - vh * 0.62) / (vh * 0.48)));
        const eased = enterT * enterT * (3 - 2 * enterT);
        opacity = 1 - eased * 0.76;
        shiftY = eased * 28;
        scale = 1 - eased * 0.014;
      }
      // Slowly fading out as section scrolls upward past the top edge
      else if (rect.bottom < vh * 0.42) {
        const exitT = Math.min(1, Math.max(0, (vh * 0.42 - rect.bottom) / (vh * 0.44)));
        const eased = exitT * exitT * (3 - 2 * exitT);
        opacity = 1 - eased * 0.72;
        shiftY = eased * -18;
        scale = 1 - eased * 0.015;
      }

      sec.style.opacity = opacity.toFixed(3);
      sec.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    });
  };

  const onWindowScroll = () => {
    if (!container.isConnected) {
      window.removeEventListener('scroll', onWindowScroll);
      return;
    }
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(applyScrollChoreography);
    }
  };
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  applyScrollChoreography();
}

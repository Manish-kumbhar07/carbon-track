import {
  calculateCo2eKg,
  calculateUncertaintyRange,
  GLEC_FACTORS,
} from '../emissions.js';
import { getState, login, navigate, openVerification } from '../store.js';
import { bindSiteFooter, esc, renderSiteFooterHtml } from '../ui.js';

const HERO_CORRIDOR_IMG = '/src/assets/images/hero_logistics_corridor_1797518461324.jpg';
const TRUCK_HIGHWAY_IMG = '/src/assets/images/freight_truck_highway_1797518459008.jpg';
const MARITIME_PORT_IMG = '/src/assets/images/maritime_port_containers_1797518461562.jpg';

const WORKFLOW_STAGES = [
  {
    id: 'ingest',
    step: '01',
    label: 'Freight Bill Extraction',
    title: 'Convert carrier invoices and bills of lading into structured ledger entries',
    description:
      'Upload PDF freight bills or weighbridge slips directly from your dispatch desk. CarbonTrack parses supplier identity, net tonnage, origin-to-destination hubs, and spend, then pauses for mandatory operator sign-off before committing any record.',
    meta: 'Document Provenance · Operator Verified',
    docHeader: 'Freight Bill Inspection Summary',
    docSub: 'Invoice Ref: delux_invoice_dec14.pdf',
    rows: [
      { k: 'Carrier / Supplier', v: 'Delux Furniture Logistics' },
      { k: 'Origin → Destination', v: 'Bhiwandi Hub → Mumbai Warehouse' },
      { k: 'Verified Distance', v: '35 km (OSRM Road Corridor)' },
      { k: 'Cargo Mass & Spend', v: '2.0 metric tons · ₹1,500' },
      { k: 'Vehicle Classification', v: 'Heavy Truck (GLEC Road WTW)' },
    ],
    summaryLabel: 'Ledger Tag',
    summaryValue: 'AI-Extracted (Confirmed)',
    cta: 'Open Receipt Ingestion',
  },
  {
    id: 'compute',
    step: '02',
    label: 'Activity-Based Accounting',
    title: 'Deterministic Scope 3 Category 4 & 9 math built on GLEC v3',
    description:
      'Instead of rough spend-based estimates, CarbonTrack applies exact well-to-wheel emission factors under GLEC Framework v3 and ISO 14083. Every calculation displays its full equation and ±12% reporting interval for buyer scrutiny.',
    meta: 'GLEC Framework v3 · ISO 14083 Aligned',
    docHeader: 'Deterministic Carbon Statement',
    docSub: 'Methodology Spec: GLEC_v3_2026.1',
    rows: [
      { k: 'Activity Formula', v: 'Weight (t) × Distance (km) × Factor' },
      { k: 'Applied Equation', v: '2.0 t × 35 km × 0.080 kg/t·km' },
      { k: 'Point Footprint', v: '5.6 kg CO₂e (Well-to-Wheel)' },
      { k: 'Uncertainty Margin', v: '±12% (4.9 – 6.3 kg CO₂e)' },
      { k: 'Rail Alternative Delta', v: '1.2 kg CO₂e (−78.6% emissions)' },
    ],
    summaryLabel: 'Audit Standard',
    summaryValue: 'ISO 14083 Methodology',
    cta: 'Review Methodology & Factors',
  },
  {
    id: 'prove',
    step: '03',
    label: 'Cryptographic Buyer Proof',
    title: 'Issue tamper-evident PDF disclosures enterprise buyers verify in seconds',
    description:
      'Seal any reporting period into a clean, procurement-ready PDF stamped with a SHA-256 hash and AI-vs-manual provenance ratio. Enterprise sourcing teams verify document integrity publicly without needing an account.',
    meta: 'SHA-256 Integrity Ledger · Public Check',
    docHeader: 'Verification Certificate Record',
    docSub: 'Anchor Shipment: SHP-2026-1042',
    rows: [
      { k: 'Reporting Entity', v: 'Raw Furniture Manufacture' },
      { k: 'Factor Revision', v: 'GLEC_v3_2026.1' },
      { k: 'Provenance Mix', v: '72% AI-Extracted · 28% Manual' },
      { k: 'SHA-256 Fingerprint', v: 'e3b0c44298fc1c14...9b72a4f8d1' },
      { k: 'Tamper Check Status', v: 'Integrity Confirmed' },
    ],
    summaryLabel: 'Buyer Access',
    summaryValue: 'One-Click Public Verify',
    cta: 'Verify a Sample Document',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Are CarbonTrack disclosures a substitute for a third-party ISO audit?',
    a: 'No. CarbonTrack generates traceable Scope 3 Category 4 and Category 9 emissions reports calculated with GLEC Framework v3 and ISO 14083 factors, sealed with SHA-256 hashes. Every report explicitly clarifies that it is a traceable supplier disclosure rather than a third-party assurance audit.',
  },
  {
    q: 'Why do all CarbonTrack figures include a ±12% uncertainty band?',
    a: 'Freight transport emissions vary with vehicle load utilization, empty return legs, and regional fuel blends. Publishing an explicit ±12% uncertainty band gives enterprise procurement teams realistic upper and lower accounting bounds instead of false precision.',
  },
  {
    q: 'How do you prevent AI extraction errors from entering buyer reports?',
    a: 'Document parsing extracts structured fields—carrier, date, cargo mass, route hubs, and freight cost—strictly as a draft. Operators must review and confirm every extracted parameter before saving, and every shipment preserves its AI-Extracted or Manual provenance record.',
  },
  {
    q: 'How is the peer-relative sustainability score calculated for suppliers?',
    a: 'Suppliers are benchmarked strictly within their industry cohort (such as Furniture & Wood or Automotive Components) over a trailing 90-day window using Total kg CO₂e divided by Total Metric Tons Shipped.',
  },
];

export function renderLandingPage(container) {
  const { isAuthenticated } = getState();
  let activeStageIdx = 0;
  let simWeight = 4.5;
  let simDistance = 320;
  let simVehicle = 'Heavy Truck';
  let openFaqIdx = 0;

  container.innerHTML = `
    <div class="min-h-screen flex flex-col bg-[#F7F8F7] text-[#0B0F0E]">
      <!-- 3-Zone Top Bar Contract (Obsidian Glass Header) -->
      <header class="bg-[#0B0F0E]/95 backdrop-blur-md border-b border-white/10 text-white sticky top-0 z-30">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button type="button" data-nav="landing" class="flex items-center gap-2.5 shrink-0 cursor-pointer whitespace-nowrap">
            <span class="w-7 h-7 rounded bg-[#10B981] text-[#042419] flex items-center justify-center">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">eco</span>
            </span>
            <span class="font-headline text-title-lg tracking-tight text-white whitespace-nowrap">CarbonTrack</span>
          </button>

          <nav class="hidden md:flex items-center gap-7" aria-label="Primary">
            <a href="#capabilities" class="text-[13px] font-medium text-white/70 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0">Platform</a>
            <a href="#calculator" class="text-[13px] font-medium text-white/70 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0">Calculator</a>
            <button type="button" data-nav="methodology" class="text-[13px] font-medium text-white/70 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">Methodology</button>
            <button type="button" data-verify class="text-[13px] font-medium text-white/70 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">Verification</button>
            <button type="button" data-nav="directory" class="text-[13px] font-medium text-white/70 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">Directory</button>
          </nav>

          <div class="flex items-center shrink-0">
            <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'register'}" class="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#34D399] text-[#042419] text-[13px] font-semibold hover:bg-[#4ADE80] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer">
              ${isAuthenticated ? 'Open Workspace' : 'Get Started Free'}
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1">
        <!-- Hero Section (Obsidian Canvas + Emerald Accent + Sign-In Card) -->
        <section class="relative overflow-hidden bg-[#0B0F0E] text-white border-b border-white/10">
          <!-- Subtle opening SVG corridor trajectory -->
          <div class="pointer-events-none absolute inset-0 overflow-hidden opacity-45" aria-hidden="true">
            <svg viewBox="0 0 1440 580" class="w-full h-full object-cover" preserveAspectRatio="none">
              <defs>
                <linearGradient id="ctObsidianLine" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#34D399" stop-opacity="0.04"/>
                  <stop offset="50%" stop-color="#34D399" stop-opacity="0.32"/>
                  <stop offset="100%" stop-color="#34D399" stop-opacity="0.06"/>
                </linearGradient>
              </defs>
              <path d="M-40 460 C 260 420, 460 240, 760 260 C 1040 280, 1220 120, 1490 140" fill="none" stroke="url(#ctObsidianLine)" stroke-width="2" class="animate-route-draw"/>
              <path d="M-40 460 C 260 420, 460 240, 760 260 C 1040 280, 1220 120, 1490 140" fill="none" stroke="#34D399" stroke-opacity="0.28" stroke-width="1.25" class="animate-route-flow"/>
            </svg>
          </div>
          <div class="pointer-events-none absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#34D399] to-transparent animate-scan-sweep" aria-hidden="true"></div>

          <div class="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div class="lg:col-span-7 flex flex-col gap-6 pt-1">
                <div class="animate-hero-reveal flex flex-wrap items-center gap-2.5 text-[12px] font-mono text-white/60">
                  <span class="text-[#34D399] font-medium">Scope 3 Logistics Ledger</span>
                  <span aria-hidden="true">·</span>
                  <span>GLEC Framework v3</span>
                  <span aria-hidden="true">·</span>
                  <span>ISO 14083</span>
                </div>

                <h1 class="animate-hero-reveal delay-75 font-display text-[2.35rem] sm:text-[3.1rem] lg:text-[3.65rem] font-semibold leading-[1.06] tracking-[-0.028em] text-white text-balance max-w-2xl">
                  Audit-grade freight emissions for enterprise suppliers.
                </h1>

                <p class="animate-hero-reveal delay-150 font-body text-[16px] sm:text-[17px] leading-[1.65] text-white/75 max-w-xl text-pretty">
                  Enterprise buyers now expect primary Scope 3 Category 4 and Category 9 logistics disclosures across supplier tenders. CarbonTrack extracts freight bills, computes deterministic GLEC v3 emissions, and seals reports for buyer verification.
                </p>

                <div class="animate-hero-reveal delay-225 flex flex-wrap items-center gap-3.5 pt-1">
                  <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'register'}" class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#34D399] text-[#042419] text-[14px] font-semibold hover:bg-[#4ADE80] transition-colors duration-150 cursor-pointer whitespace-nowrap">
                    <span>${isAuthenticated ? 'Open Workspace' : 'Create Organization Account'}</span>
                    <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                  </button>
                  <button type="button" data-demo-login class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white/[0.06] border border-white/15 text-white text-[14px] font-medium hover:bg-white/[0.11] transition-colors duration-150 cursor-pointer whitespace-nowrap">
                    <span>Launch Demo Workspace</span>
                  </button>
                </div>

                <div class="animate-hero-reveal delay-300 mt-4 bg-[#121917] border border-white/10 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
                  <div class="p-4 sm:p-5 flex flex-col gap-1">
                    <span class="font-headline text-[22px] font-semibold text-[#34D399] tabular-nums">80%+</span>
                    <span class="text-[12.5px] leading-snug text-white/65">Of corporate carbon footprints reside in Scope 3 supply chains</span>
                  </div>
                  <div class="p-4 sm:p-5 flex flex-col gap-1">
                    <span class="font-headline text-[22px] font-semibold text-white tabular-nums">GLEC v3</span>
                    <span class="text-[12.5px] leading-snug text-white/65">Activity-based ISO 14083 factors across road, rail, sea, and air</span>
                  </div>
                  <div class="p-4 sm:p-5 flex flex-col gap-1">
                    <span class="font-headline text-[22px] font-semibold text-white tabular-nums">±12%</span>
                    <span class="text-[12.5px] leading-snug text-white/65">Explicit reporting uncertainty band published on every PDF</span>
                  </div>
                </div>
              </div>

              <!-- Sign In Panel -->
              <div class="lg:col-span-5 animate-card-rise delay-150">
                <div class="bg-[#121917] border border-white/12 rounded-2xl overflow-hidden">
                  <div class="px-6 py-4 bg-white/[0.03] border-b border-white/10 flex items-center justify-between">
                    <span class="text-[15px] font-semibold text-white">Organization Sign In</span>
                    <span class="font-mono text-[12px] text-white/55">Raw Furniture Demo</span>
                  </div>
                  <div class="p-6">
                    <form id="ct-login-form" class="flex flex-col gap-4">
                      <label class="flex flex-col gap-1.5">
                        <span class="text-[12.5px] font-medium text-white/80">Work Email</span>
                        <div class="relative flex items-center">
                          <span class="material-symbols-outlined text-white/45 text-[18px] absolute left-3.5 pointer-events-none" aria-hidden="true">mail</span>
                          <input type="email" name="email" value="ops@rawfurniture.in" placeholder="ops@rawfurniture.in" required class="w-full rounded-lg border border-white/15 bg-[#0B0F0E] pl-10 pr-3.5 py-2.5 text-[14px] text-white placeholder:text-white/35 focus:border-[#34D399] focus:outline-none"/>
                        </div>
                      </label>

                      <label class="flex flex-col gap-1.5">
                        <span class="text-[12.5px] font-medium text-white/80">Password</span>
                        <div class="relative flex items-center">
                          <span class="material-symbols-outlined text-white/45 text-[18px] absolute left-3.5 pointer-events-none" aria-hidden="true">lock</span>
                          <input type="password" name="password" value="••••••••••••" placeholder="Enter your password" required class="w-full rounded-lg border border-white/15 bg-[#0B0F0E] pl-10 pr-3.5 py-2.5 text-[14px] text-white placeholder:text-white/35 focus:border-[#34D399] focus:outline-none"/>
                        </div>
                      </label>

                      <p id="ct-login-err" role="alert" class="hidden text-[12.5px] text-red-200 bg-red-950/60 border border-red-800/60 px-3 py-2 rounded-lg"></p>

                      <button type="submit" class="w-full mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#34D399] text-[#042419] text-[14px] font-semibold hover:bg-[#4ADE80] transition-colors duration-150 cursor-pointer">
                        Sign In to Workspace
                      </button>
                    </form>

                    <div class="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-[13px]">
                      <span class="text-white/60">New supplier organization?</span>
                      <button type="button" data-nav="register" class="font-semibold text-[#34D399] hover:underline cursor-pointer">Register Account →</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Capabilities & Document Statement Inspector (Crisp Off-White Section) -->
        <section id="capabilities" class="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div class="max-w-2xl">
              <p class="text-[12.5px] font-semibold text-[#14532D] tracking-wide">Supplier Accounting Workflow</p>
              <h2 class="font-headline text-[28px] sm:text-[34px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#0B0F0E] mt-1.5 text-balance">
                Replace spend-based averages with shipment-level evidence
              </h2>
            </div>
            <button type="button" data-nav="methodology" class="text-[13.5px] font-semibold text-[#14532D] hover:underline self-start md:self-auto cursor-pointer whitespace-nowrap">
              Inspect GLEC v3 methodology →
            </button>
          </div>

          <div class="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
            <div id="ct-stage-tabs" class="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DCE2DE] border-b border-[#DCE2DE]" role="tablist" aria-label="Carbon accounting stages"></div>
            <div id="ct-stage-panel" class="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE2DE]"></div>
          </div>
        </section>

        <!-- Freight Corridor Proof & Intermodal Photography -->
        <section class="max-w-7xl mx-auto px-4 sm:px-6 pb-16 flex flex-col gap-6">
          <div class="relative rounded-2xl border border-[#DCE2DE] overflow-hidden bg-[#0B0F0E]">
            <img id="ct-hero-img" src="${HERO_CORRIDOR_IMG}" alt="Intermodal freight rail and commercial logistics corridor" referrerpolicy="no-referrer" class="w-full h-[320px] sm:h-[390px] object-cover"/>
            <div id="ct-hero-fallback" class="hidden w-full h-[320px] sm:h-[390px] bg-gradient-to-br from-[#0B0F0E] via-[#14532D] to-[#0B0F0E] flex items-center justify-center p-8">
              <div class="text-center text-white flex flex-col items-center gap-2">
                <span class="material-symbols-outlined text-[40px]">alt_route</span>
                <span class="font-title text-title-lg">Intermodal Freight Corridor Accounting</span>
              </div>
            </div>

            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-col justify-end p-6 sm:p-10">
              <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div class="max-w-xl">
                  <p class="text-[12.5px] font-medium text-[#34D399]">Multimodal Corridor Accounting</p>
                  <h2 class="font-headline text-[24px] sm:text-[30px] font-semibold leading-tight text-white mt-1.5 text-balance">
                    Turn carrier invoices and lane distances into verifiable procurement disclosures.
                  </h2>
                </div>
                <div class="grid grid-cols-3 gap-5 sm:gap-7 bg-[#0B0F0E]/85 backdrop-blur-sm border border-white/15 rounded-xl px-5 py-4 shrink-0">
                  <div>
                    <p class="text-[11.5px] text-white/60">Heavy Truck</p>
                    <p class="font-mono text-[15px] font-semibold text-white tabular-nums mt-0.5">0.080 <span class="text-[11px] font-normal text-white/60">kg/t·km</span></p>
                  </div>
                  <div>
                    <p class="text-[11.5px] text-white/60">Rail Freight</p>
                    <p class="font-mono text-[15px] font-semibold text-[#34D399] tabular-nums mt-0.5">0.017 <span class="text-[11px] font-normal text-white/60">kg/t·km</span></p>
                  </div>
                  <div>
                    <p class="text-[11.5px] text-white/60">Sea Freight</p>
                    <p class="font-mono text-[15px] font-semibold text-[#34D399] tabular-nums mt-0.5">0.011 <span class="text-[11px] font-normal text-white/60">kg/t·km</span></p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <article class="lg:col-span-7 relative rounded-2xl border border-[#DCE2DE] overflow-hidden bg-[#0B0F0E] min-h-[290px]">
              <img src="${TRUCK_HIGHWAY_IMG}" alt="Regional commercial truck transporting industrial freight" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full h-full object-cover min-h-[290px] max-h-[360px]"/>
              <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 sm:p-8 flex flex-col justify-end">
                <p class="text-[12px] font-mono text-[#34D399]">Road Routing · OSRM Corridor Graph</p>
                <h3 class="font-headline text-[20px] sm:text-[22px] font-semibold text-white mt-1">Verified hub-to-warehouse distances</h3>
                <p class="text-[13.5px] text-white/75 mt-1.5 max-w-lg">Every dispatch calculates road kilometers between origin and delivery facilities so SMEs report primary activity data.</p>
              </div>
            </article>

            <article class="lg:col-span-5 relative rounded-2xl border border-[#DCE2DE] overflow-hidden bg-[#0B0F0E] min-h-[290px]">
              <img src="${MARITIME_PORT_IMG}" alt="Container port terminal supporting intermodal freight transfers" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="w-full h-full object-cover min-h-[290px] max-h-[360px]"/>
              <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 sm:p-8 flex flex-col justify-end">
                <p class="text-[12px] font-mono text-[#34D399]">Mode Shift · Scenario Modeling</p>
                <h3 class="font-headline text-[20px] sm:text-[22px] font-semibold text-white mt-1">Cost per kg CO₂e avoided</h3>
                <p class="text-[13.5px] text-white/75 mt-1.5">Compare heavy road lanes directly against rail and maritime carriers before carrier contract renewal.</p>
              </div>
            </article>
          </div>
        </section>

        <!-- Interactive Scope 3 Freight Calculator (Light Editorial Frame + Obsidian Output Card) -->
        <section id="calculator" class="bg-white border-y border-[#DCE2DE] py-16">
          <div class="max-w-7xl mx-auto px-4 sm:px-6">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div class="lg:col-span-7 flex flex-col justify-between gap-6">
                <div>
                  <p class="text-[12.5px] font-semibold text-[#14532D] tracking-wide">Interactive Lane Estimator</p>
                  <h2 class="font-headline text-[28px] sm:text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[#0B0F0E] mt-1.5 text-balance">
                    Model shipment emissions and rail reduction potential
                  </h2>
                  <p class="text-[15px] leading-relaxed text-[#475569] mt-2 max-w-xl">
                    Adjust cargo mass, route kilometers, and vehicle class to preview deterministic GLEC v3 emissions and the ±12% reporting interval.
                  </p>
                </div>

                <div class="bg-[#F7F8F7] border border-[#DCE2DE] rounded-2xl p-6 flex flex-col gap-5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <label class="flex flex-col gap-2">
                      <div class="flex items-center justify-between">
                        <span class="text-[13px] font-semibold text-[#0B0F0E]">Cargo Mass</span>
                        <span id="ct-sim-weight-val" class="font-mono text-[13px] font-semibold text-[#14532D] tabular-nums">${simWeight.toFixed(1)} tons</span>
                      </div>
                      <input id="ct-sim-weight" type="range" min="0.5" max="25" step="0.5" value="${simWeight}" class="accent-[#14532D] cursor-pointer"/>
                    </label>

                    <label class="flex flex-col gap-2">
                      <div class="flex items-center justify-between">
                        <span class="text-[13px] font-semibold text-[#0B0F0E]">Route Distance</span>
                        <span id="ct-sim-dist-val" class="font-mono text-[13px] font-semibold text-[#14532D] tabular-nums">${simDistance} km</span>
                      </div>
                      <input id="ct-sim-dist" type="range" min="10" max="1500" step="10" value="${simDistance}" class="accent-[#14532D] cursor-pointer"/>
                    </label>
                  </div>

                  <div class="flex flex-col gap-2">
                    <span class="text-[13px] font-semibold text-[#0B0F0E]">Freight Mode (Well-to-Wheel Factor)</span>
                    <div id="ct-sim-modes" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>
                  </div>
                </div>
              </div>

              <div id="ct-sim-output" class="lg:col-span-5 bg-[#0B0F0E] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 border border-white/10"></div>
            </div>
          </div>
        </section>

        <!-- Proof & Procurement Directory -->
        <section class="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div class="bg-white border border-[#DCE2DE] rounded-2xl grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE2DE] overflow-hidden">
            <div class="lg:col-span-8 p-6 sm:p-10 flex flex-col justify-between gap-6">
              <p class="text-[12.5px] font-semibold text-[#14532D]">Verified Supplier Case Study · Furniture &amp; Wood Cohort</p>
              <blockquote class="font-headline text-[19px] sm:text-[22px] font-medium leading-[1.45] text-[#0B0F0E] text-pretty">
                “Moving 18% of regional timber freight from heavy diesel road carriers to rail cut our transport emissions intensity from 34.2 to 27.4 kg CO₂e per ton in a single quarter—and our retail buyer accepted the SHA-256 sealed PDF during tender qualification.”
              </blockquote>
              <div class="flex flex-wrap items-center gap-2.5 text-[13.5px] text-[#475569]">
                <span class="font-semibold text-[#0B0F0E]">Ananya Deshmukh</span>
                <span aria-hidden="true">·</span>
                <span>Operations Lead, Raw Furniture Manufacture (Mumbai)</span>
                <span aria-hidden="true">·</span>
                <span class="font-mono text-[#14532D] font-medium">85/100 Cohort Benchmark</span>
              </div>
            </div>

            <div class="lg:col-span-4 p-6 sm:p-10 bg-[#F7F8F7] flex flex-col justify-between gap-6">
              <div>
                <p class="text-[12.5px] font-semibold text-[#475569]">Enterprise Procurement</p>
                <h3 class="font-headline text-[20px] font-semibold text-[#0B0F0E] mt-1.5">Supplier Emissions Directory</h3>
                <p class="text-[14px] leading-relaxed text-[#475569] mt-2">
                  Evaluate participating SME suppliers by industry cohort, AI-verified invoice share, and trailing 90-day logistics intensity.
                </p>
              </div>
              <button type="button" data-nav="directory" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0B0F0E] hover:bg-[#F1F5F9] text-[13.5px] font-semibold transition-colors cursor-pointer">
                <span>Browse Supplier Directory</span>
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              </button>
            </div>
          </div>
        </section>

        <!-- FAQ Accordion -->
        <section class="bg-white border-t border-[#DCE2DE] py-16">
          <div class="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col gap-8">
            <div class="text-center max-w-xl mx-auto">
              <p class="text-[12.5px] font-semibold text-[#14532D]">Reporting Standards &amp; Methodology</p>
              <h2 class="font-headline text-[28px] sm:text-[32px] font-semibold text-[#0B0F0E] mt-1.5 text-balance">
                Questions procurement teams ask first
              </h2>
            </div>
            <div id="ct-faq-list" class="border border-[#DCE2DE] rounded-2xl divide-y divide-[#DCE2DE] bg-white overflow-hidden"></div>
          </div>
        </section>

        <!-- Conversion Band (Obsidian Anchor) -->
        <section class="bg-[#0B0F0E] text-white py-14 border-t border-white/10">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div class="max-w-xl">
              <p class="text-[12.5px] font-medium text-[#34D399]">Buyer-Ready Scope 3 Accounting</p>
              <h2 class="font-headline text-[26px] sm:text-[30px] font-semibold text-white mt-1.5 text-balance">
                Prepare verifiable freight emissions reports for your next enterprise tender.
              </h2>
            </div>
            <div class="flex flex-wrap items-center gap-3 shrink-0">
              <button type="button" data-nav="register" class="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#34D399] text-[#042419] text-[14px] font-semibold hover:bg-[#4ADE80] transition-colors cursor-pointer whitespace-nowrap">
                <span>Create Organization</span>
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </button>
              <button type="button" data-verify class="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/20 text-white text-[14px] font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap">
                <span>Verify Report Hash</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      ${renderSiteFooterHtml()}
    </div>
  `;

  // Image fallback
  const heroImg = container.querySelector('#ct-hero-img');
  const heroFallback = container.querySelector('#ct-hero-fallback');
  heroImg?.addEventListener('error', () => {
    heroImg.classList.add('hidden');
    heroFallback?.classList.remove('hidden');
  });

  // Navigation wiring
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  container.querySelectorAll('[data-verify]').forEach((el) => {
    el.addEventListener('click', () => openVerification());
  });
  container.querySelectorAll('[data-demo-login]').forEach((el) => {
    el.addEventListener('click', () => login('ops@rawfurniture.in'));
  });
  bindSiteFooter(container);

  // Sign-In Form Validation
  const loginForm = container.querySelector('#ct-login-form');
  const loginErr = container.querySelector('#ct-login-err');
  loginForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = loginForm.email.value;
    const password = loginForm.password.value;
    if (!email.trim() || !email.includes('@')) {
      loginErr.textContent = 'Enter a valid work email address.';
      loginErr.classList.remove('hidden');
      return;
    }
    if (!password || password.length < 4) {
      loginErr.textContent = 'Enter your workspace password.';
      loginErr.classList.remove('hidden');
      return;
    }
    loginErr.classList.add('hidden');
    login(email);
  });

  // Workflow Stage Inspector (Audit statement style — zero pseudo-code blocks)
  const stageTabs = container.querySelector('#ct-stage-tabs');
  const stagePanel = container.querySelector('#ct-stage-panel');

  function renderStage() {
    const active = WORKFLOW_STAGES[activeStageIdx];
    stageTabs.innerHTML = WORKFLOW_STAGES.map((stage, idx) => {
      const on = idx === activeStageIdx;
      return `
        <button type="button" role="tab" aria-selected="${on}" data-stage-idx="${idx}" class="p-5 sm:p-6 text-left flex items-center justify-between gap-4 transition-colors duration-150 cursor-pointer ${
          on ? 'bg-[#0B0F0E] text-white' : 'bg-white hover:bg-[#F7F8F7] text-[#0B0F0E]'
        }">
          <div class="flex items-center gap-3 min-w-0">
            <span class="font-mono text-[13px] font-semibold tabular-nums ${on ? 'text-[#34D399]' : 'text-[#475569]'}">${stage.step}.</span>
            <span class="text-[15px] font-semibold truncate">${esc(stage.label)}</span>
          </div>
          <span class="text-[12px] font-medium whitespace-nowrap ${on ? 'text-[#34D399]' : 'text-[#64748B]'}">${on ? 'Selected' : 'View'}</span>
        </button>
      `;
    }).join('');

    stagePanel.innerHTML = `
      <div class="animate-page-enter lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
        <div class="flex flex-col gap-3">
          <div class="text-[12.5px] font-medium text-[#14532D]">
            ${esc(active.step)}. ${esc(active.meta)}
          </div>
          <h3 class="font-headline text-[22px] sm:text-[24px] font-semibold leading-snug text-[#0B0F0E] text-balance">
            ${esc(active.title)}
          </h3>
          <p class="text-[15px] leading-relaxed text-[#475569] text-pretty">
            ${esc(active.description)}
          </p>
        </div>
        <div>
          <button type="button" id="ct-stage-cta" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B0F0E] text-white text-[13.5px] font-semibold hover:bg-[#1E2926] transition-colors cursor-pointer whitespace-nowrap">
            <span>${esc(active.cta)}</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>
      </div>

      <div class="lg:col-span-6 bg-[#F7F8F7] p-6 sm:p-10 flex flex-col justify-between gap-5">
        <div class="bg-white border border-[#DCE2DE] rounded-xl overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[#DCE2DE] flex items-center justify-between gap-3">
            <div>
              <p class="text-[13.5px] font-semibold text-[#0B0F0E]">${esc(active.docHeader)}</p>
              <p class="font-mono text-[11.5px] text-[#64748B]">${esc(active.docSub)}</p>
            </div>
            <span class="font-mono text-[11.5px] font-semibold text-[#14532D] whitespace-nowrap">${esc(active.summaryValue)}</span>
          </div>
          <dl class="divide-y divide-[#EEF1EF] px-5 text-[13px]">
            ${active.rows
              .map(
                (r) => `
              <div class="py-2.5 flex items-center justify-between gap-4">
                <dt class="text-[#64748B]">${esc(r.k)}</dt>
                <dd class="font-mono font-medium text-[#0B0F0E] text-right tabular-nums">${esc(r.v)}</dd>
              </div>
            `
              )
              .join('')}
          </dl>
        </div>
      </div>
    `;

    stagePanel.querySelector('#ct-stage-cta')?.addEventListener('click', () => {
      if (active.id === 'ingest') login('ops@rawfurniture.in');
      else if (active.id === 'compute') navigate('methodology');
      else openVerification();
    });
  }

  stageTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-stage-idx]');
    if (!btn) return;
    activeStageIdx = Number(btn.dataset.stageIdx);
    renderStage();
  });
  renderStage();

  // Live Estimator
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
          <button type="button" data-est-mode="${mode}" class="px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
            active
              ? 'bg-[#0B0F0E] text-white'
              : 'bg-white border border-[#DCE2DE] text-[#0B0F0E] hover:bg-[#F1F5F9]'
          }">
            <div class="text-[12.5px] font-semibold whitespace-nowrap">${mode}</div>
            <div class="font-mono text-[11.5px] tabular-nums ${active ? 'text-[#34D399]' : 'text-[#64748B]'}">${GLEC_FACTORS[mode]} kg/t·km</div>
          </button>
        `;
      })
      .join('');

    const co2 = calculateCo2eKg(simWeight, simDistance, simVehicle);
    const range = calculateUncertaintyRange(co2);
    const truckBaseline = calculateCo2eKg(simWeight, simDistance, 'Heavy Truck');
    const railCo2 = calculateCo2eKg(simWeight, simDistance, 'Rail Freight');
    const savingsVsTruck = Number((truckBaseline - co2).toFixed(1));
    const railSavingsPct =
      truckBaseline > 0 ? Math.round(((truckBaseline - railCo2) / truckBaseline) * 100) : 0;

    outputContainer.innerHTML = `
      <div class="flex items-center justify-between border-b border-white/10 pb-4">
        <span class="text-[12.5px] font-medium text-white/60">Deterministic Output</span>
        <span class="font-mono text-[12px] text-[#34D399]">±12% Margin</span>
      </div>
      <div class="flex flex-col gap-1.5">
        <span class="text-[13px] text-white/65">Estimated Footprint (${esc(simVehicle)})</span>
        <div class="font-headline text-[38px] font-semibold leading-tight text-white tabular-nums">
          ${co2.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          <span class="text-[18px] text-white/60 font-normal">kg CO₂e</span>
        </div>
        <p class="font-mono text-[12.5px] text-white/60 tabular-nums">Reporting range: ${range.min} – ${range.max} kg CO₂e</p>
      </div>
      <div class="border-t border-white/10 pt-4 flex flex-col gap-2.5 text-[13px]">
        <div class="flex items-center justify-between">
          <span class="text-white/65">Heavy Truck baseline</span>
          <span class="font-mono tabular-nums text-white">${truckBaseline.toFixed(1)} kg CO₂e</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-white/65">Rail Intermodal alternative</span>
          <span class="font-mono tabular-nums text-[#34D399]">${railCo2.toFixed(1)} kg CO₂e (−${railSavingsPct}%)</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-white/65">Delta vs Road Freight</span>
          <span class="font-mono tabular-nums ${savingsVsTruck >= 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'}">
            ${savingsVsTruck >= 0 ? `saves ${savingsVsTruck} kg` : `+${Math.abs(savingsVsTruck)} kg`}
          </span>
        </div>
      </div>
      <button type="button" id="ct-open-full-sim" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#34D399] text-[#042419] text-[13.5px] font-semibold hover:bg-[#4ADE80] transition-colors cursor-pointer">
        <span>Open Full Mode Simulator</span>
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
      </button>
    `;

    outputContainer.querySelector('#ct-open-full-sim')?.addEventListener('click', () => {
      login('ops@rawfurniture.in');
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

  // FAQ Accordion
  const faqList = container.querySelector('#ct-faq-list');
  function renderFaq() {
    faqList.innerHTML = FAQ_ITEMS.map((item, idx) => {
      const isOpen = openFaqIdx === idx;
      return `
        <div class="p-5 sm:p-6">
          <button type="button" aria-expanded="${isOpen}" data-faq-idx="${idx}" class="w-full flex items-center justify-between gap-4 text-left cursor-pointer">
            <span class="text-[15.5px] font-semibold text-[#0B0F0E]">${esc(item.q)}</span>
            <span class="material-symbols-outlined text-[#64748B] text-[20px] shrink-0 transition-transform duration-150" style="transform:rotate(${isOpen ? '180deg' : '0deg'})" aria-hidden="true">expand_more</span>
          </button>
          ${isOpen ? `<p class="text-[14.5px] leading-relaxed text-[#475569] mt-3 text-pretty">${esc(item.a)}</p>` : ''}
        </div>
      `;
    }).join('');
  }
  faqList?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-faq-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.faqIdx);
    openFaqIdx = openFaqIdx === idx ? null : idx;
    renderFaq();
  });
  renderFaq();
}

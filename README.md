<div align="center">

# CarbonTrack

### **Measure. Improve. Prove.**
**Traceable Scope 3 Category 4 & Category 9 Freight Emissions Ledger for SME Suppliers**

[![Python](https://img.shields.io/badge/Python-3.12-0A0A0A?style=flat-square&logo=python&logoColor=10B981)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.1-0A0A0A?style=flat-square&logo=flask&logoColor=10B981)](https://flask.palletsprojects.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-0A0A0A?style=flat-square&logo=mysql&logoColor=10B981)](https://www.mysql.com/)
[![Standard](https://img.shields.io/badge/Methodology-GLEC%20v3%20%7C%20ISO%2014083-14532D?style=flat-square)](#glec-v3-emission-factors)
[![Integrity](https://img.shields.io/badge/Proof-SHA--256%20Sealed-10B981?style=flat-square)](#cryptographic-verification)

</div>

---

## Why CarbonTrack Exists

Enterprise buyers face expanding Scope 3 disclosure mandates and increasingly require **primary transport emissions data** in supplier tenders. Small and mid-sized suppliers are caught between error-prone spreadsheets and `$50,000+` enterprise climate suites.

**CarbonTrack** turns everyday carrier bills, weighbridge slips, and route kilometers into **GLEC Framework v3 / ISO 14083** disclosures—combining multimodal AI/OCR receipt extraction, exact `Decimal` emissions math, rail/maritime mode-switch modeling, and **SHA-256 tamper-evident PDF reports** that enterprise procurement teams can verify publicly in seconds.

---

## System Architecture

```mermaid
flowchart LR
    UI["Frontend (HTML · CSS · Vanilla JS)"] -->|REST + Bearer JWT| API["Flask API (:5000)"]
    API --> AUTH["Auth & Tenant Isolation (bcrypt + JWT)"]
    API --> OCR["Multimodal OCR Pipeline (lib/ai_extract.py)"]
    API --> CALC["Decimal Calculator (lib/calculator.py)"]
    API --> PDF["ReportLab PDF Builder (lib/pdf.py)"]
    OCR -->|Digital PDF| PYPDF["pypdf Text"]
    OCR -->|Scanned PDF / Image| FITZ["PyMuPDF PNG -> Gemini / OpenAI / Tesseract"]
    AUTH --> DB[("MySQL 8.0: carbontrack")]
    CALC --> DB
    PDF --> DB
```

### Core Engineering Principles
- **Strict Tenant Isolation:** Every protected query filters by `organization_id` extracted from verified JWT claims.
- **Exact Financial-Grade Math:** All calculations and database columns use `Numeric` / `DECIMAL`—never floating-point approximations.
- **AI Extracts, Math Computes:** Multimodal AI/OCR only extracts structured receipt fields (`supplierName`, `weightTons`, `date`, `cost`); deterministic `lib/calculator.py` owns all CO₂e math.
- **Provenance & Uncertainty Snapshots:** Every shipment stores `factor_version` (`GLEC_v3`), `uncertainty` (`±12.00%`), and `data_source` (`MANUAL` or `AI_EXTRACTED`).

---

## Key Capabilities

| Capability | Description |
| :--- | :--- |
| **Multimodal Receipt Extraction** | Normalizes digital PDFs (`pypdf`), scanned PDFs (`pymupdf` → PNG), and images; routes across **Gemini Vision → OpenAI `gpt-4o-mini` → Local Tesseract OCR → Deterministic Fallback** with Pydantic validation. |
| **GLEC v3 / ISO 14083 Engine** | Deterministic well-to-wheel calculation (`Weight × Distance × Factor`) with explicit `±12%` reporting uncertainty bounds. |
| **Scenario Simulator** | Compares Heavy Truck lanes against Rail, Sea, and Air alternatives with `₹ per kg CO₂e avoided`. |
| **SHA-256 PDF Disclosures** | Streams procurement-ready PDFs via `ReportLab` containing organization metadata, factor version, provenance ratio, and public verification URL. |
| **Public Verification & Directory** | Buyers verify document hashes (`GET /api/verify/<hash>`) or browse supplier emissions intensity (`GET /api/directory`) without needing an account. |

---

## GLEC v3 Emission Factors

Seeded idempotently into MySQL `emission_factors` via `backend/seed.py`:

| ID | Mode | Vehicle Type | Factor (`kg CO₂e / t·km`) | Standard |
| :--- | :--- | :--- | :---: | :--- |
| `Road-Light Truck` | Road | Light Truck | `0.0900` | GLEC Framework / ISO 14083 |
| `Road-Heavy Truck` | Road | Heavy Truck | `0.0800` | GLEC Framework / ISO 14083 |
| `Rail-Rail Freight` | Rail | Rail Freight | `0.0300` | GLEC Framework / ISO 14083 |
| `Sea-Sea Freight` | Sea | Sea Freight | `0.0160` | GLEC Framework / ISO 14083 |
| `Air-Air Freight` | Air | Air Freight | `0.6000` | GLEC Framework / ISO 14083 |

---

## REST API Surface

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Health check (`{"ok": true}`) |
| `POST` | `/api/auth/register` | Public | Create `Organization` + `User` (`bcrypt`) & issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | JWT | Return authenticated user & organization profile |
| `GET` | `/api/shipments` | JWT | List tenant-scoped shipments |
| `POST` | `/api/shipments` | JWT | Compute CO₂e via `EmissionFactor` & save snapshot |
| `POST` | `/api/documents/extract` | JWT | SHA-256 hash + multimodal OCR/AI extraction + save `Document` |
| `GET` | `/api/reports/<shipment_id>` | JWT | Stream ReportLab `application/pdf` disclosure |
| `GET` | `/api/directory?industry=` | Public | List organizations with computed emissions intensity |
| `GET` | `/api/company/<org_id>` | Public | Fetch single organization summary |
| `GET` | `/api/verify/<hash>` | Public | Verify SHA-256 document fingerprint |

---

## Repository Structure

```text
carbon-track/
├── index.html                  # App entry & Google Fonts (Inter, Instrument Serif, Source Code Pro)
├── server.ts                   # Vite + Express dev/prod server
├── src/
│   ├── main.js                 # Hash router & page renderer
│   ├── styles/
│   │   ├── landing.css         # Editorial B2B landing + mobile-only media queries
│   │   └── app.css             # Authenticated workspace styles + <=768px / <=480px overrides
│   └── js/
│       ├── api.js              # Fetch client (http://localhost:5000/api + Bearer JWT)
│       ├── store.js            # Client state & API synchronization
│       ├── emissions.js        # GLEC v3 factors & uncertainty helpers
│       └── pages/              # Landing, Register, Onboarding, Dashboard, Add Shipment, Directory, Verify
└── backend/
    ├── app.py                  # Flask factory, SQLAlchemy, JWTManager, CORS, Blueprints
    ├── models.py               # Organization, User, EmissionFactor, Document, Shipment
    ├── tenant.py               # JWT organization_id extraction & Decimal helpers
    ├── seed.py                 # Idempotent db.create_all() + 5 GLEC_v3 factors
    ├── requirements.txt        # Pinned Python environment dependencies
    ├── .env.example            # Environment template
    ├── lib/
    │   ├── ai_extract.py       # Multimodal PDF/Image OCR + Gemini/OpenAI/Tesseract/Fallback
    │   ├── calculator.py       # Pure Decimal emissions calculator
    │   ├── hash.py             # SHA-256 digest utility
    │   └── pdf.py              # ReportLab PDF generator
    ├── routes/                 # auth, shipments, documents, reports, directory, verify
    └── tests/                  # pytest suite (10 unit tests)
```

---

## Quick Start

### 1. MySQL & Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Update DATABASE_URL, JWT_SECRET_KEY, and optional GEMINI_API_KEY / OPENAI_API_KEY in .env
```

Create the `carbontrack` database (MySQL 8.0), seed the 5 GLEC v3 factors, and start Flask on port `5000`:
```powershell
.\.venv\Scripts\python.exe -c "import pymysql; c=pymysql.connect(host='localhost',port=3306,user='root',passwd='root1234'); c.cursor().execute('CREATE DATABASE IF NOT EXISTS carbontrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'); c.close()"
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe app.py
```

### 2. Frontend (`carbon-track/`)
```powershell
npm install --legacy-peer-deps
npm run dev
```
Open `http://localhost:3000` (with Flask running at `http://127.0.0.1:5000`).

### 3. Run Tests & Production Build
```powershell
# Backend unit tests (10 tests: calculator, models/seed, multimodal extraction)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend production bundle
cd ..
npm run build
```

---

## Compliance & Scope Note

CarbonTrack covers **Scope 3 Category 4 (Upstream)** and **Category 9 (Downstream)** freight transportation using **GLEC Framework v3 / ISO 14083** emission factors with an explicit **±12% uncertainty band**. Generated PDFs are **traceable emissions disclosures** for procurement and reduction planning—not third-party certified ISO audits.

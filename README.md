<div align="center">

<img src="./assets/banner.svg" alt="Pocket Retention Analytics & AI Data Guardian Dashboard Banner" width="100%" />

<br/><br/>

<p>
  <a href="https://volosmith.github.io/pocket-retention-ai-guardian/">Live Dashboard</a> •
  <a href="#-architecture--ai-guardian-flow">Architecture</a> •
  <a href="#-checksum-validation--key-findings">Data Validation</a> •
  <a href="#-functional-modules">Modules</a> •
  <a href="#-quick-start">Quick Start</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Frontend-Zero--Build_JS_%2B_SVG-38bdf8?style=for-the-badge&logo=javascript&logoColor=white" alt="Zero-Build JS + SVG" />
  <img src="https://img.shields.io/badge/ETL-Python_Checksum_Validator-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python ETL" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG_2.1_AA-34d399?style=for-the-badge" alt="WCAG 2.1 AA" />
  <img src="https://img.shields.io/badge/Deploy-GitHub_Pages-fbbf24?style=for-the-badge&logo=github&logoColor=black" alt="GitHub Pages" />
</p>

</div>

---

## Overview

Interactive retention analytics dashboard, unit economics simulator, and **AI Data Guardian** prototype built for the **Pocket (IT School 2027 Case Task)** directly on top of the case Excel workbook (`.xlsx`).

Instead of static slides, this repository turns raw cohort tables into a live decision workbench: proving why **technical failures (`34.1%`) drive more churn than pricing (`19.5%`)**, simulating LLM cost caps (`<=10%` Net Revenue) alongside simplex tier optimization, and letting stakeholders stress-test AI guardrails and synthetic user cohorts in real time.

<details>
<summary><strong>Читати українською</strong></summary>

<br/>

Інтерактивний вебдешборд для кейсового завдання **IT School 2027 Case Task (Pocket)**, побудований напряму на реальних даних із робочої книги кейсу (`.xlsx`). Поєднує аналітику воронки й ретеншену, симулятор unit-економіки з лімітом AI-бюджету (`<=10%` Net Revenue), інтерактивний прототип **AI Data Guardian** на 10 реальних кейсах і пісочницю для миттєвого перерахунку метрик на нових або імпортованих користувачах. Нуль зовнішніх build-залежностей, повна підтримка **WCAG 2.1 AA** і готовий автодеплой на GitHub Pages.

</details>

---

## Architecture & AI Guardian Flow

```mermaid
flowchart LR
  subgraph ETL["Offline Validation (Python)"]
    X[(Case Workbook .xlsx)] --> PY["scripts/extract_data.py<br/>Checksum & Cohort Validation"]
    PY --> JSON[(data/*.json)]
  end

  subgraph App["Zero-Build Interactive Dashboard (index.html + js/)"]
    JSON --> UI["5 Live Modules<br/>Funnel · Retention · Unit Econ · Guardian · Sandbox"]
    SB["New User Sandbox<br/>CSV / JSON / +10 Synthetic"] -->|Instant Recalc| UI
  end

  subgraph Guard["AI Data Guardian Pipeline"]
    IN[Transaction Input] --> PC{"Pre-Check<br/>Confidence >= 90%?"}
    PC -->|Yes| OUT[Auto AI Output + Event Log]
    PC -->|No / Anomaly| HITL["Guardrail Prompt<br/>1-Click Confirm / Undo"]
    HITL --> OUT
  end

  UI -.-> Guard
```

---

## Checksum Validation & Key Findings

All dashboard metrics are extracted deterministically by [`scripts/extract_data.py`](./scripts/extract_data.py) and verified against source workbook checksums:

| Dataset | Metric | Verified Value | Analytical Signal |
| :--- | :--- | :---: | :--- |
| `Data #1.a` | Total users | **400** | Full cohort baseline |
| `Data #1.a` | Paid users (`initial_payment = paid`) | **355** (`88.8%`) | Strong initial conversion |
| `Data #1.a` | Successful First Renewal | **252** (`71.0%` of paid) | Core retention target |
| `Data #1.a` | Cancellations (`cancelled`) | **82** | **34.1%** tech glitches vs **19.5%** price |
| `Data #1.b` | Total tracked events | **5,633** | Event-level audit trail |
| `Data #1.c` | Generated AI Insights | **342** | **11.1%** `thumbs_down` rate |

---

## Functional Modules

1. **Executive Summary & Funnel:** KPI cards, interactive drop-off funnel (`400 -> 355 -> 252`), cancellation root-cause breakdown, and a `50/50` A/B experiment plan.
2. **Retention & Tech Explorer:** Quantifies technical churn impact (**85.3%** retention with no issues vs **46.9%** with duplicate transactions and **50.0%** on `sync_failed`), refutes the naive AI Insights hypothesis (`All` vs `>=10 transactions` toggle with `sync_failed` overlay), and supports live cross-filtering by country (`DE`, `PL`, `UK`, `ES`), onboarding goal, and import method.
3. **Unit Economics Simulator:** Interactive sliders for monthly LLM calls, model tier (`Lite` vs `Pro`), renewal lift, and subscription price; live AI budget guardrail (`<=10%` Net Revenue); and simplex tier optimization (**Hybrid Basic `$8.99` + Plus `$14.99` = `$45,468/mo`**).
4. **AI Data Guardian Interactive Demo:** Runs the `Input -> Pre-check (>=90%) -> AI Output` pipeline across 10 real dataset test cases with interactive human-in-the-loop guardrails (**1-click Confirm / Undo**) and live `Data #1.b` event logging.
5. **New User Sandbox (HR / Tech Verification):** Live user builder with **Churn Risk Score** prediction, batch `CSV` / `JSON` import, a `+10` synthetic user generator, and real-time recalculation across every dashboard chart.

---

## Accessibility (WCAG 2.1 AA) & Engineering Decisions

- **Full Keyboard Navigation:** `Tab`, `ArrowLeft` / `ArrowRight`, `Home` / `End` tab switching, plus focusable SVG chart bars with accessible tooltips.
- **Inclusive UX:** Light & Dark themes, `aria-live` announcements for dynamic recalculations, and `@media (prefers-reduced-motion: reduce)` support.
- **Zero-Build Portability:** Pure HTML/CSS/JS with no bundler or runtime dependencies; runs directly via `index.html` and deploys automatically to GitHub Pages via [`.github/workflows/pages.yml`](./.github/workflows/pages.yml).

---

## Project Structure

```text
pocket-retention-ai-guardian/
├── .github/workflows/   # Automated GitHub Pages deployment
├── assets/
│   └── banner.svg       # Animated SVG header
├── css/                 # Theme tokens, layout & WCAG AA component styles
├── data/                # Validated JSON datasets extracted from workbook
├── js/                  # Dashboard modules, simulator math & sandbox state
├── scripts/
│   └── extract_data.py  # Workbook ETL & checksum verification script
└── index.html           # Zero-build entry point
```

---

## Quick Start

```bash
git clone [https://github.com/volosmith/pocket-retention-ai-guardian.git](https://github.com/volosmith/pocket-retention-ai-guardian.git)
cd pocket-retention-ai-guardian

# 1. (Optional) Re-extract & verify data from the source Excel workbook
python3 scripts/extract_data.py

# 2. Serve locally
python3 -m http.server 8080
# Open http://localhost:8080 (or open index.html directly)
```

---

<div align="center">
  <sub>Built by <a href="https://github.com/volosmith">Ivan Volos</a> · Zero-build analytics &amp; AI guardrails prototype.</sub>
</div>
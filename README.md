# BrandVoice AI 🎙️

> **Enterprise Multi-Channel Brand Consistency Engine Powered by Local LLMs & Retrieval-Augmented Generation**
> Built adhering to the Generative AI Laboratory specification (21CS501).

---

## 🚀 Quick Start — How to Run the Application

You can run **BrandVoice AI** using either the **Full-Stack Enterprise Web Application** (Recommended) or the **Python Streamlit Research Studio** (Optional).

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. Full-Stack Web App (PRIMARY) ──► cd brandvoice-ai && pnpm dev           │
│    • Frontend: http://localhost:5173  |  Backend: http://localhost:5000     │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. Streamlit Studio (OPTIONAL)  ──► streamlit run app/streamlit_app.py     │
│    • Research UI: http://localhost:8501                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### Method 1: Full-Stack Enterprise Web Application (Primary & Recommended)

The full-stack application provides the complete production experience with a reactive React dashboard, Express backend, LangChain/LangGraph agent pipeline, and PostgreSQL vector storage.

#### Prerequisites:
- **Node.js (v18+)** and **pnpm** (`npm install -g pnpm`)
- **Docker Desktop** (running)

#### Commands:
```bash
# 1. Clone the repository
git clone https://github.com/pavansairouthu979/Brand_voice_AI.git

# 2. Navigate to the web application directory
cd Brand_voice_AI/brandvoice-ai

# 3. Install dependencies (automatically sets up apps/backend/.env)
pnpm install

# 4. Start database containers (Docker Desktop must be running)
pnpm docker:up

# 5. Initialize database & seed demo brands (Stripe & Mailchimp)
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# 6. Launch both Frontend and Backend concurrently
pnpm dev
```

#### Live URLs:
- **Frontend Dashboard:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:5000](http://localhost:5000) (Health check: `http://localhost:5000/health`)
- **Demo Credentials:** `demo@brandvoice.ai` / `password123`

> [!IMPORTANT]
> **Keep the Terminal Running!**
> Do not close the terminal or press `Ctrl + C` while using the app. The local website (`http://localhost:5173`) only stays live while `pnpm dev` is running in your terminal. Closing the terminal or window will shut down the server and show browser error: *"This site can't be reached" (ERR_CONNECTION_REFUSED)*.

> [!TIP]
> **Docker Desktop Check:**
> Open the **Docker Desktop** app on your computer before executing `pnpm docker:up`. Wait until Docker shows *"Engine running"*.

---

### Method 2: Python Streamlit Research Studio (Optional)

If you want to run the standalone Python research interface for prompt testing, ablation charts, and classical stylometric NLP analysis:

#### Prerequisites:
- **Python 3.10+** (Tested on Python 3.11 / 3.13)

#### Commands:
```bash
# 1. Open a terminal at the root folder (BrandVoiceAI)
python -m venv .venv

# 2. Activate virtual environment
# On Windows:
.\.venv\Scripts\activate
# On Linux/macOS:
# source .venv/bin/activate

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Launch Streamlit Studio
streamlit run app/streamlit_app.py
```

#### Live URL:
- **Streamlit Studio:** [http://localhost:8501](http://localhost:8501)

---

## 🏗️ Repository Architecture & Modules

```
BrandVoiceAI/
├── brandvoice-ai/                     # 🚀 Production Full-Stack Application
│   ├── apps/
│   │   ├── backend/                   # Express.js, LangChain, LangGraph, Prisma
│   │   │   ├── prisma/schema.prisma   # PostgreSQL + pgvector schema
│   │   │   └── src/services/          # AI generation, crawling, embeddings
│   │   └── frontend/                  # React 18, Vite, Tailwind CSS, Framer Motion
│   │       └── src/pages/             # Studio, Checker, Memory, Library, Team
│   ├── docker-compose.yml             # PostgreSQL 16 (pgvector) + Redis 7
│   └── package.json                   # Monorepo scripts & dependencies
│
├── app/                               # 🔬 Streamlit Research Studio
│   └── streamlit_app.py               # Dark-theme interactive evaluation UI
├── src/                               # Python GenAI & Evaluation Engine
│   ├── crawl/                         # Firecrawl scraping & disk caching
│   ├── analysis/                      # Stylometric NLP feature extraction
│   ├── index/                         # Chunking & TF-IDF/vector retrieval
│   ├── memory/                        # Decision log & SQLite memory backend
│   ├── generation/                    # Multi-channel prompt assembler
│   └── evaluation/                    # 3-metric composite scoring rubric
│
├── profiles/                          # Extracted voice profiles (PRD contract)
│   ├── stripe.json                    # Fintech & developer voice profile
│   └── mailchimp.json                 # Playful marketing voice profile
├── data/raw/                          # Pre-crawled brand markdown pages
├── results/                           # 64-run ablation benchmarks & memory tests
├── report/                            # 📄 Final Project Documentation
│   └── BrandVoiceAI_Project_Report.docx  # 21-page comprehensive report
├── config.py                          # Python configuration & thresholds
├── requirements.txt                   # Python dependencies
└── .gitignore                         # Secure gitignore (excludes secrets/node_modules)
```

---

## 🌟 Full-Stack Features (`brandvoice-ai`)

1. **Brand Onboarding Wizard:** Ingests brand values, crawls domain assets via Firecrawl, and generates tonal guidelines.
2. **Content Studio:** Generates platform-tailored copy (LinkedIn, Twitter/X, Technical Blog, Newsletter) with tone sliders, vocabulary constraints, and dual LLM support (Groq LLaMA 3.3-70B + Gemini fallback).
3. **Consistency Checker:** Audits any draft copy against active brand guidelines in real-time, providing sub-metric compliance scores (Tone, Vocabulary, Style, Structure) with one-click AI refactoring.
4. **Brand Memory Hub:** Vector knowledge base indexing approved copy snippets and historical editorial corrections.
5. **Content Library:** Auditable repository for marketing assets with status filters (`Draft`, `In Review`, `Approved`, `Rejected`).
6. **Campaign Management:** Groups content into structured marketing initiatives with synchronized cross-platform metrics.
7. **Team Administration:** Role-Based Access Control (RBAC) with `Owner`, `Admin`, `Editor`, and `Writer` roles.

---

## 🔬 Python Research Pipeline & Benchmarks

The Python pipeline validates the effectiveness of each brand context layer via a **64-generation ablation benchmark**:

| Condition | Context Level | Description | Mean Score |
|---|---|---|:---:|
| **Condition A** | None | Generic zero-shot baseline prompt | 0.7009 |
| **Condition B** | Profile Only | Quantitative stylometrics & voice guidelines | **0.7395 (+3.86%)** |
| **Condition C** | Profile + Examples | Injects retrieved few-shot authentic passages | 0.7281 |
| **Condition D** | Full Context | Profile + Examples + Historical Editorial Memory | **0.7343** |

Run the pipeline benchmark scripts:
```bash
python scripts/test_memonto.py     # Verify memory backend
python scripts/run_crawl.py        # Firecrawl brand scraping
python scripts/run_analysis.py     # NLP feature extraction
python scripts/run_ablation.py     # Execute 64-run ablation benchmark
```

---

## 🔧 Troubleshooting & FAQs

### 1. Browser shows "This site can't be reached" (`ERR_CONNECTION_REFUSED`)
- **Cause:** The server is not actively running in your terminal.
- **Solution:** In your terminal, navigate to `cd Brand_voice_AI/brandvoice-ai` and run `pnpm dev`. **Keep that terminal window open** while you browse the website.

### 2. `failed to connect to the docker API` during `pnpm docker:up`
- **Cause:** Docker Desktop is closed.
- **Solution:** Open the **Docker Desktop** application from your Windows Start Menu, wait until the status indicator turns green (*"Engine running"*), and then re-run `pnpm docker:up`.

### 3. Database connection errors during `pnpm db:migrate`
- **Cause:** Database containers have not finished spinning up.
- **Solution:** Run `pnpm docker:up` first, wait 5 seconds, and then run `pnpm db:migrate`.

---

## 📄 Project Documentation

The repository includes the complete project documentation:
- 📄 **[BrandVoiceAI_Project_Report.docx](report/BrandVoiceAI_Project_Report.docx):** 21-page academic report with submission details, ER diagram, monorepo architecture, terminal logs, UI screenshots, and evaluation results.
- 📦 **Clean Zip Archives:**
  - `brandvoice-ai.zip` (0.27 MB): Lightweight full-stack application.
  - `BrandVoiceAI_Full_Project.zip` (5.21 MB): Complete submission archive with code, report, and dependencies.

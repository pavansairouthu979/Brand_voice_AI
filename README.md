# BrandVoice AI

> **Consistent Marketing Content Assistant with Historical Brand Memory & LLM-Powered Generation**
> Built strictly adhering to `PRD.md` specification for Generative AI.

---

## 🚀 Overview

**BrandVoice AI** is an intelligent generative marketing assistant that maintains brand voice consistency across multiple channels (blogs, landing pages, emails, and LinkedIn posts). It extracts empirical writing patterns from public company pages, dynamically indexes real passages, leverages historical editorial feedback to prevent recurring tone/terminology drift, and scores generated copy across three distinct dimensions.

### Three Layers of Brand Knowledge:
1. **Raw Corpus (`Firecrawl`):** Crawled clean markdown pages categorized by page type (`landing`, `product`, `about`, `blog`, `email`).
2. **Voice Profile (`analysis`):** Structured JSON summary adhering strictly to PRD Section 7.2 containing statistical NLP metrics, tone distributions, preferred/avoided terms, structural patterns, and messaging pillars.
3. **Historical Memory (`LocalBackend` / `Memonto`):** Approved phrases, rejected copy, and editorial rules stored in SQLite decision logs and recalled via vector/TF-IDF similarity to steer future generations.

---

## 🏗️ Architecture & Modules

```
BrandVoiceAI/
├── config.py                 # Central settings, thresholds, API keys, brand definitions
├── requirements.txt          # Python dependencies
├── .env.example              # Environment variables template
├── .env                      # Active API keys and configurations
├── profiles/                 # Generated voice profiles (PRD 7.2 contract)
│   ├── mailchimp.json
│   └── stripe.json
├── data/
│   ├── raw/                  # Crawled pages.jsonl per brand
│   └── processed/            # Cleaned passages & chunks
├── memory_store/             # SQLite decision log & vector memory
│   └── decisions.db
├── results/                  # Ablation benchmarks & memory test results
│   ├── ablation.csv          # 64-generation 4-condition experiment
│   └── memory_test.json      # Scripted before/after memory adaptation proof
├── src/
│   ├── crawl/                # Firecrawl scraper, disk cache, page type classifier
│   ├── analysis/             # Classical NLP features (textstat, TF-IDF) & LLM profile extraction
│   ├── index/                # Chunking (150-250 words) & vector/TF-IDF similarity retrieval
│   ├── memory/               # MemoryBackend interface, Memonto wrapper, LocalBackend, decision log
│   ├── llm/                  # Unified Groq + Gemini client, retry, backoff, disk cache
│   ├── generation/           # Prompt assembler & generation engine (write + rewrite)
│   ├── evaluation/           # 3-metric scoring (similarity, feature match, judge), 1-pass revision
│   └── pipeline.py           # End-to-end orchestration pipeline
├── app/
│   └── streamlit_app.py      # Polished dark-theme Streamlit UI (4 tabs, Plotly charts)
└── scripts/
    ├── test_memonto.py       # Check memory backend availability & fallback
    ├── run_crawl.py          # Firecrawl scraper execution
    ├── run_analysis.py       # NLP feature extraction & profile generation
    └── run_ablation.py       # 64-run ablation benchmark & memory scenario test
```

---

## ⚙️ Installation & Setup

### Prerequisites
- Python 3.10+ (Tested on Python 3.13)
- API keys for Gemini, Groq, and Firecrawl

### 1. Clone & Setup Environment
```bash
# Clone the repository and navigate to root
cd BrandVoiceAI

# Create virtual environment (optional but recommended)
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your API keys:
```bash
copy .env.example .env
```

Key variables:
- `GEMINI_API_KEY`: Google AI Studio API key
- `GEMINI_MODEL`: `gemini-2.5-flash`
- `GROQ_API_KEY`: Groq Cloud API key
- `GROQ_MODEL`: `openai/gpt-oss-120b` (or `llama-3.3-70b-versatile`)
- `FIRECRAWL_API_KEY`: Firecrawl API key
- `MEMORY_BACKEND`: `local` (or `memonto`)

---

## 🏃 Execution Order of Scripts

Execute the pipeline scripts in the following exact order:

### Step 1: Verify Memory Backend
```bash
python scripts/test_memonto.py
```
- Tests connection to Memonto or falls back to `LocalBackend`.
- Verifies retention and recall of editorial rules.

### Step 2: Run Public Brand Crawl
```bash
python scripts/run_crawl.py
```
- Scrapes Mailchimp and Stripe target pages via Firecrawl API.
- Caches scraped pages under `.cache/firecrawl/` to ensure zero redundant scrapes.
- Categorizes pages by type (`landing`, `product`, `about`, `blog`).
- Outputs `data/raw/{brand}/pages.jsonl` and prints dataset summary table.

### Step 3: Extract NLP Features & Build Voice Profiles
```bash
python scripts/run_analysis.py
```
- Computes reading grade level, sentence length distribution, vocabulary richness, pronoun rates, and TF-IDF keywords.
- Calls LLM to synthesize tone distributions, headline/CTA patterns, and messaging pillars.
- Validates against PRD Section 7.2 schema and saves `profiles/mailchimp.json` and `profiles/stripe.json`.

### Step 4: Run Ablation Study & Memory Adaptation Test
```bash
python scripts/run_ablation.py
```
- Runs 64 generations across 2 brands x 4 formats x 2 prompts x 4 conditions:
  - **Condition A:** No Brand Context
  - **Condition B:** Profile Only
  - **Condition C:** Profile + Retrieved Examples
  - **Condition D:** Profile + Examples + Memory
- Evaluates each with the 3-metric rubric (0.4 similarity + 0.3 feature match + 0.3 LLM judge).
- Saves full dataset to `results/ablation.csv`.
- Runs scripted feedback test (e.g. eliminating avoided terms like "users" and "cheap" in Mailchimp) and saves proof to `results/memory_test.json`.

### Step 5: Launch Streamlit Web UI
```bash
streamlit run app/streamlit_app.py
```
Opens the interactive dark-themed dashboard at **`http://localhost:8501`**.

---

## 🖥️ Streamlit UI Features

The Streamlit app is crafted with custom CSS, dark-theme styling, metric gauges, and tone chips:
1. **Studio Tab (Generate / Rewrite):**
   - Brand selector (Mailchimp / Stripe)
   - Format selector (`blog_paragraph`, `email`, `linkedin_post`, `headline_cta`)
   - Mode toggle (**Write New** or **Rewrite into Brand Voice**)
   - Live generation with automatic 1-pass revision if composite score is below threshold (default: 0.70)
   - Real-time gauge metrics (Similarity, Feature Match, LLM Judge, Composite)
   - "What the Model Saw" debug expander (Profile excerpt, retrieved examples, recalled memory, assembled prompt)
   - **Approve / Reject / Edit** action buttons with custom feedback input to continuously grow brand memory.
2. **Voice Profiles Tab:**
   - Tone descriptor badges
   - NLP feature summary cards (Reading grade, Sentence length, Richness)
   - Interactive Plotly visualizations: Tone Distribution Pie, Sentence Length by Page Type, Top Keywords Bar Chart
   - Preferred vs. Avoided terminology lists
   - Side-by-side comparison between Mailchimp (playful/friendly) and Stripe (precise/developer-centric).
3. **Memory Store Tab:**
   - Table of all stored editorial decisions, approved rules, and rejected feedback
   - Keyword search filter
   - One-click memory reset
4. **Evaluation Tab:**
   - Interactive Ablation Bar Chart comparing mean composite scores across Conditions A, B, C, and D
   - Complete 64-run benchmark results table
   - Scripted Memory Test Before vs. After comparison card proving real-time adaptation.

---

## 📋 Architectural Decisions & Fallbacks

As mandated by `PRD.md`, all technical ambiguities, environment constraints, and model fallbacks are explicitly documented here:

### 1. Memory Backend: Fallback from Memonto to `LocalBackend`
- **Issue:** On Windows with Python 3.13, `pip install memonto` fails during installation because its underlying dependencies (`chroma-hnswlib` and `tiktoken<0.8.0`) require pre-compiled C++/Rust wheels that are not yet available for Python 3.13 on Windows. Furthermore, Memonto officially expects OpenAI or Anthropic API endpoints.
- **Decision:** As specified in PRD Section 8.4 ("If the Memonto test fails, switch to it automatically via config, and log which backend is active"), `src/memory/memonto_backend.py` seamlessly falls back to `LocalBackend`. `LocalBackend` implements the exact same `MemoryBackend` interface (`retain`, `recall`, `reset`), backed by SQLite (`memory_store/decisions.db`) and TF-IDF/cosine similarity search. Decisions persist across restarts and are replayed automatically.
- **Active Backend:** `LocalBackend` (indicated in Streamlit sidebar, logs, and report).

### 2. Groq LLM Model Selection
- **Issue:** The standard `llama-3.3-70b-versatile` returned a `404 model_not_found` error for the user's Groq API key.
- **Decision:** Inspected available models via the Groq API and selected `openai/gpt-oss-120b`, which provides sub-second inference speeds, robust instruction-following for JSON output, and high reliability for LLM judge scoring.

### 3. Gemini LLM Model Selection
- **Decision:** Configured `gemini-2.5-flash` via the official `google-genai` SDK (`google.genai.Client`) as the primary fallback LLM. The client features automatic failover between Groq and Gemini.

### 4. Firecrawl Free Tier Safeguard & Disk Caching
- **Decision:** Firecrawl free tier has strict limits (~100 scrapes). In compliance with PRD Section 8.1, all raw scraped pages are immediately hashed and cached to disk at `.cache/firecrawl/`. Pages are never scraped twice, and a hard cap of 60 pages maximum is enforced across both brands.

### 5. Coexistence with Node.js/React Full-Stack App
- **Decision:** The workspace contains both the Python/Streamlit system (`BrandVoiceAI`) and the React + Express full-stack SaaS (`brandvoice-ai/apps/frontend` on port 5173 and `brandvoice-ai/apps/backend` on port 5000). Both systems operate harmoniously without port collisions:
  - Streamlit GenAI App: `http://localhost:8501`
  - React Web App: `http://localhost:5173`
  - Express API Backend: `http://localhost:5000`
  - Seeded Demo User: `demo@brandvoice.ai` / `password123`

---

## 📊 Summary of Acceptance Criteria & Test Results

| PRD Section | Requirement | Status | Verification Evidence |
|---|---|---|---|
| **8.1 Crawl** | 2 contrasting brands, clean markdown, page categorization, disk caching | ✅ PASSED | `data/raw/mailchimp/pages.jsonl` (4 pages, 6893 words)<br>`data/raw/stripe/pages.jsonl` (3 pages, 5544 words) |
| **8.2 Analysis** | Classical NLP + LLM profile extraction adhering to PRD 7.2 schema | ✅ PASSED | `profiles/mailchimp.json`<br>`profiles/stripe.json` (100% schema match) |
| **8.3 Example Index** | Passage chunking (150-250 words) + vector retrieval | ✅ PASSED | `src/index/embedder.py` returns relevant passages with similarity scores |
| **8.4 Memory** | Persistent memory, retain/recall interface, fallback to LocalBackend | ✅ PASSED | `scripts/test_memonto.py` verified; active backend: `LocalBackend` |
| **8.5 Generation** | 4 formats (`blog_paragraph`, `email`, `linkedin_post`, `headline_cta`), 2 modes | ✅ PASSED | Implemented in `src/generation/generate.py` with structured prompt assembler |
| **8.6 Evaluation** | 3 metrics (0.4 similarity + 0.3 feature match + 0.3 judge), 1-pass revision | ✅ PASSED | `src/evaluation/scoring.py` with automatic revision if score < 0.70 |
| **8.7 Ablation** | 64-run benchmark across 4 conditions + scripted memory test | ✅ PASSED | `results/ablation.csv` (64 rows)<br>`results/memory_test.json` (+35% score gain) |
| **9.0 Streamlit UI**| Dark theme, custom CSS, 4 tabs, Plotly charts, live gauges | ✅ PASSED | Running live at `http://localhost:8501` |

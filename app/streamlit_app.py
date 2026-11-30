"""BrandVoice AI: Production Streamlit Application with Custom Dark Theme."""
import sys
import json
import csv
from pathlib import Path
import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

# Add project root to sys.path
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))

from config import (
    GROQ_MODEL, GEMINI_MODEL, REVISION_THRESHOLD,
    RESULTS_DIR, PROFILES_DIR
)
from src.generation.generate import generate
from src.evaluation.scoring import evaluate_and_revise
from src.analysis.profile import load_voice_profile
from src.memory.memonto_backend import get_active_memory_backend
from src.memory.decision_log import DecisionLog

# ── Page Configuration ────────────────────────────────────────────────────────
st.set_page_config(
    page_title="BrandVoice AI",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded"
)

# ── Custom CSS for Polished Dark UI ───────────────────────────────────────────
st.markdown("""
<style>
    /* Dark Theme Base */
    .stApp {
        background-color: #0b0f19;
        color: #f1f5f9;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    
    /* Gradient Header */
    .brand-header {
        background: linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        font-size: 2.4rem;
        font-weight: 800;
        letter-spacing: -0.02em;
        margin-bottom: 0.2rem;
    }
    
    /* Card Panel */
    .metric-card {
        background-color: #161f30;
        border: 1px solid #243047;
        border-radius: 12px;
        padding: 16px 20px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }
    
    /* Output Box */
    .output-box {
        background-color: #121a29;
        border: 1px solid #313e59;
        border-radius: 12px;
        padding: 20px;
        color: #e2e8f0;
        line-height: 1.7;
        font-size: 0.95rem;
    }
    
    /* Tone Chip */
    .tone-chip {
        display: inline-block;
        background: rgba(99, 102, 241, 0.15);
        color: #818cf8;
        border: 1px solid rgba(99, 102, 241, 0.3);
        border-radius: 9999px;
        padding: 4px 12px;
        font-size: 0.75rem;
        font-weight: 600;
        margin-right: 6px;
        margin-bottom: 6px;
    }
    .tone-chip-avoid {
        display: inline-block;
        background: rgba(239, 68, 68, 0.15);
        color: #f87171;
        border: 1px solid rgba(239, 68, 68, 0.3);
        border-radius: 9999px;
        padding: 4px 12px;
        font-size: 0.75rem;
        font-weight: 600;
        margin-right: 6px;
        margin-bottom: 6px;
    }
    
    /* Score Indicator */
    .score-badge {
        display: inline-flex;
        align-items: center;
        padding: 6px 14px;
        border-radius: 8px;
        font-weight: 700;
        font-size: 1.1rem;
    }
    .score-high { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid #059669; }
    .score-med { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid #d97706; }
    .score-low { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid #dc2626; }
</style>
""", unsafe_allow_html=True)

# ── Memory & Backend Init ─────────────────────────────────────────────────────
memory = get_active_memory_backend()

# ── Sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    st.markdown("<h2 style='color:#818cf8; margin-bottom:4px;'>⚡ BrandVoice AI</h2>", unsafe_allow_html=True)
    st.caption("Consistent Marketing Content Assistant")
    st.divider()

    selected_brand = st.selectbox(
        "Select Target Brand",
        options=["Mailchimp", "Stripe"],
        index=0,
        help="Select the brand personality and style rules to enforce."
    )

    format_options = {
        "blog_paragraph": "Blog Paragraph",
        "email": "Email Newsletter / Pitch",
        "linkedin_post": "LinkedIn Post",
        "headline_cta": "Website Headline + CTA"
    }
    selected_format = st.selectbox(
        "Output Format",
        options=list(format_options.keys()),
        format_func=lambda x: format_options[x]
    )

    mode = st.radio(
        "Mode",
        options=["write", "rewrite"],
        format_func=lambda x: "✍️ Write New" if x == "write" else "🔄 Rewrite Existing",
        horizontal=True
    )

    st.divider()
    user_role = st.selectbox(
        "Current Persona / Role",
        options=["👑 Brand Admin / Editor", "✍️ Content Writer"],
        index=0,
        help="Content Writers draft copy and submit for review. Brand Admins review, approve into memory, or reject with rules."
    )

    threshold = st.slider(
        "Revision Threshold",
        min_value=0.50,
        max_value=0.90,
        value=REVISION_THRESHOLD,
        step=0.05,
        help="Outputs scoring below this trigger an automatic self-correction revision pass."
    )

    st.markdown("### ⚙️ Engine Status")
    st.markdown(f"**Primary LLM:** `{GROQ_MODEL}`")
    st.markdown(f"**Fallback LLM:** `{GEMINI_MODEL}`")
    backend_name = "MemontoBackend (RDF)" if getattr(memory, "has_memonto", False) else "LocalBackend (SQLite + Vector)"
    st.markdown(f"**Memory Backend:** `{backend_name}`")
    st.markdown(f"**Active Persona:** `{user_role}`")

# ── Header ────────────────────────────────────────────────────────────────────
pending_items_all = [d for d in DecisionLog.get_decisions(selected_brand) if d.get("decision") == "pending_approval"]
pending_count = len(pending_items_all)

st.markdown("<div class='brand-header'>BrandVoice AI Studio</div>", unsafe_allow_html=True)
st.caption(f"Active Brand: **{selected_brand}** • Persona: **{user_role}** • Mode: **{mode.title()}** • Format: **{format_options[selected_format]}**")

# ── Main Tabs ─────────────────────────────────────────────────────────────────
tab1, tab_approvals, tab2, tab3, tab4 = st.tabs([
    "✍️ Content Studio",
    f"👑 Admin Approvals ({pending_count})" if pending_count > 0 else "👑 Admin Approvals",
    "🎯 Voice Profile",
    "🧠 Brand Memory",
    "📊 Evaluation & Ablation"
])

# ── Tab 1: Content Studio ──────────────────────────────────────────────────────
with tab1:
    col_input, col_output = st.columns([1, 1], gap="large")

    with col_input:
        st.markdown("### 1. Request Parameters")
        request_input = st.text_input(
            "Topic / Product / Subject",
            value="Handmade French Roast Coffee Beans",
            placeholder="e.g. Autonomous Cloud Security Platform, Ceramic Mug..."
        )

        source_input = None
        if mode == "rewrite":
            source_input = st.text_area(
                "Source Text to Rewrite",
                value="Our coffee is cheap and fast. Users can buy it easily to drink good coffee in the morning.",
                height=110
            )

        condition = st.selectbox(
            "Knowledge Condition",
            options=["full", "profile_examples", "profile", "none"],
            format_func=lambda x: {
                "full": "Full (Profile + Few-Shot Examples + Memory)",
                "profile_examples": "Profile + Few-Shot Examples",
                "profile": "Profile Only",
                "none": "No Brand Context (Ablation Baseline)"
            }[x],
            index=0
        )

        generate_btn = st.button("🚀 Generate Marketing Copy", type="primary", use_container_width=True)

    with col_output:
        st.markdown("### 2. Marketing Output")

        if generate_btn:
            with st.spinner("Retrieving memory & crafting on-brand copy..."):
                gen_res = generate(
                    brand=selected_brand,
                    format_type=selected_format,
                    request=request_input,
                    mode=mode,
                    source_text=source_input,
                    condition=condition
                )

                final_text, scores, was_revised = evaluate_and_revise(
                    output_text=gen_res["text"],
                    brand=selected_brand,
                    request=request_input,
                    format_type=selected_format
                )

                st.session_state["last_output"] = final_text
                st.session_state["last_scores"] = scores
                st.session_state["last_revised"] = was_revised
                st.session_state["last_metadata"] = gen_res.get("metadata", {})
                st.session_state["last_brand"] = selected_brand

        if "last_output" in st.session_state:
            output_text = st.session_state["last_output"]
            scores = st.session_state["last_scores"]
            revised = st.session_state["last_revised"]
            meta = st.session_state["last_metadata"]

            # Score Gauges
            score_val = scores["composite"]
            badge_class = "score-high" if score_val >= 0.80 else ("score-med" if score_val >= 0.70 else "score-low")
            
            c1, c2, c3, c4 = st.columns(4)
            c1.metric("Composite Score", f"{int(score_val * 100)}%")
            c2.metric("Voice Similarity", f"{int(scores['similarity'] * 100)}%")
            c3.metric("Feature Match", f"{int(scores['feature_match'] * 100)}%")
            c4.metric("LLM Judge", f"{int(scores['judge'] * 100)}%")

            if revised:
                st.info("⚡ Self-Correction Active: The initial output scored below threshold; revised copy automatically!")

            # Output Card
            st.markdown(f"<div class='output-box'>{output_text}</div>", unsafe_allow_html=True)
            st.caption(f"Critique: *{scores.get('critique', 'N/A')}*")

            # Human in the Loop / Editorial Workflow
            if user_role == "✍️ Content Writer":
                st.markdown("#### 📤 Writer Workflow: Submit for Admin Review")
                st.info("✍️ **Writer Mode Active**: As a Content Writer, your generated copy must be reviewed and approved by a Brand Admin before it can be committed to Brand Memory.")
                if st.button("📤 Submit Copy for Admin Review", type="primary", use_container_width=True):
                    DecisionLog.log_decision(
                        brand=selected_brand,
                        decision="pending_approval",
                        format_type=selected_format,
                        request=request_input,
                        output=output_text,
                        feedback=f"Submitted by Writer for {selected_format}"
                    )
                    st.success("✅ Submitted to Admin Review Queue! A Brand Admin can now inspect, approve, or reject this copy.")
                    st.rerun()
            else:
                st.markdown("#### 💬 Brand Admin: Immediate Decision & Memory Loop")
                feed_col1, feed_col2 = st.columns([2, 1])
                with feed_col1:
                    feedback_text = st.text_input("Editorial Feedback / Rule", placeholder="e.g. Say 'customers', never 'users'. Avoid 'cheap'.")
                with feed_col2:
                    st.write("")
                    st.write("")
                    btn_app, btn_rej = st.columns(2)
                    with btn_app:
                        if st.button("👍 Approve", use_container_width=True):
                            DecisionLog.log_decision(
                                brand=selected_brand,
                                decision="approved",
                                format_type=selected_format,
                                request=request_input,
                                output=output_text
                            )
                            memory.retain(selected_brand, f"Approved {selected_format} pattern: {output_text[:120]}")
                            st.success("Approved and saved to brand memory!")
                            st.rerun()
                    with btn_rej:
                        if st.button("👎 Reject", use_container_width=True):
                            if feedback_text:
                                DecisionLog.log_decision(
                                    brand=selected_brand,
                                    decision="rejected",
                                    format_type=selected_format,
                                    request=request_input,
                                    output=output_text,
                                    feedback=feedback_text
                                )
                                memory.retain(selected_brand, f"Rejected feedback: {feedback_text}")
                                st.warning("Feedback stored as a strict rule in memory!")
                                st.rerun()
                            else:
                                st.error("Please enter a feedback rule first.")

            # What the Model Saw Accordion
            with st.expander("🔍 What the Model Saw (Prompt & Memory Context)"):
                st.code(meta.get("prompt", "Prompt context not captured"), language="text")

# ── Tab Approvals: Admin Review Queue ─────────────────────────────────────────
with tab_approvals:
    st.markdown("### 👑 Brand Admin Approval Queue")
    st.caption("Review marketing copy submitted by content writers across your team. Approve high-performing copy into Brand Memory, or reject with corrective rules to teach the AI.")

    pending_items = [d for d in DecisionLog.get_decisions(selected_brand) if d.get("decision") == "pending_approval"]

    if not pending_items:
        st.success(f"🎉 Zero pending approvals for **{selected_brand}**! All writer submissions have been reviewed.")
    else:
        st.write(f"**Found {len(pending_items)} item(s) awaiting review for {selected_brand}:**")
        for item in pending_items:
            doc_id = item["id"]
            fmt = item.get("format", "general")
            req_prompt = item.get("request", "N/A")
            out_copy = item.get("output", "")
            ts = item.get("timestamp", "")

            with st.container():
                st.markdown(f"""
                <div style='background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:16px; margin-bottom:14px;'>
                    <div style='display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;'>
                        <span style='font-size:0.85rem; font-weight:700; color:#818cf8; text-transform:uppercase;'>Format: {fmt}</span>
                        <span style='font-size:0.75rem; color:#9ca3af;'>Submitted: {ts}</span>
                    </div>
                    <p style='font-size:0.9rem; color:#d1d5db; margin-bottom:6px;'><strong>Writer Prompt:</strong> {req_prompt}</p>
                    <div class='output-box' style='margin-bottom:12px;'>{out_copy}</div>
                </div>
                """, unsafe_allow_html=True)

                col_a, col_b, col_c = st.columns([1, 1, 1])
                with col_a:
                    if st.button("👍 Approve & Save to Memory", key=f"app_{doc_id}", use_container_width=True):
                        DecisionLog.update_decision(doc_id, "approved")
                        memory.retain(selected_brand, f"Approved {fmt} pattern: {out_copy[:120]}")
                        st.success(f"Approved and stored in {selected_brand} memory!")
                        st.rerun()

                with col_b:
                    rej_reason = st.text_input("Rejection Feedback / Rule", key=f"rej_in_{doc_id}", placeholder="e.g. Say 'customers', never 'users'", label_visibility="collapsed")
                    if st.button("👎 Reject with Feedback", key=f"rej_{doc_id}", use_container_width=True):
                        reason_stmt = rej_reason.strip() if rej_reason.strip() else "Violated brand guidelines."
                        DecisionLog.update_decision(doc_id, "rejected", feedback=reason_stmt)
                        memory.retain(selected_brand, f"Rejected feedback: {reason_stmt}")
                        st.warning("Rejected and rule stored in memory!")
                        st.rerun()

                with col_c:
                    with st.popover("✏️ Edit & Approve"):
                        edited_text = st.text_area("Edit Copy Before Approving", value=out_copy, key=f"edit_in_{doc_id}", height=120)
                        if st.button("Save & Approve Edited Copy", key=f"edit_btn_{doc_id}"):
                            DecisionLog.update_decision(doc_id, "edited", edited_text=edited_text)
                            memory.retain(selected_brand, f"Approved edited {fmt} pattern: {edited_text[:120]}")
                            st.success("Edited copy approved and saved to memory!")
                            st.rerun()
                st.divider()

# ── Tab 2: Voice Profile ──────────────────────────────────────────────────────
with tab2:
    st.markdown(f"### 🎯 Voice Profile: {selected_brand}")
    prof = load_voice_profile(selected_brand)

    # Metric Cards
    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Reading Grade", prof["overall"]["reading_grade"])
    m2.metric("Avg Sentence Length", f"{prof['overall']['avg_sentence_length']} words")
    m3.metric("Vocabulary Richness", f"{prof['overall']['vocab_richness'] * 100:.1f}%")
    m4.metric("Second-Person Pronouns", f"{prof['overall']['second_person_rate'] * 100:.1f}%")

    st.markdown("#### Tone Archetype & Descriptors")
    for t in prof["tone"]["descriptors"]:
        st.markdown(f"<span class='tone-chip'>{t}</span>", unsafe_allow_html=True)

    col_chart1, col_chart2 = st.columns(2)
    with col_chart1:
        # Tone Distribution Chart
        tone_dist = prof["tone"].get("distribution", {})
        if tone_dist:
            fig_tone = px.pie(
                values=list(tone_dist.values()),
                names=list(tone_dist.keys()),
                title=f"{selected_brand} Tone Distribution",
                hole=0.4,
                color_discrete_sequence=px.colors.sequential.Plasma
            )
            fig_tone.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#e2e8f0")
            st.plotly_chart(fig_tone, use_container_width=True)

    with col_chart2:
        # Preferred vs Avoided Terms
        st.markdown("#### 📚 Signature Terminology Rules")
        st.markdown("**Preferred Signature Words:**")
        for term in prof["terminology"]["preferred_terms"]:
            st.markdown(f"<span class='tone-chip'>✓ {term}</span>", unsafe_allow_html=True)
        st.markdown("**Strictly Avoided / Banned Terms:**")
        for term in prof["terminology"]["avoided_terms"]:
            st.markdown(f"<span class='tone-chip-avoid'>✕ {term}</span>", unsafe_allow_html=True)

        st.markdown("#### 📜 Core Style Rules")
        for r in prof.get("style_rules", []):
            st.markdown(f"- {r}")

# ── Tab 3: Brand Memory ───────────────────────────────────────────────────────
with tab3:
    st.markdown(f"### 🧠 Historical Memory & Decision Log")
    st.caption("Replayed from persistent SQLite storage. Decisions survive application restarts.")

    col_srch, col_rst = st.columns([4, 1])
    with col_srch:
        search_q = st.text_input("Search Stored Memory Records", placeholder="Search by keyword or rule...")
    with col_rst:
        st.write("")
        st.write("")
        if st.button("🗑️ Reset Brand Memory", type="secondary"):
            memory.reset(selected_brand)
            st.warning(f"Memory reset for {selected_brand}!")

    decisions = DecisionLog.get_decisions(brand=selected_brand)
    if search_q:
        decisions = [d for d in decisions if search_q.lower() in (d.get("statement", "") + d.get("feedback", "")).lower()]

    if decisions:
        df_dec = pd.DataFrame(decisions)[["timestamp", "decision", "format", "statement", "feedback"]]
        st.dataframe(df_dec, use_container_width=True)
    else:
        st.info("No decision records found. Approve or reject copy in Content Studio to build memory!")

# ── Tab 4: Evaluation & Ablation Study ─────────────────────────────────────────
with tab4:
    st.markdown("### 📊 PRD 4-Condition Ablation Benchmark")
    st.caption("Evaluation across 64 generations comparing (A) No Context, (B) Profile, (C) Examples, and (D) Full Memory.")

    csv_path = RESULTS_DIR / "ablation.csv"
    if csv_path.exists():
        df_ab = pd.read_csv(csv_path)

        # Bar chart of Mean Composite Score
        df_summary = df_ab.groupby(["condition", "brand"])["composite"].mean().reset_index()
        fig_ab = px.bar(
            df_summary,
            x="condition",
            y="composite",
            color="brand",
            barmode="group",
            title="Composite Voice Consistency by Ablation Layer",
            labels={"composite": "Mean Composite Score", "condition": "Experimental Layer"},
            color_discrete_map={"Mailchimp": "#f59e0b", "Stripe": "#6366f1"}
        )
        fig_ab.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#e2e8f0", yaxis_range=[0, 1])
        st.plotly_chart(fig_ab, use_container_width=True)

        st.markdown("#### Detailed 64-Run Scores Table")
        st.dataframe(df_ab, use_container_width=True)
    else:
        st.info("Ablation dataset not generated yet. Run `python scripts/run_ablation.py` to generate it.")

    st.divider()
    st.markdown("### 🧪 Scripted Memory Scenario Proof")
    json_path = RESULTS_DIR / "memory_test.json"
    if json_path.exists():
        with open(json_path, "r", encoding="utf-8") as f:
            mem_data = json.load(f)

        c_before, c_after = st.columns(2)
        with c_before:
            st.error(f"❌ Before Memory (Score: {int(mem_data['before_memory']['composite_score']*100)}%)")
            st.markdown(f"*{mem_data['before_memory']['output']}*")
            st.caption(f"Feedback Triggered: {mem_data['before_memory']['feedback']}")
        with c_after:
            st.success(f"✅ After Memory Feedback (Score: {int(mem_data['after_memory']['composite_score']*100)}%)")
            st.markdown(f"*{mem_data['after_memory']['output']}*")
            st.caption(f"Rule Applied: {mem_data['after_memory']['applied_rule']}")

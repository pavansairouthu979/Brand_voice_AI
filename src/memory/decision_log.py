"""Persistent Decision Log (SQLite) for Editorial Decisions."""
import sqlite3
import json
import uuid
import time
from typing import List, Dict, Any, Optional
from pathlib import Path
from config import MEMORY_STORE_DIR

DB_PATH = MEMORY_STORE_DIR / "decisions.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS editorial_decisions (
        id TEXT PRIMARY KEY,
        brand TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        format TEXT NOT NULL,
        request TEXT,
        output TEXT,
        decision TEXT NOT NULL,
        feedback TEXT,
        edited_text TEXT,
        statement TEXT
    )
    """)
    conn.commit()
    conn.close()

init_db()

class DecisionLog:
    """Logs every approve/reject/edit decision and provides replay."""

    @staticmethod
    def log_decision(
        brand: str,
        decision: str, # approved | rejected | edited | pending_approval
        format_type: str = "general",
        request: str = "",
        output: str = "",
        feedback: str = "",
        edited_text: str = ""
    ) -> Dict[str, Any]:
        """Converts feedback to natural language statement and stores in DB."""
        doc_id = str(uuid.uuid4())
        ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        
        # Turn decision into statement
        if decision == "approved":
            statement = f"Approved copy pattern for {format_type}: '{output[:120]}...'"
        elif decision == "rejected":
            statement = f"Rejected copy for {format_type}: feedback '{feedback}'. Rule: avoid this style."
        elif decision == "pending_approval":
            statement = f"Pending admin approval for {format_type}: '{output[:120]}...'"
        else: # edited
            statement = f"Revision rule for {format_type}: replaced with '{edited_text[:120]}...'"

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("""
        INSERT INTO editorial_decisions 
        (id, brand, timestamp, format, request, output, decision, feedback, edited_text, statement)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (doc_id, brand.lower(), ts, format_type, request, output, decision, feedback, edited_text, statement))
        conn.commit()
        conn.close()

        return {
            "id": doc_id,
            "brand": brand.lower(),
            "timestamp": ts,
            "format": format_type,
            "request": request,
            "output": output,
            "decision": decision,
            "feedback": feedback,
            "edited_text": edited_text,
            "statement": statement
        }

    @staticmethod
    def update_decision(
        doc_id: str,
        decision: str, # approved | rejected | edited
        feedback: str = "",
        edited_text: str = ""
    ) -> Optional[Dict[str, Any]]:
        """Updates a pending decision to approved, rejected, or edited."""
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM editorial_decisions WHERE id = ?", (doc_id,))
        row = cursor.fetchone()
        if not row:
            conn.close()
            return None
        
        rec = dict(row)
        format_type = rec.get("format", "general")
        output = edited_text if edited_text else rec.get("output", "")
        
        if decision == "approved":
            statement = f"Approved copy pattern for {format_type}: '{output[:120]}...'"
        elif decision == "rejected":
            statement = f"Rejected copy for {format_type}: feedback '{feedback}'. Rule: avoid this style."
        else:
            statement = f"Revision rule for {format_type}: replaced with '{edited_text[:120]}...'"
            
        cursor.execute("""
        UPDATE editorial_decisions
        SET decision = ?, feedback = ?, edited_text = ?, statement = ?
        WHERE id = ?
        """, (decision, feedback, edited_text, statement, doc_id))
        conn.commit()
        conn.close()
        rec["decision"] = decision
        rec["feedback"] = feedback
        rec["edited_text"] = edited_text
        rec["statement"] = statement
        return rec

    @staticmethod
    def get_decisions(brand: Optional[str] = None) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        if brand:
            cursor.execute("SELECT * FROM editorial_decisions WHERE brand = ? ORDER BY timestamp DESC", (brand.lower(),))
        else:
            cursor.execute("SELECT * FROM editorial_decisions ORDER BY timestamp DESC")
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def clear_brand(brand: str) -> None:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM editorial_decisions WHERE brand = ?", (brand.lower(),))
        conn.commit()
        conn.close()

"""Example indexer and semantic retriever for real brand passages."""
import re
from typing import List, Dict, Any, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

class ExampleIndex:
    """Stores chunked brand passages and retrieves relevant real examples via vector similarity."""

    def __init__(self):
        self.chunks: List[Dict[str, Any]] = []
        self.vectorizer: Optional[TfidfVectorizer] = None
        self.matrix = None

    def chunk_text(self, text: str, chunk_words: int = 180) -> List[str]:
        """Splits raw text into ~150-250 word passages."""
        words = text.split()
        chunks = []
        for i in range(0, len(words), chunk_words):
            chunk = " ".join(words[i : i + chunk_words])
            if len(chunk.split()) >= 40:
                chunks.append(chunk)
        return chunks

    def add_page(self, brand: str, page_type: str, markdown: str) -> None:
        """Chunks and stores a page in the index."""
        raw_chunks = self.chunk_text(markdown)
        for c in raw_chunks:
            self.chunks.append({
                "brand": brand.lower(),
                "page_type": page_type,
                "text": c
            })

    def build_index(self) -> None:
        """Fits vector space representation for fast similarity lookup."""
        if not self.chunks:
            return
        texts = [c["text"] for c in self.chunks]
        self.vectorizer = TfidfVectorizer(stop_words="english")
        self.matrix = self.vectorizer.fit_transform(texts)

    def retrieve_examples(self, brand: str, query: str, page_type: Optional[str] = None, k: int = 3) -> List[str]:
        """Retrieves top k authentic passages matching query and brand."""
        if not self.chunks:
            return []

        brand_key = brand.lower()
        candidates = [
            (i, c) for i, c in enumerate(self.chunks)
            if c["brand"] == brand_key and (page_type is None or c["page_type"] == page_type)
        ]
        if not candidates:
            # Fallback to any brand passage
            candidates = [(i, c) for i, c in enumerate(self.chunks) if c["brand"] == brand_key]
        if not candidates:
            return []

        if self.vectorizer is not None and self.matrix is not None:
            try:
                q_vec = self.vectorizer.transform([query])
                cand_indices = [idx for idx, _ in candidates]
                sub_matrix = self.matrix[cand_indices]
                sims = cosine_similarity(q_vec, sub_matrix)[0]

                scored = sorted(zip(candidates, sims), key=lambda x: x[1], reverse=True)
                return [c["text"] for (_, c), s in scored[:k]]
            except Exception:
                pass

        return [c["text"] for _, c in candidates[:k]]

example_index = ExampleIndex()

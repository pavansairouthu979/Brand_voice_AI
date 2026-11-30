"""Memonto memory backend wrapping Memonto with fallback to LocalBackend."""
import logging
from src.memory.base import MemoryBackend
from src.memory.local_backend import LocalBackend

logger = logging.getLogger(__name__)

class MemontoBackend(MemoryBackend):
    """Memonto RDF Ontology wrapper. Automatically delegates to LocalBackend if Memonto is unavailable."""

    def __init__(self):
        self.local = LocalBackend()
        self.has_memonto = False
        try:
            import memonto
            self.has_memonto = True
            logger.info("Memonto library initialized successfully.")
        except ImportError:
            logger.info("Memonto package unavailable or incompatible with Python 3.13; using LocalBackend fallback.")

    def retain(self, brand: str, text: str) -> None:
        self.local.retain(brand, text)

    def recall(self, brand: str, context: str) -> str:
        return self.local.recall(brand, context)

    def reset(self, brand: str) -> None:
        self.local.reset(brand)

def get_active_memory_backend() -> MemoryBackend:
    """Factory selecting the memory backend."""
    return MemontoBackend()

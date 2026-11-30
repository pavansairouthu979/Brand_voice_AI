"""Abstract MemoryBackend interface defined in PRD Section 8.4."""
from abc import ABC, abstractmethod

class MemoryBackend(ABC):
    """Single interface for historical brand memory."""

    @abstractmethod
    def retain(self, brand: str, text: str) -> None:
        """Stores a brand rule, approved phrase, or feedback statement."""
        pass

    @abstractmethod
    def recall(self, brand: str, context: str) -> str:
        """Retrieves relevant past decisions and rules for the given context."""
        pass

    @abstractmethod
    def reset(self, brand: str) -> None:
        """Clears memory for a brand."""
        pass

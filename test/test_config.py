import os
import unittest
from pathlib import Path
from unittest.mock import patch

from app.config import Settings


ROOT = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT / ".env"


class SettingsTests(unittest.TestCase):
    def test_loads_project_env_configuration(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            settings = Settings(_env_file=ENV_FILE)

        self.assertEqual(settings.embedding_provider, "gemini")
        self.assertEqual(settings.embedding_model, "gemini-embedding-001")
        self.assertEqual(settings.embedding_dim, 1024)
        self.assertEqual(settings.llm_provider, "gemini")
        self.assertEqual(settings.llm_model, "gemini-3.5-flash-lite")
        self.assertIs(settings.hitl_enabled, True)
        self.assertEqual(settings.memory_turns, 6)
        self.assertEqual(
            settings.pinecone_index_host, "Doc-Assure-Enterprise-RAG-index"
        )
        self.assertFalse(hasattr(settings, "bedrock_embed_model"))
        self.assertFalse(hasattr(settings, "bedrock_chat_model"))

    def test_parses_environment_overrides(self) -> None:
        with patch.dict(
            os.environ,
            {"HITL_ENABLED": "false", "MEMORY_TURNS": "3"},
            clear=True,
        ):
            settings = Settings(_env_file=ENV_FILE)

        self.assertIs(settings.hitl_enabled, False)
        self.assertEqual(settings.memory_turns, 3)


if __name__ == "__main__":
    unittest.main()

import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app import aws


class GeminiAwsCompatibilityTests(unittest.TestCase):
    def setUp(self) -> None:
        aws.client.cache_clear()

    def tearDown(self) -> None:
        aws.client.cache_clear()

    @patch("app.aws.genai.Client")
    def test_embed_uses_gemini_embedding_configuration(self, client_class: Mock) -> None:
        settings = SimpleNamespace(
            embedding_provider="gemini",
            embedding_model="gemini-embedding-001",
            embedding_dim=1024,
            llm_provider="gemini",
            llm_model="gemini-3.5-flash-lite",
            gemini_api_key="test-key",
        )
        models = client_class.return_value.models
        models.embed_content.return_value = SimpleNamespace(
            embeddings=[SimpleNamespace(values=[0.1, 0.2])]
        )

        with patch("app.aws.settings", return_value=settings):
            result = aws.embed("enterprise policy")

        self.assertEqual(result, [0.1, 0.2])
        call = models.embed_content.call_args
        self.assertEqual(call.kwargs["model"], "gemini-embedding-001")
        self.assertEqual(call.kwargs["contents"], "enterprise policy")
        self.assertEqual(call.kwargs["config"].output_dimensionality, 1024)
        self.assertEqual(call.kwargs["config"].task_type, "RETRIEVAL_DOCUMENT")

    @patch("app.aws.genai.Client")
    def test_answer_uses_gemini_chat_configuration(self, client_class: Mock) -> None:
        settings = SimpleNamespace(
            embedding_provider="gemini",
            embedding_model="gemini-embedding-001",
            embedding_dim=1024,
            llm_provider="gemini",
            llm_model="gemini-3.5-flash-lite",
            gemini_api_key="test-key",
        )
        client_class.return_value.models.generate_content.return_value = SimpleNamespace(
            text="Authorized answer [1]"
        )

        with patch("app.aws.settings", return_value=settings):
            result = aws.answer(
                "What is the policy?",
                "[1] Use approved data.",
                [{"role": "user", "content": "Previous question"}],
            )

        self.assertEqual(result, "Authorized answer [1]")
        call = client_class.return_value.models.generate_content.call_args
        self.assertEqual(call.kwargs["model"], "gemini-3.5-flash-lite")
        self.assertEqual(call.kwargs["config"].temperature, 0.1)
        self.assertEqual(call.kwargs["config"].max_output_tokens, 750)
        self.assertIn("EVIDENCE", call.kwargs["contents"])


if __name__ == "__main__":
    unittest.main()

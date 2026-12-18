import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai.errors import APIError

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def test_gemini_chat() -> bool:
    api_key = os.getenv("GEMINI_API_KEY")
    provider = os.getenv("LLM_PROVIDER", "").strip().lower()
    model = os.getenv("LLM_MODEL", "gemini-3.5-flash-lite")

    if not api_key:
        print("Gemini chat: FAIL - GEMINI_API_KEY is empty or missing")
        return False
    if provider != "gemini":
        print("Gemini chat: FAIL - LLM_PROVIDER must be gemini")
        return False

    client = None
    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model,
            contents="Explain RAG in one sentence.",
        )
        text = response.text
        if not text or not text.strip():
            raise ValueError("model returned an empty response")
    except (APIError, ValueError, TypeError, AttributeError) as error:
        print("Gemini chat: FAIL -", str(error))
        return False
    finally:
        if client is not None:
            client.close()

    print("Gemini chat: SUCCESS")
    print("Model:", model)
    print("Response:", text)
    return True


if __name__ == "__main__":
    sys.exit(0 if test_gemini_chat() else 1)

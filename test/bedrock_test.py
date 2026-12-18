import math
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import APIError

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

provider = os.getenv("EMBEDDING_PROVIDER", "").strip().lower()
model_name = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
expected_dimension = int(os.getenv("EMBEDDING_DIM", "1024"))


def test_gemini_embedding() -> bool:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("Gemini embedding: FAIL - GEMINI_API_KEY is empty or missing")
        return False
    if provider != "gemini":
        print("Gemini embedding: FAIL - EMBEDDING_PROVIDER must be gemini")
        return False

    texts = [
        "Enterprise RAG processes organizational documents.",
        "Qdrant stores vector embeddings for semantic retrieval.",
    ]

    client = None
    try:
        client = genai.Client(api_key=api_key)
        response = client.models.embed_content(
            model=model_name,
            contents=texts,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_DOCUMENT",
                output_dimensionality=expected_dimension,
            ),
        )
        embeddings = [item.values for item in response.embeddings]

        if len(embeddings) != len(texts):
            raise ValueError(
                "expected {} vectors, received {}".format(
                    len(texts), len(embeddings)
                )
            )
        if any(len(vector) != expected_dimension for vector in embeddings):
            actual_dimensions = [len(vector) for vector in embeddings]
            raise ValueError(
                "expected {} dimensions, received {}".format(
                    expected_dimension, actual_dimensions
                )
            )
        if any(
            not math.isfinite(float(value))
            for vector in embeddings
            for value in vector
        ):
            raise ValueError("embedding contains a non-finite value")
    except (APIError, ValueError, TypeError, AttributeError) as error:
        print("Gemini embedding: FAIL -", str(error))
        return False
    finally:
        if client is not None:
            client.close()

    print("Gemini embedding: SUCCESS")
    print("Number of vectors:", len(embeddings))
    print("Dimensions:", len(embeddings[0]))
    print("First five values:", embeddings[0][:5])
    return True


if __name__ == "__main__":
    sys.exit(0 if test_gemini_embedding() else 1)

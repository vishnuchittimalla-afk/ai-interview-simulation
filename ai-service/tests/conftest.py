"""Test configuration: never instantiate a real Gemini client."""
import json
import os
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

# Set test-only configuration BEFORE importing application modules.
# An empty key also prevents load_dotenv() from taking a real key from .env.
SERVICE_KEY = "fixture-internal-key-only-for-tests-123456"
os.environ["AI_SERVICE_KEY"] = SERVICE_KEY
os.environ["GEMINI_API_KEY"] = ""
os.environ["GEMINI_MODEL"] = "fixture-primary-model"
os.environ["GEMINI_FALLBACK_MODEL"] = "fixture-fallback-model"

from fastapi.testclient import TestClient
from app import main, gemini_service


@pytest.fixture
def headers():
    return {"X-Internal-API-Key": SERVICE_KEY}


@pytest.fixture
def assessment_payload():
    return {
        "role": "Software Development Engineer",
        "difficulty": "Intermediate",
        "question": "What is Java garbage collection?",
        "answer": "It reclaims unused memory.",
    }


@pytest.fixture
def question_payload():
    return {
        "role": "Software Development Engineer",
        "difficulty": "Intermediate",
        "skills": ["Java", "DBMS"],
        "question_count": 3,
    }


@pytest.fixture
def evaluation():
    return {
        "clarity": 80,
        "relevance": 90,
        "correctness": 100,
        "completeness": 70,
        "strengths": ["Clear explanation"],
        "suggestions": ["Add an example", "Explain trade-offs"],
        "feedback": "Good answer in the simulated assessment.",
    }


def response_for(data):
    return SimpleNamespace(text=json.dumps(data))


@pytest.fixture
def reply():
    return response_for


@pytest.fixture
def provider(monkeypatch, evaluation):
    """Replace both references to the SDK client with a controlled mock."""
    def generate(**kwargs):
        # Prompts are a fixed instruction followed by a JSON data object.
        payload = json.loads(kwargs["contents"].split("\n\n", 1)[1])
        if "question_count" in payload:
            skills = payload["skills"]
            return response_for({
                "questions": [
                    {
                        "skill": skills[index % len(skills)].lower(),
                        "question": f"Explain concept {index + 1} in {skills[index % len(skills)]}.",
                    }
                    for index in range(payload["question_count"])
                ]
            })
        return response_for(evaluation)

    generate_content = Mock(side_effect=generate)
    fake_client = SimpleNamespace(
        models=SimpleNamespace(generate_content=generate_content)
    )
    monkeypatch.setattr(main, "client", fake_client)
    monkeypatch.setattr(gemini_service, "client", fake_client)
    return generate_content


@pytest.fixture
def api(provider):
    # TestClient invokes the ASGI app in-process. No Uvicorn is needed.
    with TestClient(main.app) as client:
        yield client

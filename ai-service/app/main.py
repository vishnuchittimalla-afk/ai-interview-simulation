import re

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


app = FastAPI(
    title="InterviewAI NLP Service",
    description="Text analysis service for interview responses",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AssessmentRequest(BaseModel):
    role: str
    difficulty: str
    answer: str
    question: str | None = None


@app.get("/health")
def health_check():
    return {
        "message": "FastAPI NLP service is running"
    }


@app.post("/assess")
def assess_answer(request: AssessmentRequest):
    clean_answer = request.answer.strip()

    words = re.findall(r"\b[a-zA-Z]+\b", clean_answer.lower())
    word_count = len(words)

    sentences = [
        sentence for sentence in re.split(r"[.!?]+", clean_answer)
        if sentence.strip()
    ]
    sentence_count = len(sentences)

    unique_words = len(set(words))

    clarity_score = min(95, 45 + (sentence_count * 12) + (word_count // 4))
    relevance_score = min(95, 50 + (word_count // 2))
    completeness_score = min(95, 35 + word_count)
    vocabulary_score = min(95, 40 + (unique_words * 2))

    overall_score = round(
        (
            clarity_score
            + relevance_score
            + completeness_score
            + vocabulary_score
        ) / 4
    )

    suggestions = []

    if word_count < 25:
        suggestions.append(
            "Add more detail so the interviewer can understand your reasoning."
        )

    if sentence_count < 2:
        suggestions.append(
            "Use two or more complete sentences to make your answer clearer."
        )

    if unique_words < 15:
        suggestions.append(
            "Use more specific technical words and examples from your projects."
        )

    if not suggestions:
        suggestions.append(
            "Good answer structure. Add a practical project example for an even stronger response."
        )

    return {
        "role": request.role,
        "difficulty": request.difficulty,
        "word_count": word_count,
        "sentence_count": sentence_count,
        "unique_word_count": unique_words,
        "overall_score": overall_score,
        "scores": {
            "clarity": clarity_score,
            "relevance": relevance_score,
            "completeness": completeness_score,
            "vocabulary": vocabulary_score,
        },
        "suggestions": suggestions,
    }
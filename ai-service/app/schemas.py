
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    Field,
    ConfigDict,
    StringConstraints,
    field_validator,
)


# ==========================================
# REUSABLE VALIDATION TYPES
# ==========================================

Score = Annotated[
    float,
    Field(
        ge=0,
        le=100,
        strict=True,
        allow_inf_nan=False,
    ),
]

FeedbackText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=1000,
    ),
]

SkillText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=80,
    ),
]

QuestionText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=10,
        max_length=1000,
    ),
]

Difficulty = Literal[
    "Beginner",
    "Intermediate",
    "Advanced",
]


# ==========================================
# ASSESSMENT REQUEST
# ==========================================

class AssessmentRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    role: str = Field(
        min_length=2,
        max_length=100,
    )

    difficulty: str = Field(
        min_length=2,
        max_length=30,
    )

    question: str | None = Field(
        default=None,
        min_length=3,
        max_length=2000,
    )

    answer: str = Field(
        min_length=1,
        max_length=10000,
    )


# ==========================================
# LLM ASSESSMENT RESPONSE
# ==========================================

class LLMAssessment(BaseModel):

    model_config = ConfigDict(extra="forbid")

    clarity: Score

    relevance: Score

    correctness: Score

    completeness: Score

    strengths: list[FeedbackText] = Field(
        min_length=0,
        max_length=2,
    )

    suggestions: list[FeedbackText] = Field(
        min_length=2,
        max_length=2,
    )

    feedback: FeedbackText


# ==========================================
# FINAL ASSESSMENT RESPONSE
# ==========================================

class AssessmentScores(BaseModel):

    clarity: Score
    relevance: Score
    correctness: Score
    completeness: Score


class AssessmentResponse(BaseModel):

    role: str
    difficulty: str

    word_count: int = Field(ge=0)

    overall_score: Score

    scores: AssessmentScores

    strengths: list[FeedbackText]

    suggestions: list[FeedbackText]

    feedback: FeedbackText


# ==========================================
# QUESTION GENERATION REQUEST
# ==========================================

class QuestionGenerationRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )

    role: str = Field(
        min_length=2,
        max_length=100,
    )

    skills: list[SkillText] = Field(
        min_length=1,
        max_length=5,
    )

    difficulty: Difficulty

    question_count: Literal[3, 5, 10] = 5


    @field_validator("skills")
    @classmethod
    def validate_skills(cls, skills):

        normalized = [
            skill.casefold()
            for skill in skills
        ]

        if len(normalized) != len(set(normalized)):
            raise ValueError(
                "Duplicate skills are not allowed."
            )

        return skills


# ==========================================
# RAW GEMINI QUESTION RESPONSE
# ==========================================

class GeneratedQuestion(BaseModel):

    model_config = ConfigDict(extra="forbid")

    skill: SkillText

    question: QuestionText


class LLMQuestionResponse(BaseModel):

    model_config = ConfigDict(extra="forbid")

    questions: list[GeneratedQuestion] = Field(
        min_length=3,
        max_length=10,
    )


# ==========================================
# FINAL QUESTION GENERATION RESPONSE
# ==========================================

class InterviewQuestion(BaseModel):

    id: int = Field(ge=1)

    skill: SkillText

    question: QuestionText


class QuestionGenerationResponse(BaseModel):

    role: str

    skills: list[SkillText]

    difficulty: Difficulty

    question_count: Literal[3, 5, 10]

    questions: list[InterviewQuestion]

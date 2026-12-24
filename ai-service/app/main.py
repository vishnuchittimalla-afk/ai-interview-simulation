import time

from fastapi import FastAPI, HTTPException
from fastapi import Depends
from fastapi.responses import JSONResponse
from app.security import require_service_key

from .config import (
    APP_VERSION,
    ASSESSMENT_VERSION,
    ALLOWED_ORIGINS,
    GEMINI_MODEL,
    GEMINI_FALLBACK_MODEL,
    SCORING_WEIGHTS,
    logger,
)

from .schemas import (
    AssessmentRequest,
    AssessmentResponse,
    QuestionGenerationRequest,
    QuestionGenerationResponse,
)

from .gemini_service import (
    client,
    GeminiServiceError,
    GeminiTimeoutError,
)

from .assessment_service import (
    assess_interview_answer,
)

from .question_generator import (
    generate_interview_questions,
)


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="InterviewAI NLP Service",

    description=(
        "AI-powered interview question generation "
        "and response assessment service."
    ),

    version=APP_VERSION,
)


# ==========================================
# CORS CONFIGURATION
# ==========================================



# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health_check():

    return {
        "message": "FastAPI NLP service is running",
        "version": APP_VERSION,
        "assessment_version": ASSESSMENT_VERSION,
        "llm": "Gemini",
        "model": GEMINI_MODEL,
        "fallback_model": GEMINI_FALLBACK_MODEL,
        "fallback_configured": (
            GEMINI_MODEL != GEMINI_FALLBACK_MODEL
        ),
        "api_configured": client is not None,
        "scoring_weights": SCORING_WEIGHTS,

        "features": [
            "answer_assessment",
            "question_generation",
        ],
    }


@app.get("/ready")
def readiness_check():
    ready = client is not None
    return JSONResponse(
        status_code=200 if ready else 503,
        content={
            "status": "ready" if ready else "not_ready",
            "provider_configured": ready,
        },
    )


# ==========================================
# ASSESSMENT ENDPOINT
# ==========================================

@app.post(
    "/assess",
    response_model=AssessmentResponse,
    dependencies=[Depends(require_service_key)],
    tags=["Assessment"],
)
def assess_answer(
    request: AssessmentRequest,
):

    if client is None:

        raise HTTPException(
            status_code=503,
            detail="AI assessment service is not configured.",
        )

    if not request.question:

        raise HTTPException(
            status_code=400,
            detail="Interview question is required for assessment.",
        )

    start_time = time.perf_counter()

    try:

        result = assess_interview_answer(
            request
        )

        logger.info(
            "Assessment completed in %.2f seconds | "
            "Overall score: %.2f",
            time.perf_counter() - start_time,
            result.overall_score,
        )

        return result

    except GeminiTimeoutError:

        raise HTTPException(
            status_code=504,
            detail=(
                "AI assessment timed out. "
                "Please try again."
            ),
        )

    except GeminiServiceError:

        logger.error(
            "AI assessment provider failed"
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "The AI assessment service "
                "could not process the answer."
            ),
        )

    except Exception:

        logger.error(
            "Unexpected internal assessment error"
        )

        raise HTTPException(
            status_code=500,
            detail="An unexpected internal error occurred.",
        )


# ==========================================
# QUESTION GENERATION ENDPOINT
# ==========================================

@app.post(
    "/generate-questions",
    response_model=QuestionGenerationResponse,
    dependencies=[Depends(require_service_key)],
    tags=["Question Generation"],
)
def generate_questions(
    request: QuestionGenerationRequest,
):

    if client is None:

        raise HTTPException(
            status_code=503,
            detail=(
                "AI question generation service "
                "is not configured."
            ),
        )

    start_time = time.perf_counter()

    try:

        result = generate_interview_questions(
            request
        )

        logger.info(
            "Generated %d interview questions in %.2f seconds",
            result.question_count,
            time.perf_counter() - start_time,
        )

        return result

    except GeminiTimeoutError:

        logger.warning(
            "Question generation timed out"
        )

        raise HTTPException(
            status_code=504,
            detail=(
                "Question generation timed out. "
                "Please try again."
            ),
        )

    except GeminiServiceError:

        logger.error(
            "Question generation provider failed"
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "The AI service could not generate "
                "interview questions."
            ),
        )

    except Exception:

        logger.error(
            "Unexpected question generation error"
        )

        raise HTTPException(
            status_code=500,
            detail="An unexpected internal error occurred.",
        )

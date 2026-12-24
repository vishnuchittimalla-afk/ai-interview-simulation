import os
import logging

from dotenv import load_dotenv
load_dotenv()

AI_SERVICE_KEY = os.getenv("AI_SERVICE_KEY", "")

if len(AI_SERVICE_KEY.encode("utf-8")) < 32:
    raise RuntimeError(
        "AI_SERVICE_KEY must contain at least 32 bytes."
    )

# ==========================================
# GEMINI CONFIGURATION
# ==========================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.5-flash-lite",
)

GEMINI_FALLBACK_MODEL = os.getenv(
    "GEMINI_FALLBACK_MODEL",
    "gemini-3.5-flash",
)

GEMINI_TIMEOUT = 30000


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

APP_VERSION = "2.1.0"

ASSESSMENT_VERSION = "2.0.0"

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173",
    ).split(",")
    if origin.strip()
]


# ==========================================
# SCORING CONFIGURATION
# ==========================================

SCORING_WEIGHTS = {
    "correctness": 0.35,
    "relevance": 0.25,
    "clarity": 0.20,
    "completeness": 0.20,
}


# ==========================================
# LOGGING CONFIGURATION
# ==========================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger("interview-ai")

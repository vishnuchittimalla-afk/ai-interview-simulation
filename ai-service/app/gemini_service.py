
import time
import httpx

try:
    import httpx2
except ImportError:
    httpx2 = None

from typing import TypeVar, Callable

from google import genai
from google.genai import types, errors

from pydantic import BaseModel, ValidationError

from .config import (
    GEMINI_API_KEY,
    GEMINI_MODEL,
    GEMINI_FALLBACK_MODEL,
    GEMINI_TIMEOUT,
    logger,
)


TIMEOUT_ERRORS = (httpx.TimeoutException, TimeoutError)
TRANSPORT_ERRORS = (httpx.TransportError,)

if httpx2 is not None:
    TIMEOUT_ERRORS += (httpx2.TimeoutException,)
    TRANSPORT_ERRORS += (httpx2.TransportError,)


# ==========================================
# GEMINI CLIENT
# ==========================================

client = (
    genai.Client(
        api_key=GEMINI_API_KEY,
        http_options=types.HttpOptions(
            timeout=GEMINI_TIMEOUT,
            retry_options=types.HttpRetryOptions(
                attempts=2,
                initial_delay=2.0,
                max_delay=8.0,
                exp_base=2.0,
                http_status_codes=[503],
            ),
        ),
    )
    if GEMINI_API_KEY
    else None
)


# ==========================================
# CUSTOM EXCEPTIONS
# ==========================================

class GeminiServiceError(Exception):
    pass


class GeminiTimeoutError(GeminiServiceError):
    pass


# ==========================================
# GENERIC RESPONSE TYPE
# ==========================================

T = TypeVar("T", bound=BaseModel)


# ==========================================
# REUSABLE STRUCTURED GENERATION
# ==========================================

def generate_structured_response(
    *,
    prompt: str,
    system_instruction: str,
    response_schema: dict,
    response_model: type[T],
    operation: str,
    temperature: float = 0.2,
    validator: Callable[[T], None] | None = None,
) -> T:

    if client is None:
        raise GeminiServiceError(
            "Gemini client is not configured."
        )

    models = list(
        dict.fromkeys([
            GEMINI_MODEL,
            GEMINI_FALLBACK_MODEL,
        ])
    )

    fallback_codes = {
        404,
        408,
        429,
        500,
        502,
        503,
        504,
        529,
    }

    last_error = None

    for index, model in enumerate(models):

        start_time = time.perf_counter()

        try:

            logger.info(
                "%s | Trying Gemini model: %s",
                operation,
                model,
            )

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config={
                    "system_instruction": system_instruction,
                    "response_mime_type": "application/json",
                    "response_json_schema": response_schema,
                    "temperature": temperature,
                },
            )

            if not response.text:
                raise ValueError(
                    "Gemini returned an empty response."
                )

            result = response_model.model_validate_json(
                response.text
            )

            # Optional operation-specific validation
            if validator is not None:
                validator(result)

            logger.info(
                "%s | Generated using %s in %.2f seconds",
                operation,
                model,
                time.perf_counter() - start_time,
            )

            return result

        except errors.APIError as error:

            last_error = error

            logger.warning(
                "%s | Model %s failed with API status %s",
                operation,
                model,
                error.code,
            )

            if error.code not in fallback_codes:

                raise GeminiServiceError(
                    "Gemini API request failed."
                ) from error

        except TIMEOUT_ERRORS as error:

            last_error = error

            logger.warning(
                "%s | Model %s timed out after %.2f seconds",
                operation,
                model,
                time.perf_counter() - start_time,
            )

        except TRANSPORT_ERRORS as error:

            last_error = error

            logger.warning(
                "%s | Network error contacting %s",
                operation,
                model,
            )

        except (ValidationError, ValueError) as error:

            last_error = error

            logger.warning(
                "%s | Invalid response from %s",
                operation,
                model,
            )

        if index < len(models) - 1:

            logger.info(
                "%s | Switching to fallback model: %s",
                operation,
                models[index + 1],
            )

    if isinstance(
        last_error,
        TIMEOUT_ERRORS,
    ) or (
        isinstance(last_error, errors.APIError)
        and last_error.code in {408, 504}
    ):

        raise GeminiTimeoutError(
            "Gemini provider timed out."
        ) from last_error

    raise GeminiServiceError(
        "All configured Gemini models failed."
    ) from last_error

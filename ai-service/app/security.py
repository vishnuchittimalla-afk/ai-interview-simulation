
import secrets

from fastapi import Header, HTTPException

from app.config import AI_SERVICE_KEY


def require_service_key(
    x_internal_api_key: str | None = Header(
        default=None,
        alias="X-Internal-API-Key"
    )
):
    if not x_internal_api_key:
        raise HTTPException(
            status_code=401,
            detail="Service authentication required."
        )

    if not secrets.compare_digest(
        x_internal_api_key.encode("utf-8"),
        AI_SERVICE_KEY.encode("utf-8")
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid service credentials."
        )

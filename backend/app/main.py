from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes_assistant import router as assistant_router
from app.api.routes_cases import router as cases_router
from app.api.routes_workspaces import router as workspaces_router
from app.core.config import settings
from app.services.rate_limiter import RateLimitExceededError
from app.services.sample_case import load_sample_case

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("covertrace")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Pre-seed repeatable synthetic sample case if sample PDFs are present
    try:
        if settings.SAMPLE_PDFS_DIR.exists():
            load_sample_case(run_reset=False)
            logger.info("Sample case CT-2048 ready.")
    except Exception as exc:
        logger.warning("Could not pre-seed sample case: %s", type(exc).__name__)
    yield


app = FastAPI(
    title="CoverTrace AI API",
    description="Evidence-first health insurance claim auditing and multilingual communication agent.",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(cases_router)
app.include_router(workspaces_router)
app.include_router(assistant_router)


@app.exception_handler(RateLimitExceededError)
async def rate_limit_handler(_request: Request, exc: RateLimitExceededError):
    return JSONResponse(
        status_code=429,
        content={
            "error": {
                "code": exc.code,
                "message": exc.message,
                "retry_after_seconds": exc.retry_after_seconds,
            }
        },
        headers={
            "Retry-After": str(exc.retry_after_seconds),
            "RateLimit-Limit": str(exc.limit),
            "RateLimit-Remaining": str(exc.remaining),
            "RateLimit-Reset": str(exc.reset_epoch),
        },
    )


@app.exception_handler(Exception)
async def safe_exception_handler(_request: Request, exc: Exception):
    logger.error("Unhandled error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred. Please retry."},
    )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/ready")
def ready():
    from app.core.supabase_client import supabase_adapter
    return {
        "status": "ready",
        "version": settings.APP_VERSION,
        "gemini_configured": settings.has_gemini_key,
        "gemini_model": settings.GEMINI_MODEL,
        "supabase_configured": supabase_adapter.configured,
        "runtime_mode": "gemini_function_calling" if settings.has_gemini_key else "deterministic_fallback",
        "sample_pdfs_available": settings.SAMPLE_PDFS_DIR.exists(),
    }

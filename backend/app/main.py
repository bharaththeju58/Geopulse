from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import CORS_ORIGINS, MAX_PAYLOAD_BYTES
from app.routes import ai, compare, health, layers, population, proposals, scenarios, simulate

app = FastAPI(
    title="GeoPulse Spatial Impact API",
    description="FastAPI + PostGIS backend for urban development impact analysis in Coimbatore, Tamil Nadu.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def limit_request_size(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > MAX_PAYLOAD_BYTES:
        return JSONResponse(
            status_code=413,
            content={"detail": f"Request payload exceeds {MAX_PAYLOAD_BYTES} byte limit."},
        )
    return await call_next(request)


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {exc}"},
    )


app.include_router(health.router)
app.include_router(layers.router)
app.include_router(population.router)
app.include_router(scenarios.router)
app.include_router(proposals.router)
app.include_router(simulate.router)
app.include_router(compare.router)
app.include_router(ai.router)
@app.get("/")
async def root():
    return {
        "message": "GeoPulse API is running successfully!",
        "status": "Live",
        "docs": "/docs"
    }
@app.get("/health")
async def simple_health():
    return {"status": "ok"}

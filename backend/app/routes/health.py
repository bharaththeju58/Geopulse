from __future__ import annotations

from fastapi import APIRouter

from app.config import DATASET_VERSION
from app.database import verify_database_connection

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    db_ok, postgis_version, db_error = verify_database_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "database_connected": db_ok,
        "postgis_version": postgis_version,
        "dataset_version": DATASET_VERSION,
        "error": db_error,
    }

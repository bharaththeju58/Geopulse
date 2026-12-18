from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")

DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@localhost:5432/geopulse",
)
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
DATASET_VERSION: str = os.getenv("DATASET_VERSION", "2026-12-15-coimbatore-v1")
MAX_PAYLOAD_BYTES: int = int(os.getenv("MAX_PAYLOAD_BYTES", str(1024 * 1024)))

CORS_ORIGINS: list[str] = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

# Study area extent in EPSG:4326 [minLng, minLat, maxLng, maxLat]
COIMBATORE_STUDY_BBOX = (76.65568, 10.21947, 77.29746, 11.40644)
METRIC_SRID = 32643
GEOJSON_SRID = 4326
MOBILITY_BUFFER_METRES = 500.0
SCENARIOS_DIR = PROJECT_ROOT / "datasets" / "study_area" / "scenarios"
DATASETS_PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
DATASETS_MANIFEST_PATH = PROJECT_ROOT / "datasets" / "metadata" / "dataset_manifest.json"

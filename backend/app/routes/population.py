from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api/population", tags=["population"])

PROJECT_ROOT = Path(__file__).resolve().parents[3]
HEATMAP_PATH = (
    PROJECT_ROOT
    / "datasets"
    / "processed"
    / "population"
    / "coimbatore_ghsl_population_2025_heatmap.png"
)


@router.get("/heatmap.png")
def get_population_heatmap():
    if not HEATMAP_PATH.is_file():
        raise HTTPException(status_code=404, detail="GHSL 2025 population heatmap not found.")
    return FileResponse(
        path=HEATMAP_PATH,
        media_type="image/png",
        filename="coimbatore_ghsl_population_2025_heatmap.png",
    )

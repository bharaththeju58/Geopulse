from __future__ import annotations

import json
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import COIMBATORE_STUDY_BBOX, DATASETS_MANIFEST_PATH
from app.database import get_db

router = APIRouter(prefix="/api", tags=["layers"])

LAYER_TABLE_MAP = {
    "buildings": ("buildings", "osm_id, name, building_type, source"),
    "roads": ("roads", "osm_id, name, highway_type, source"),
    "green_spaces": ("green_spaces", "osm_id, name, landcover, source"),
    "waterbodies": ("waterbodies", "osm_id, name, water_type, source"),
    "existing_transport": ("existing_stations", "osm_id, name, transport_type, source"),
    "population_grids": ("population_grids", "cell_id, population, source"),
    "hazard_zones": ("hazard_zones", "hazard_type, severity, source"),
}


@router.get("/layers")
def list_layers(db: Session = Depends(get_db)) -> dict[str, Any]:
    rows = (
        db.execute(
            text(
                """
                SELECT layer_id, name, source_provider, dataset_version, crs, feature_count, is_available, notes
                FROM dataset_catalog
                ORDER BY layer_id
                """
            )
        )
        .mappings()
        .all()
    )
    if rows:
        return {"layers": [dict(r) for r in rows]}

    # Fallback to inspected dataset_manifest.json if catalog has not been populated yet
    if DATASETS_MANIFEST_PATH.exists():
        manifest = json.loads(DATASETS_MANIFEST_PATH.read_text(encoding="utf-8"))
        return {"layers": manifest.get("datasets", []), "source": "manifest_fallback"}
    return {"layers": []}


@router.get("/layers/{layer_id}/features")
def get_layer_features(
    layer_id: str,
    bbox: str | None = Query(
        default=None,
        description="Viewport bbox as minLng,minLat,maxLng,maxLat in EPSG:4326",
    ),
    limit: int = Query(default=600, ge=1, le=2000),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return viewport-clipped GeoJSON features for the requested layer."""
    if layer_id not in LAYER_TABLE_MAP:
        raise HTTPException(status_code=404, detail=f"Unknown geographic layer '{layer_id}'.")

    table_name, prop_cols = LAYER_TABLE_MAP[layer_id]

    if bbox:
        parts = bbox.split(",")
        if len(parts) != 4:
            raise HTTPException(
                status_code=400, detail="bbox must contain 4 comma-separated numbers: minLng,minLat,maxLng,maxLat."
            )
        try:
            min_lng, min_lat, max_lng, max_lat = [float(p) for p in parts]
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="bbox coordinates must be numeric.") from exc
    else:
        min_lng, min_lat, max_lng, max_lat = COIMBATORE_STUDY_BBOX

    sql = text(
        f"""
        SELECT
            id,
            {prop_cols},
            ST_AsGeoJSON(geom)::json AS geometry
        FROM {table_name}
        WHERE ST_Intersects(
            geom,
            ST_MakeEnvelope(:min_lng, :min_lat, :max_lng, :max_lat, 4326)
        )
        LIMIT :limit
        """
    )

    rows = (
        db.execute(
            sql,
            {
                "min_lng": min_lng,
                "min_lat": min_lat,
                "max_lng": max_lng,
                "max_lat": max_lat,
                "limit": limit,
            },
        )
        .mappings()
        .all()
    )

    features = []
    for r in rows:
        row_dict = dict(r)
        geometry = row_dict.pop("geometry")
        features.append(
            {
                "type": "Feature",
                "properties": row_dict,
                "geometry": geometry,
            }
        )

    return {
        "type": "FeatureCollection",
        "layer_id": layer_id,
        "count": len(features),
        "clipped_bbox": [min_lng, min_lat, max_lng, max_lat],
        "features": features,
    }

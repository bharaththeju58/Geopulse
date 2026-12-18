from __future__ import annotations

import json
import math
from typing import Any

from app.config import COIMBATORE_STUDY_BBOX

try:
    from shapely.geometry import Point as ShapelyPoint
    from shapely.geometry import shape as shapely_shape
    from shapely.validation import explain_validity

    HAS_SHAPELY = True
except ImportError:
    HAS_SHAPELY = False

SUPPORTED_GEOMETRY_TYPES = {
    "Polygon",
    "MultiPolygon",
    "LineString",
    "MultiLineString",
    "Point",
}

MAX_VERTICES = 5000
MAX_GEOMETRY_JSON_BYTES = 250_000
# Allow a generous 0.25-degree regional margin around the core study bbox for Coimbatore planners
EXTENT_MARGIN_DEG = 0.25


class GeoJSONValidationError(ValueError):
    """Raised when an incoming GeoJSON geometry or station coordinate is invalid."""


def _iter_positions(coords: Any):
    if isinstance(coords, (list, tuple)):
        if coords and isinstance(coords[0], (int, float)):
            yield coords
        else:
            for item in coords:
                yield from _iter_positions(item)


def _segments_intersect(
    p1: tuple[float, float],
    p2: tuple[float, float],
    p3: tuple[float, float],
    p4: tuple[float, float],
) -> bool:
    def ccw(a: tuple[float, float], b: tuple[float, float], c: tuple[float, float]) -> float:
        return (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0])

    d1 = ccw(p3, p4, p1)
    d2 = ccw(p3, p4, p2)
    d3 = ccw(p1, p2, p3)
    d4 = ccw(p1, p2, p4)
    return ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and (
        (d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)
    )


def _pure_python_ring_is_simple(ring: list[Any]) -> bool:
    if len(ring) < 4 or ring[0] != ring[-1]:
        return False
    pts = [(float(p[0]), float(p[1])) for p in ring]
    edges = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    # Check non-adjacent edge intersections
    n = len(edges)
    for i in range(n):
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            if _segments_intersect(edges[i][0], edges[i][1], edges[j][0], edges[j][1]):
                return False
    return True


def validate_geojson_geometry(
    geometry: dict[str, Any],
    *,
    enforce_coimbatore_extent: bool = True,
) -> dict[str, Any]:
    """Validate GeoJSON geometry structure, [lng, lat] order, Shapely validity, and extent."""
    if not isinstance(geometry, dict):
        raise GeoJSONValidationError("Geometry must be a GeoJSON object.")

    geom_type = geometry.get("type")
    if geom_type not in SUPPORTED_GEOMETRY_TYPES:
        raise GeoJSONValidationError(
            f"Unsupported geometry type '{geom_type}'. Allowed: {sorted(SUPPORTED_GEOMETRY_TYPES)}."
        )

    coords = geometry.get("coordinates")
    if not coords:
        raise GeoJSONValidationError("Geometry coordinates cannot be empty.")

    raw_bytes = len(json.dumps(geometry).encode("utf-8"))
    if raw_bytes > MAX_GEOMETRY_JSON_BYTES:
        raise GeoJSONValidationError(
            f"Geometry payload exceeds maximum size ({MAX_GEOMETRY_JSON_BYTES} bytes)."
        )

    positions = list(_iter_positions(coords))
    if not positions:
        raise GeoJSONValidationError("Geometry contains no coordinate pairs.")
    if len(positions) > MAX_VERTICES:
        raise GeoJSONValidationError(
            f"Geometry vertex count ({len(positions)}) exceeds limit ({MAX_VERTICES})."
        )

    min_lng, min_lat, max_lng, max_lat = COIMBATORE_STUDY_BBOX
    for pos in positions:
        if len(pos) < 2:
            raise GeoJSONValidationError("Each coordinate must contain [longitude, latitude].")
        lng, lat = pos[0], pos[1]
        if not isinstance(lng, (int, float)) or not isinstance(lat, (int, float)):
            raise GeoJSONValidationError("Coordinates must be numeric [longitude, latitude].")
        if math.isnan(lng) or math.isnan(lat) or math.isinf(lng) or math.isinf(lat):
            raise GeoJSONValidationError("Coordinates cannot be NaN or infinite.")
        if not (-180.0 <= lng <= 180.0 and -90.0 <= lat <= 90.0):
            raise GeoJSONValidationError(
                f"Malformed WGS84 coordinate [{lng}, {lat}]. GeoJSON requires [longitude, latitude] order."
            )
        if enforce_coimbatore_extent:
            if not (
                min_lng - EXTENT_MARGIN_DEG <= lng <= max_lng + EXTENT_MARGIN_DEG
                and min_lat - EXTENT_MARGIN_DEG <= lat <= max_lat + EXTENT_MARGIN_DEG
            ):
                raise GeoJSONValidationError(
                    f"Coordinate [{lng}, {lat}] lies outside the Coimbatore study region."
                )

    if geom_type == "LineString" and len(coords) < 2:
        raise GeoJSONValidationError("LineString must contain at least 2 coordinates.")
    if geom_type == "Polygon" and (not coords[0] or len(coords[0]) < 4):
        raise GeoJSONValidationError("Polygon outer ring must contain at least 4 closed coordinates.")

    if HAS_SHAPELY:
        try:
            shp = shapely_shape(geometry)
        except Exception as exc:  # noqa: BLE001
            raise GeoJSONValidationError(f"Malformed GeoJSON geometry: {exc}") from exc
        if shp.is_empty:
            raise GeoJSONValidationError("Geometry cannot be empty.")
        if not shp.is_valid:
            reason = explain_validity(shp)
            raise GeoJSONValidationError(f"Invalid geometry: {reason}")
        if geom_type in ("Polygon", "MultiPolygon") and shp.area <= 0:
            raise GeoJSONValidationError("Polygon area must be greater than zero.")
    else:
        if geom_type == "Polygon" and not _pure_python_ring_is_simple(coords[0]):
            raise GeoJSONValidationError("Invalid polygon: ring must be closed and non-self-intersecting.")

    return geometry


def validate_station_coordinates(
    stations: list[dict[str, Any]],
    *,
    enforce_coimbatore_extent: bool = True,
) -> list[dict[str, Any]]:
    """Validate proposed station point coordinates [lng, lat]."""
    validated = []
    for idx, st in enumerate(stations):
        coords = st.get("coordinates")
        if not isinstance(coords, (list, tuple)) or len(coords) != 2:
            raise GeoJSONValidationError(
                f"Station #{idx + 1} must provide [longitude, latitude] coordinates."
            )
        point_geom = {"type": "Point", "coordinates": [float(coords[0]), float(coords[1])]}
        validate_geojson_geometry(
            point_geom, enforce_coimbatore_extent=enforce_coimbatore_extent
        )
        if HAS_SHAPELY:
            pt = ShapelyPoint(point_geom["coordinates"])
            if not pt.is_valid:
                raise GeoJSONValidationError(f"Station #{idx + 1} point is invalid.")
        validated.append(
            {
                "name": str(st.get("name") or f"Proposed Station {idx + 1}")[:255],
                "coordinates": point_geom["coordinates"],
            }
        )
    return validated

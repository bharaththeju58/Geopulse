#!/usr/bin/env python3
"""Fetch real OpenStreetMap datasets for the Coimbatore study area via Overpass API
and convert raw Overpass JSON into validated GeoJSON files in datasets/processed/.

Study area bbox (south, west, north, east): (10.995, 76.948, 11.022, 76.976)
"""

from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT_DIR / "datasets" / "raw"
PROCESSED_DIR = ROOT_DIR / "datasets" / "processed"
METADATA_DIR = ROOT_DIR / "datasets" / "metadata"

# (south, west, north, east)
BBOX = (10.985, 76.948, 11.022, 76.978)
OVERPASS_ENDPOINTS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

LAYER_QUERIES = {
    "buildings": {
        "subdir": "buildings",
        "query": f"""
[out:json][timeout:60];
(
  way["building"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
>;
out skel qt;
""".strip(),
        "geometry_mode": "polygon",
    },
    "roads": {
        "subdir": "roads",
        "query": f"""
[out:json][timeout:60];
(
  way["highway"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
>;
out skel qt;
""".strip(),
        "geometry_mode": "linestring",
    },
    "green_spaces": {
        "subdir": "green_spaces",
        "query": f"""
[out:json][timeout:60];
(
  way["leisure"~"park|garden|recreation_ground"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["landuse"~"forest|grass|meadow|recreation_ground|village_green"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["natural"~"wood|grassland"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
>;
out skel qt;
""".strip(),
        "geometry_mode": "polygon",
    },
    "waterbodies": {
        "subdir": "waterbodies",
        "query": f"""
[out:json][timeout:60];
(
  way["natural"="water"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["waterway"~"riverbank|canal|drain|stream"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["landuse"="reservoir"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
>;
out skel qt;
""".strip(),
        "geometry_mode": "polygon_or_line",
    },
    "existing_transport": {
        "subdir": "roads",
        "query": f"""
[out:json][timeout:60];
(
  node["highway"="bus_stop"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  node["public_transport"~"station|stop_position|platform"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  node["railway"~"station|halt"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
""".strip(),
        "geometry_mode": "point",
    },
}


def fetch_overpass(query: str) -> tuple[dict, str]:
    data = urllib.parse.urlencode({"data": query}).encode("utf-8")
    last_error = None
    for endpoint in OVERPASS_ENDPOINTS:
        for attempt in range(2):
            try:
                req = urllib.request.Request(
                    endpoint,
                    data=data,
                    headers={"User-Agent": "GeoPulse-Coimbatore-Research/1.0"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=75) as resp:
                    return json.loads(resp.read().decode("utf-8")), endpoint
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                last_error = f"{endpoint}: {exc}"
                time.sleep(2)
    raise RuntimeError(f"All Overpass endpoints failed. Last error: {last_error}")


def point_in_bbox(lng: float, lat: float) -> bool:
    return BBOX[1] <= lng <= BBOX[3] and BBOX[0] <= lat <= BBOX[2]


def overpass_to_geojson(raw: dict, layer_name: str, mode: str) -> dict:
    nodes: dict[int, tuple[float, float]] = {}
    features = []

    for el in raw.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = (float(el["lon"]), float(el["lat"]))

    for el in raw.get("elements", []):
        el_type = el.get("type")
        tags = el.get("tags", {})
        if not tags:
            continue

        if mode == "point" and el_type == "node":
            lng = float(el["lon"])
            lat = float(el["lat"])
            if not point_in_bbox(lng, lat):
                continue
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "osm_id": f"node/{el['id']}",
                        "name": tags.get("name") or tags.get("ref") or "Unnamed Transit Stop",
                        "transport_type": tags.get("railway")
                        or tags.get("public_transport")
                        or tags.get("highway")
                        or "station",
                        "source": "OpenStreetMap (Overpass API)",
                    },
                    "geometry": {"type": "Point", "coordinates": [lng, lat]},
                }
            )
        elif el_type == "way":
            nd_refs = el.get("nodes", [])
            coords = [list(nodes[nid]) for nid in nd_refs if nid in nodes]
            if len(coords) < 2:
                continue

            if not any(point_in_bbox(c[0], c[1]) for c in coords):
                continue

            is_closed = len(coords) >= 4 and coords[0] == coords[-1]
            if mode == "polygon":
                if not is_closed:
                    if len(coords) >= 3:
                        coords.append(coords[0])
                    else:
                        continue
                geom = {"type": "Polygon", "coordinates": [coords]}
            elif mode == "linestring":
                geom = {"type": "LineString", "coordinates": coords}
            elif mode == "polygon_or_line":
                if is_closed:
                    geom = {"type": "Polygon", "coordinates": [coords]}
                else:
                    continue
            else:
                continue

            props = {
                "osm_id": f"way/{el['id']}",
                "name": tags.get("name") or "",
                "source": "OpenStreetMap (Overpass API)",
            }
            if layer_name == "buildings":
                props["building"] = tags.get("building", "yes")
            elif layer_name == "roads":
                props["highway"] = tags.get("highway", "unclassified")
            elif layer_name == "green_spaces":
                props["landcover"] = (
                    tags.get("leisure") or tags.get("landuse") or tags.get("natural") or "green"
                )
            elif layer_name == "waterbodies":
                props["water_type"] = (
                    tags.get("natural") or tags.get("waterway") or tags.get("landuse") or "water"
                )

            features.append({"type": "Feature", "properties": props, "geometry": geom})

    return {
        "type": "FeatureCollection",
        "name": layer_name,
        "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
        "features": features,
    }


def main() -> int:
    summary = {}
    fetched_at = datetime.now(timezone.utc).isoformat()

    for layer_name, cfg in LAYER_QUERIES.items():
        subdir = cfg["subdir"]
        raw_path = RAW_DIR / subdir / f"coimbatore_{layer_name}_raw.json"
        proc_path = PROCESSED_DIR / subdir / f"coimbatore_{layer_name}.geojson"
        raw_path.parent.mkdir(parents=True, exist_ok=True)
        proc_path.parent.mkdir(parents=True, exist_ok=True)

        print(f"Fetching {layer_name} from Overpass API...", flush=True)
        try:
            raw_data, endpoint_used = fetch_overpass(cfg["query"])
        except RuntimeError as exc:
            print(f"ERROR fetching {layer_name}: {exc}", file=sys.stderr)
            return 1

        raw_path.write_text(json.dumps(raw_data, indent=2), encoding="utf-8")
        geojson = overpass_to_geojson(raw_data, layer_name, cfg["geometry_mode"])
        proc_path.write_text(json.dumps(geojson), encoding="utf-8")

        count = len(geojson["features"])
        summary[layer_name] = {
            "feature_count": count,
            "raw_file": str(raw_path.relative_to(ROOT_DIR)),
            "processed_file": str(proc_path.relative_to(ROOT_DIR)),
            "endpoint": endpoint_used,
            "fetched_at": fetched_at,
        }
        print(
            f"  -> {layer_name}: {count} features saved to {proc_path.relative_to(ROOT_DIR)} (via {endpoint_used})",
            flush=True,
        )
        time.sleep(1.5)

    METADATA_DIR.mkdir(parents=True, exist_ok=True)
    (METADATA_DIR / "osm_fetch_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

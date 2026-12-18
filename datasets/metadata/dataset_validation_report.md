# GeoPulse Dataset Validation Report (Coimbatore)

**Dataset Version:** `2026-12-15-coimbatore-v1`  
**Study Area Extent (Project-Defined Clipping Box):** `76.948° E` to `76.978° E`, `10.985° N` to `11.022° N`  
*(Note: This extent is a project-defined rectangular study boundary covering Central Coimbatore, RS Puram, Gandhipuram, VOC Park, Coimbatore Junction, Valaan Kulam, and Ukkadam Lake. It is **not** an official municipal corporation boundary.)*

---

## 1. Inspected Vector Datasets (OpenStreetMap via Overpass API)

All vector extracts were retrieved directly from OpenStreetMap Overpass mirrors on `2026-12-15`, preserved untouched in `datasets/raw/`, and normalized to GeoJSON (`EPSG:4326`, longitude-first) in `datasets/processed/`.

| Layer | Feature Count | Geometry Type | Missing `name` Attributes | Ring / Coordinate Errors | Inspected Extent `[minLng, minLat, maxLng, maxLat]` | Status |
|---|---|---|---|---|---|---|
| `buildings` | 8,326 | `Polygon` | 8,278 | 0 | `[76.94748, 10.98647, 76.97833, 11.02250]` | Validated |
| `roads` | 1,781 | `LineString` | 1,384 | 0 | `[76.91757, 10.97531, 76.99034, 11.05226]` | Validated (clip boundary ways in PostGIS/GDAL) |
| `green_spaces` | 44 | `Polygon` | 33 | 0 | `[76.94662, 10.99848, 76.97543, 11.02195]` | Validated |
| `waterbodies` | 8 | `Polygon` | 3 | 0 | `[76.94479, 10.97794, 76.98506, 10.99957]` | Validated (includes Ukkadam Lake, Valaan Kulam, Selva Chinthamani Kulam) |
| `existing_transport` | 55 | `Point` | 0 | 0 | `[76.94934, 10.98860, 76.97785, 11.02075]` | Validated |

---

## 2. Population Dataset Status (WorldPop)

- **Source URL (verified reachable HTTP 200):** `https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/IND/ind_ppp_2020_UNadj.tif`
- **Year / Format:** `2020` UN-adjusted population counts, GeoTIFF (`Float32`, `EPSG:4326`, 3 arc-second ~100m resolution, `NoData = -99999`).
- **Environment Limitation:** `gdalinfo`, `gdalwarp`, `ogr2ogr`, and `qgis` are **not** installed in this container, and the full India GeoTIFF exceeds 1 GB.
- **Required Local GDAL / QGIS Clipping Commands:**
```bash
# Clip India WorldPop raster to Coimbatore study extent without losing population values
gdalwarp -te 76.948 10.985 76.978 11.022 -dstnodata -99999 \
  GeoPulse/datasets/raw/population/ind_ppp_2020_UNadj.tif \
  GeoPulse/datasets/processed/population/coimbatore_worldpop_2020_clip.tif

# Optional: convert clipped raster cells to GeoJSON/GeoPackage grid polygons ONLY for vector-grid PostGIS table if raster2pgsql is unavailable
gdal_polygonize.py -f "GeoJSON" \
  GeoPulse/datasets/processed/population/coimbatore_worldpop_2020_clip.tif \
  GeoPulse/datasets/processed/population/coimbatore_population_grid.geojson population_cell population
```

---

## 3. Hazard Dataset Status

- **Status:** `unavailable`
- **Reason:** No verified official Coimbatore flood-susceptibility or natural hazard dataset is present or publicly bundled. In strict compliance with GeoPulse integrity rules, **no synthetic flood zones were created**, and Pillar 4 returns `status: "unavailable"` until a verified hazard file is supplied by the planner.

---

## 4. Coordinate Reference System Verification

- **GeoJSON Exchange CRS:** `EPSG:4326` (WGS 84, `[longitude, latitude]`).
- **Metric Calculation CRS:** `EPSG:32643` (WGS 84 / UTM zone 43N). Coimbatore (`76.948° E – 76.978° E`) lies squarely inside UTM Zone 43N (`72° E – 78° E`, central meridian `75° E`), making `EPSG:32643` geometrically valid for metre-based `ST_Area` and `ST_Buffer(..., 500)` calculations.
- **GDAL Vector Clip & Reprojection Verification Command (for local QGIS/GDAL runs):**
```bash
ogr2ogr -f GeoJSON -t_srs EPSG:4326 -clipsrc 76.948 10.985 76.978 11.022 \
  GeoPulse/datasets/processed/roads/coimbatore_roads_clipped.geojson \
  GeoPulse/datasets/processed/roads/coimbatore_roads.geojson
```

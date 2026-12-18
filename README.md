# GeoPulse – Smart Urban Planning & Geospatial Impact Analysis Platform

**GeoPulse** is an end-to-end geospatial impact analysis and scenario comparison platform built for **Coimbatore, Tamil Nadu, India**. It enables urban planners, researchers, and civic authorities to explore OpenStreetMap Coimbatore datasets, draw custom development boundaries, transit corridors, and station locations, execute authoritative PostGIS spatial calculations (`EPSG:32643`), compare **Plan A vs. Plan B** trade-offs, and generate evidence-grounded mitigation guidance via Google Gemini.

---

## Architecture Overview

```
GeoPulse/
├── frontend/                  # React 19 + Vite + TypeScript + Tailwind CSS 4 + Leaflet + Leaflet Draw + Recharts
├── backend/                   # Python FastAPI + SQLAlchemy + GeoAlchemy2 + Shapely + Psycopg + Google Gemini SDK
├── database/                  # PostgreSQL + PostGIS schema.sql and parameterized GeoJSON importer
├── datasets/                  # Coimbatore study boundary, Overpass OSM extracts, metadata & scenario definitions
│   ├── raw/                   # Raw Overpass API JSON payloads
│   ├── processed/             # Normalized EPSG:4326 GeoJSON datasets (buildings, roads, green_spaces, waterbodies, existing_transport)
│   ├── study_area/            # Coimbatore study extent + scenarios/scenario_{1,2,3}.json
│   └── metadata/              # osm_fetch_summary.json, dataset_manifest.json, dataset_validation_report.md, data_dictionary.md
└── scripts/                   # Real Overpass OSM extraction & normalization scripts
```

---

## Verified Geographic Datasets (Coimbatore Study Area)

- **Study Extent (`EPSG:4326`)**: `[76.948, 10.985, 76.978, 11.022]` (Central Coimbatore, RS Puram, Gandhipuram, Town Hall, VOC Park, Ukkadam Lake, and Valaan Kulam). Project-defined analysis bounding box, not an official municipal boundary.
- **Metric Calculation CRS**: `EPSG:32643` (WGS 84 / UTM Zone 43N).
- **Imported Vector Layers** (fetched via `scripts/fetch_osm_coimbatore.py`):
  - `coimbatore_buildings.geojson` — `8,326` Polygon building footprints
  - `coimbatore_roads.geojson` — `1,781` LineString road ways
  - `coimbatore_green_spaces.geojson` — `44` Polygon parks & urban greenery
  - `coimbatore_waterbodies.geojson` — `8` Polygon lakes/tanks (including Ukkadam Lake, Valaan Kulam, Selva Chinthamani Kulam)
  - `coimbatore_existing_transport.geojson` — `55` Point transit stations/stops
- **WorldPop Population Raster (`ind_ppp_2020_UNadj.tif`)**: Verified upstream `200 OK` GeoTIFF URL; requires local `gdalwarp` / QGIS clipping to the Coimbatore study extent and polygon/centroid conversion before ingestion into `population_grids`.
- **Natural Hazard Zones**: Explicitly marked **Unavailable** unless a verified flood-susceptibility dataset is imported. GeoPulse **never** fabricates hazard polygons or substitutes `0` when verified hazard data is absent, and **never** equates waterbody proximity with confirmed flood risk.

---

## Local Setup Instructions

### 1. PostgreSQL + PostGIS Database Setup

Create the `geopulse` database and apply the spatial schema:

```bash
createdb geopulse
psql -d geopulse -f GeoPulse/database/schema.sql
```

Confirm PostGIS is enabled (`SELECT PostGIS_Version();` runs inside `schema.sql`).

### 2. Import Coimbatore Datasets

```bash
export DATABASE_URL="postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/geopulse"
python3 GeoPulse/database/import_datasets.py
```

*(If you also clipped the WorldPop Coimbatore population grid locally via QGIS or `gdalwarp`, export it to GeoJSON/CSV and load into `population_grids` with `population` values in EPSG:4326.)*

### 3. FastAPI Backend Setup

```bash
cd GeoPulse/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your DATABASE_URL and server-only GEMINI_API_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify backend health:
- `GET http://127.0.0.1:8000/api/health`
- `GET http://127.0.0.1:8000/api/layers`
- `GET http://127.0.0.1:8000/docs`

### 4. React + Vite Frontend Setup

```bash
cd GeoPulse/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## Verification & Test Commands

### Frontend Tests & Build
```bash
npx --yes tsx --test GeoPulse/frontend/src/utils/geojson.test.ts
cd GeoPulse/frontend && npx tsc -b && npm run build
```

### Backend Syntax & Unit Tests
```bash
python3 -m compileall -q GeoPulse/backend/app GeoPulse/database GeoPulse/scripts
python3 GeoPulse/backend/tests/test_geojson_validator_stdlib.py -v
# With venv dependencies installed (FastAPI + pytest):
cd GeoPulse/backend && pytest -v
```

---

## Spatial Impact Methodology (4 Pillars)

1. **Social Exposure** (`app/spatial/social_exposure.py`): Counts intersecting OSM building footprints, computes projected intersection area (`m²`) in `EPSG:32643`, and calculates area-proportional WorldPop population overlap when population grid cells are present.
2. **Mobility & Accessibility** (`app/spatial/mobility.py`): Uses deduplicated `ST_Union(ST_Buffer(..., 500))` buffers in `EPSG:32643` around proposed stations minus existing OSM station buffers to compute net newly served population without double-counting overlapping catchments.
3. **Environmental Impact** (`app/spatial/environment.py`): Computes green-space intersection area (`m²`) and share of mapped study green cover (`%`), and reports minimum projected distance (`m`) to nearest mapped waterbody separately as an environmental sensitivity indicator.
4. **Natural Hazard Vulnerability** (`app/spatial/hazards.py`): Intersects against verified `hazard_zones` when populated; explicitly returns `status: "unavailable"` when missing.

---

## Deployment Notes

- **Frontend (Vercel)**: Deploy `GeoPulse/frontend` (`npm run build`, output directory `dist`). Update `GeoPulse/frontend/vercel.json` with your deployed backend origin so `/api/*` proxies seamlessly, or configure `VITE_API_BASE_URL` + matching `CORS_ORIGINS` on the backend.
- **Backend (Render / Railway / Cloud Run)**: Build from `GeoPulse/backend/Dockerfile` (or root build context `GeoPulse/`), exposing port `8000` and setting `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `CORS_ORIGINS` as server secrets.
- **Database**: Provision a managed PostgreSQL instance with the **PostGIS** extension enabled (e.g., Supabase Postgres, Neon with PostGIS, AWS RDS PostgreSQL, or self-hosted PostGIS) and run `schema.sql` + `import_datasets.py`.

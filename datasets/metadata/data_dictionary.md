# GeoPulse Data Dictionary

## 1. Vector Layers (`EPSG:4326` GeoJSON -> PostGIS `MULTIPOLYGON` / `MULTILINESTRING` / `POINT`)

### `buildings` (`coimbatore_buildings.geojson`)
| Field | Type | Description |
|---|---|---|
| `osm_id` | string | OpenStreetMap way identifier (`way/<id>`) |
| `name` | string | Building name if tagged in OSM (empty string when untagged) |
| `building` | string | OSM building classification (`yes`, `residential`, `commercial`, etc.) |
| `source` | string | Attribution (`OpenStreetMap (Overpass API)`) |
| `geometry` | Polygon | Footprint geometry in `EPSG:4326` (normalized to `MULTIPOLYGON` in PostGIS) |

### `roads` (`coimbatore_roads.geojson`)
| Field | Type | Description |
|---|---|---|
| `osm_id` | string | OpenStreetMap way identifier |
| `name` | string | Street/road name if tagged in OSM |
| `highway` | string | OSM road hierarchy (`primary`, `secondary`, `residential`, `service`, etc.) |
| `source` | string | Attribution (`OpenStreetMap (Overpass API)`) |
| `geometry` | LineString | Centerline geometry in `EPSG:4326` (normalized to `MULTILINESTRING` in PostGIS) |

### `green_spaces` (`coimbatore_green_spaces.geojson`)
| Field | Type | Description |
|---|---|---|
| `osm_id` | string | OpenStreetMap way identifier |
| `name` | string | Park/garden/reserve name if tagged |
| `landcover` | string | OSM `leisure`, `landuse`, or `natural` value |
| `source` | string | Attribution (`OpenStreetMap (Overpass API)`) |
| `geometry` | Polygon | Green-space boundary in `EPSG:4326` (normalized to `MULTIPOLYGON` in PostGIS) |

### `waterbodies` (`coimbatore_waterbodies.geojson`)
| Field | Type | Description |
|---|---|---|
| `osm_id` | string | OpenStreetMap way identifier |
| `name` | string | Lake or tank name (`Ukkadam Lake`, `Valaan Kulam`, etc.) |
| `water_type` | string | OSM `natural`, `waterway`, or `landuse` value |
| `source` | string | Attribution (`OpenStreetMap (Overpass API)`) |
| `geometry` | Polygon | Closed waterbody polygon in `EPSG:4326` (normalized to `MULTIPOLYGON` in PostGIS) |

### `existing_transport` (`coimbatore_existing_transport.geojson`)
| Field | Type | Description |
|---|---|---|
| `osm_id` | string | OpenStreetMap node identifier (`node/<id>`) |
| `name` | string | Transit stop or railway station name |
| `transport_type` | string | `bus_stop`, `station`, `platform`, etc. |
| `source` | string | Attribution (`OpenStreetMap (Overpass API)`) |
| `geometry` | Point | Station coordinate `[lng, lat]` in `EPSG:4326` |

## 2. Population & Hazard Layers

### `population_grids`
| Field | Type | Description |
|---|---|---|
| `id` | serial / integer | Grid cell identifier |
| `population` | double precision | Estimated persons per cell from WorldPop `ind_ppp_2020_UNadj.tif` |
| `geom` | Polygon / Raster | Cell polygon (`EPSG:4326`) or PostGIS `raster` tile |
| `source` | string | `WorldPop 2020 UN-Adjusted (CC BY 4.0)` |

### `hazard_zones`
| Field | Type | Description |
|---|---|---|
| `id` | serial / integer | Hazard polygon identifier |
| `hazard_type` | string | Verified hazard classification (e.g., `flood_susceptibility`) |
| `geom` | MultiPolygon | Verified hazard boundary in `EPSG:4326` |
| `source` | string | Official/verified dataset citation |

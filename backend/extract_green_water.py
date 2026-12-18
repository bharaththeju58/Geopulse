import geopandas as gpd
from pathlib import Path

root = Path(r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse")
pbf = r"C:\Users\Bharathraj\Downloads\india-261216.osm.pbf"

boundary = gpd.read_file(
    root / "datasets/processed/boundaries/coimbatore_district_boundary.geojson"
).to_crs("EPSG:4326")

polygon = boundary.geometry.union_all()

print("Reading green spaces and water bodies...")

where = """
"leisure" IN ('park','garden','nature_reserve','golf_course')
OR "landuse" IN ('forest','grass','meadow','reservoir','recreation_ground','village_green')
OR "natural" IN ('wood','grassland','scrub','heath','water','wetland')
"""

data = gpd.read_file(
    pbf,
    layer="multipolygons",
    bbox=tuple(polygon.bounds),
    where=where
)

print("Matching features found:", len(data))

data = data[
    data.geometry.notna() & ~data.geometry.is_empty
].copy()

print("Clipping to Coimbatore district...")
data = gpd.clip(data, polygon)

water_mask = (
    data["natural"].eq("water").fillna(False)
    | data["landuse"].eq("reservoir").fillna(False)
)

water = data[water_mask].copy()
green = data[~water_mask].copy()

outputs = {
    "green": (
        green,
        root / "datasets/processed/green_spaces/coimbatore_district_green_spaces_from_pbf.geojson"
    ),
    "water": (
        water,
        root / "datasets/processed/waterbodies/coimbatore_district_waterbodies_from_pbf.geojson"
    )
}

for name, (gdf, path) in outputs.items():
    path.parent.mkdir(parents=True, exist_ok=True)

    if path.exists():
        raise FileExistsError(f"File already exists: {path}")

    gdf.to_file(path, driver="GeoJSON")
    print(f"{name.title()} saved: {len(gdf)} features")
    print(path)

print("\nEXTRACTION COMPLETED")

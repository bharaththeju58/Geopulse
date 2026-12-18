import geopandas as gpd
from pathlib import Path

root = Path(r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse")
pbf = r"C:\Users\Bharathraj\Downloads\india-261216.osm.pbf"

boundary = gpd.read_file(
    root / "datasets/processed/boundaries/coimbatore_district_boundary.geojson"
).to_crs("EPSG:4326")

polygon = boundary.geometry.union_all()

print("Extracting buildings from PBF...")

buildings = gpd.read_file(
    pbf,
    layer="multipolygons",
    bbox=tuple(polygon.bounds),
    where='"building" IS NOT NULL'
)

print("Building features found:", len(buildings))

buildings = buildings[
    buildings.geometry.notna() & ~buildings.geometry.is_empty
].copy()

print("Clipping buildings to Coimbatore boundary...")
buildings = gpd.clip(buildings, polygon)

output = root / "datasets/processed/buildings/coimbatore_district_buildings_from_pbf.geojson"
output.parent.mkdir(parents=True, exist_ok=True)

if output.exists():
    raise FileExistsError(f"Output already exists: {output}")

buildings.to_file(output, driver="GeoJSON")

print("\nBUILDING EXTRACTION COMPLETED")
print("Final buildings:", len(buildings))
print("Saved:", output)

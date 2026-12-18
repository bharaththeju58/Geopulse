import geopandas as gpd
from pathlib import Path

root = Path(r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse")
pbf = r"C:\Users\Bharathraj\Downloads\india-261216.osm.pbf"

boundary = gpd.read_file(
    root / "datasets/processed/boundaries/coimbatore_district_boundary.geojson"
).to_crs("EPSG:4326")

polygon = boundary.geometry.union_all()

print("Extracting district roads...")

roads = gpd.read_file(
    pbf,
    layer="lines",
    bbox=tuple(polygon.bounds)
)

roads = roads[roads["highway"].notna()].copy()
roads = roads[roads.geometry.intersects(polygon)].copy()

print("Clipping roads to district boundary...")
roads = gpd.clip(roads, polygon)

roads = roads[roads.geometry.notna()].copy()
roads = roads[~roads.geometry.is_empty].copy()

output = root / "datasets/processed/roads/coimbatore_district_roads_from_pbf.geojson"
output.parent.mkdir(parents=True, exist_ok=True)

if output.exists():
    raise FileExistsError(f"Output already exists: {output}")

roads.to_file(output, driver="GeoJSON")

print("\nROAD EXTRACTION COMPLETED")
print("Final road features:", len(roads))
print("Saved:", output)

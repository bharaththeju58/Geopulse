from pathlib import Path
import geopandas as gpd
import osmnx as ox

ROOT = Path(r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse")

boundary_file = ROOT / "datasets/processed/boundaries/coimbatore_district_boundary.geojson"
output_file = ROOT / "datasets/processed/buildings/coimbatore_district_buildings.geojson"

print("Reading Coimbatore District boundary...")

boundary = gpd.read_file(boundary_file)

if boundary.crs is None:
    boundary = boundary.set_crs("EPSG:4326")
else:
    boundary = boundary.to_crs("EPSG:4326")

polygon = boundary.geometry.union_all()

if polygon.is_empty or not polygon.is_valid:
    raise ValueError("District boundary is empty or invalid.")

minx, miny, maxx, maxy = polygon.bounds

if not (76 < minx < 78 and 76 < maxx < 78 and 10 < miny < 12 and 10 < maxy < 12):
    raise ValueError("Unexpected boundary coordinates. Check the CRS.")

print("Boundary verified.")
print("Downloading buildings across Coimbatore District...")
print("This may take some time.")

ox.settings.overpass_url = "https://overpass.private.coffee/api"
ox.settings.requests_timeout = 300
ox.settings.overpass_rate_limit = False
ox.settings.use_cache = True
ox.settings.log_console = True

buildings = ox.features_from_polygon(
    polygon,
    tags={"building": True}
)

if buildings.empty:
    raise RuntimeError("No building features returned.")

buildings = buildings[buildings.geometry.notna()].copy()
buildings = buildings[buildings.geometry.is_valid].copy()

output_file.parent.mkdir(parents=True, exist_ok=True)

buildings = buildings.to_crs("EPSG:4326")
buildings.to_file(output_file, driver="GeoJSON", index=False)

print("\nBUILDING DOWNLOAD COMPLETED")
print("Building features:", len(buildings))
print("Output:", output_file)
print("CRS:", buildings.crs)

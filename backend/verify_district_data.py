import geopandas as gpd
from pathlib import Path

root = Path(r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse\datasets\processed")

files = {
    "Roads": root / "roads/coimbatore_district_roads_from_pbf.geojson",
    "Buildings": root / "buildings/coimbatore_district_buildings_from_pbf.geojson",
    "Green spaces": root / "green_spaces/coimbatore_district_green_spaces_from_pbf.geojson",
    "Water bodies": root / "waterbodies/coimbatore_district_waterbodies_from_pbf.geojson"
}

for name, path in files.items():
    data = gpd.read_file(path)
    print(f"{name}: {len(data):,} features | CRS: {data.crs}")

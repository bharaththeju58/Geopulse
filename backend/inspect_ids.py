import geopandas as gpd

files = {
    "Buildings": r"..\datasets\processed\buildings\coimbatore_district_buildings_from_pbf.geojson",
    "Roads": r"..\datasets\processed\roads\coimbatore_district_roads_from_pbf.geojson",
    "Green spaces": r"..\datasets\processed\green_spaces\coimbatore_district_green_spaces_from_pbf.geojson",
    "Water bodies": r"..\datasets\processed\waterbodies\coimbatore_district_waterbodies_from_pbf.geojson"
}

for name, path in files.items():
    data = gpd.read_file(path)
    print("\n", name)
    print("Total records:", len(data))
    print("OSM IDs available:", data["osm_id"].notna().sum())
    if "osm_way_id" in data.columns:
        print("OSM Way IDs available:", data["osm_way_id"].notna().sum())

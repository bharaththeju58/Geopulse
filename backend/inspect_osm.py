import geopandas as gpd

root = r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse"
pbf = r"C:\Users\Bharathraj\Downloads\india-261216.osm.pbf"
boundary_file = root + r"\datasets\processed\boundaries\coimbatore_district_boundary.geojson"

boundary = gpd.read_file(boundary_file).to_crs("EPSG:4326")
bbox = tuple(boundary.total_bounds)

for layer in ["points", "lines", "multipolygons"]:
    print("\n==========", layer, "==========")
    data = gpd.read_file(pbf, layer=layer, bbox=bbox, rows=5)
    print("Columns:", list(data.columns))
    print(data.drop(columns="geometry", errors="ignore").to_string(index=False))

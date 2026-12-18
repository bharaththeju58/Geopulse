import geopandas as gpd

pbf = r"C:\Users\Bharathraj\Downloads\india-261216.osm.pbf"
boundary_file = r"C:\Users\Bharathraj\Downloads\geopulse\GeoPulse\datasets\processed\boundaries\coimbatore_district_boundary.geojson"

boundary = gpd.read_file(boundary_file).to_crs("EPSG:4326")
polygon = boundary.geometry.union_all()

print("Reading Coimbatore roads...")

roads = gpd.read_file(
    pbf,
    layer="lines",
    bbox=tuple(polygon.bounds)
)

roads = roads[roads.geometry.intersects(polygon)].copy()
roads = roads[roads["highway"].notna()].copy()

print("Roads found:", len(roads))
print("Road types:")
print(roads["highway"].value_counts().to_string())


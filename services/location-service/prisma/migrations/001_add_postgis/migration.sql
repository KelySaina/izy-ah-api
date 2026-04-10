-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Add geometry column for spatial queries
ALTER TABLE locations ADD COLUMN IF NOT EXISTS coordinates GEOMETRY(Point, 4326);

-- Populate coordinates from existing lat/lon
UPDATE locations SET coordinates = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
WHERE coordinates IS NULL AND latitude IS NOT NULL AND longitude IS NOT NULL;

-- Create GIST spatial index
CREATE INDEX IF NOT EXISTS idx_locations_coordinates ON locations USING GIST (coordinates);

-- Create trigger to auto-update coordinates when lat/lon change
CREATE OR REPLACE FUNCTION update_location_coordinates()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.coordinates := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_coordinates ON locations;
CREATE TRIGGER trg_update_coordinates
  BEFORE INSERT OR UPDATE OF latitude, longitude ON locations
  FOR EACH ROW
  EXECUTE FUNCTION update_location_coordinates();

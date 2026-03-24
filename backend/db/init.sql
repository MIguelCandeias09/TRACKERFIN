-- TrackerFin Database Initialization
-- This script runs automatically on first docker-compose up

-- Ensure PostGIS extension is available (for geofencing and GPS queries)
CREATE EXTENSION IF NOT EXISTS postgis;

-- server/init-db/01-create-table.sql

-- Create the EV charging points table
CREATE TABLE IF NOT EXISTS ev_charging_points (
    id SERIAL PRIMARY KEY,
    ev_charger_registration_code VARCHAR(100) NOT NULL,
    operator VARCHAR(100),
    num_charging_outlets INTEGER,
    ev_cp_id VARCHAR(100) UNIQUE,
    plug_type VARCHAR(100),
    charging_speed VARCHAR(20),
    postal_code VARCHAR(10),
    block_house_no VARCHAR(20),
    street_name VARCHAR(100),
    building_name VARCHAR(100),
    floor_no VARCHAR(10),
    lot_no VARCHAR(20),
    is_publicly_accessible BOOLEAN,
    longitude DOUBLE PRECISION,
    latitude DOUBLE PRECISION,
    registration_date DATE,
    type_of_parking_lot VARCHAR(100)
);

-- Create an index for faster queries
CREATE INDEX idx_ev_charger_code ON ev_charging_points(ev_charger_registration_code);
CREATE INDEX idx_ev_cp_id ON ev_charging_points(ev_cp_id);
CREATE INDEX idx_postal_code ON ev_charging_points(postal_code);

-- Optional: Add comments to columns
COMMENT ON TABLE ev_charging_points IS 'EV charging point data from Singapore LTA';
COMMENT ON COLUMN ev_charging_points.ev_charger_registration_code IS 'Unique charger registration code';
COMMENT ON COLUMN ev_charging_points.operator IS 'Operator name';
COMMENT ON COLUMN ev_charging_points.is_publicly_accessible IS 'True if public, false otherwise';
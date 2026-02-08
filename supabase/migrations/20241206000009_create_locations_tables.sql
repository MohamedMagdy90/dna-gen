-- Create countries table
CREATE TABLE IF NOT EXISTS countries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE, -- ISO country code
  apollo_supported BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create cities table
CREATE TABLE IF NOT EXISTS cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  country_id UUID NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  region TEXT, -- e.g., "Central (Capital)", "Eastern (Oil & Gas)"
  apollo_location TEXT NOT NULL, -- Full location string for Apollo.io API
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(name, country_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_cities_country_id ON cities(country_id);
CREATE INDEX IF NOT EXISTS idx_cities_apollo_location ON cities(apollo_location);

-- Insert countries (Apollo.io supported Gulf countries)
INSERT INTO countries (name, code, apollo_supported) VALUES
  ('Qatar', 'QA', true),
  ('Saudi Arabia', 'SA', true),
  ('United Arab Emirates', 'AE', true),
  ('Kuwait', 'KW', true),
  ('Bahrain', 'BH', true),
  ('Oman', 'OM', true)
ON CONFLICT (name) DO NOTHING;

-- Insert Saudi Arabia cities (from your search filters)
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'Saudi Arabia'),
  city_data.region,
  city_data.name || ', Saudi Arabia' as apollo_location
FROM (VALUES
  ('Riyadh', 'Central (Capital)'),
  ('Jeddah', 'Western (Commercial Capital)'),
  ('Dammam', 'Eastern (Oil & Gas)'),
  ('Khobar', 'Eastern (Business Hub)'),
  ('Dhahran', 'Eastern (Aramco HQ)'),
  ('Jubail', 'Eastern (Industrial)'),
  ('Mecca', 'Western (Holy City)'),
  ('Medina', 'Western (Holy City)'),
  ('Taif', 'Western'),
  ('Tabuk', 'Northern'),
  ('Buraidah', 'Central'),
  ('Khamis Mushait', 'Southern'),
  ('Abha', 'Southern'),
  ('Yanbu', 'Western (Industrial Port)'),
  ('Al Kharj', 'Central')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Insert Qatar cities (common business cities)
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'Qatar'),
  city_data.region,
  city_data.name || ', Qatar' as apollo_location
FROM (VALUES
  ('Doha', 'Capital'),
  ('Al Wakrah', 'South'),
  ('Al Rayyan', 'West'),
  ('Umm Salal', 'North'),
  ('Al Khor', 'North')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Insert UAE cities
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'United Arab Emirates'),
  city_data.region,
  city_data.name || ', United Arab Emirates' as apollo_location
FROM (VALUES
  ('Dubai', 'Dubai'),
  ('Abu Dhabi', 'Abu Dhabi (Capital)'),
  ('Sharjah', 'Sharjah'),
  ('Ajman', 'Ajman'),
  ('Ras Al Khaimah', 'Ras Al Khaimah'),
  ('Fujairah', 'Fujairah'),
  ('Umm Al Quwain', 'Umm Al Quwain')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Insert Kuwait cities
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'Kuwait'),
  city_data.region,
  city_data.name || ', Kuwait' as apollo_location
FROM (VALUES
  ('Kuwait City', 'Capital'),
  ('Hawalli', 'Hawalli'),
  ('Salmiya', 'Hawalli'),
  ('Jahra', 'Jahra'),
  ('Ahmadi', 'Ahmadi')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Insert Bahrain cities
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'Bahrain'),
  city_data.region,
  city_data.name || ', Bahrain' as apollo_location
FROM (VALUES
  ('Manama', 'Capital'),
  ('Muharraq', 'Muharraq'),
  ('Riffa', 'Southern'),
  ('Hamad Town', 'Northern')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Insert Oman cities
INSERT INTO cities (name, country_id, region, apollo_location)
SELECT
  city_data.name,
  (SELECT id FROM countries WHERE name = 'Oman'),
  city_data.region,
  city_data.name || ', Oman' as apollo_location
FROM (VALUES
  ('Muscat', 'Capital'),
  ('Salalah', 'Dhofar'),
  ('Sohar', 'North Al Batinah'),
  ('Nizwa', 'Ad Dakhiliyah'),
  ('Sur', 'Ash Sharqiyah')
) AS city_data(name, region)
ON CONFLICT (name, country_id) DO NOTHING;

-- Enable RLS
ALTER TABLE countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;

-- Create permissive policies (read-only for all users)
CREATE POLICY "Allow read access to countries" ON countries
  FOR SELECT
  USING (true);

CREATE POLICY "Allow read access to cities" ON cities
  FOR SELECT
  USING (true);

-- Grant permissions
GRANT SELECT ON countries TO anon, authenticated;
GRANT SELECT ON cities TO anon, authenticated;

-- Success message
SELECT 'Countries and cities tables created successfully!' AS status;

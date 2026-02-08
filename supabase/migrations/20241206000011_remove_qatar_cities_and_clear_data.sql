-- =============================================
-- Remove Qatar Cities (small country, not needed)
-- =============================================

DELETE FROM cities
WHERE country_id = (SELECT id FROM countries WHERE name = 'Qatar');

-- =============================================
-- Clear All Fetched Company Data
-- =============================================

-- Delete all AI research data
DELETE FROM ai_research;

-- Delete all starred leads
DELETE FROM starred_leads;

-- Delete all contacts
DELETE FROM contacts;

-- Delete all companies
DELETE FROM companies;

-- Reset sequences (optional - for clean IDs)
-- Note: This won't work if you're using UUIDs, but good practice for future

COMMENT ON TABLE companies IS 'All company data cleared on 2024-12-06 - ready for fresh import';
COMMENT ON TABLE cities IS 'Qatar cities removed - country-level filtering only';

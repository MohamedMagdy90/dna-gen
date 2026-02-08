-- Update the CHECK constraint on user_kpis.kpi_type to include 'proposal_target'
ALTER TABLE user_kpis
DROP CONSTRAINT IF EXISTS user_kpis_kpi_type_check;

ALTER TABLE user_kpis
ADD CONSTRAINT user_kpis_kpi_type_check
CHECK (kpi_type IN ('sales_target', 'contact_target', 'meeting_target', 'proposal_target', 'win_rate'));

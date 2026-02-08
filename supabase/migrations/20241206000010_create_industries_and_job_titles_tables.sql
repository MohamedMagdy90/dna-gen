-- Create industries table
CREATE TABLE IF NOT EXISTS industries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, -- Exact Apollo.io industry name
  category TEXT, -- e.g., "Manufacturing", "Technology", "Healthcare"
  icon TEXT, -- Emoji icon for UI
  display_order INTEGER DEFAULT 0, -- For sorting by relevance
  apollo_supported BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create job_titles table
CREATE TABLE IF NOT EXISTS job_titles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL UNIQUE, -- Exact job title for Apollo.io
  category TEXT, -- e.g., "Executive", "Finance", "Operations"
  seniority_level TEXT, -- e.g., "C-Level", "VP", "Manager"
  is_decision_maker BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0, -- For sorting by relevance
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_industries_category ON industries(category);
CREATE INDEX IF NOT EXISTS idx_industries_display_order ON industries(display_order);
CREATE INDEX IF NOT EXISTS idx_job_titles_category ON job_titles(category);
CREATE INDEX IF NOT EXISTS idx_job_titles_seniority ON job_titles(seniority_level);
CREATE INDEX IF NOT EXISTS idx_job_titles_display_order ON job_titles(display_order);

-- Insert industries (Apollo.io official names - organized by relevance for Gulf ERP prospects)
INSERT INTO industries (name, category, icon, display_order) VALUES
  -- Manufacturing & Production (High Priority)
  ('Manufacturing', 'Manufacturing & Production', '🏭', 1),
  ('Construction', 'Manufacturing & Production', '🏗️', 2),
  ('Food Production', 'Manufacturing & Production', '🍞', 3),
  ('Electrical/Electronic Manufacturing', 'Manufacturing & Production', '⚡', 4),
  ('Mechanical or Industrial Engineering', 'Manufacturing & Production', '⚙️', 5),
  ('Machinery', 'Manufacturing & Production', '🔧', 6),
  ('Automotive', 'Manufacturing & Production', '🚗', 7),
  ('Chemicals', 'Manufacturing & Production', '🧪', 8),
  ('Plastics', 'Manufacturing & Production', '♻️', 9),
  ('Textiles', 'Manufacturing & Production', '🧵', 10),
  ('Paper & Forest Products', 'Manufacturing & Production', '📄', 11),
  ('Glass, Ceramics & Concrete', 'Manufacturing & Production', '🪟', 12),
  ('Building Materials', 'Manufacturing & Production', '🧱', 13),
  ('Furniture', 'Manufacturing & Production', '🪑', 14),
  ('Packaging & Containers', 'Manufacturing & Production', '📦', 15),

  -- Retail & Distribution (High Priority)
  ('Retail', 'Retail & Distribution', '🛍️', 20),
  ('Wholesale', 'Retail & Distribution', '📦', 21),
  ('Food & Beverages', 'Retail & Distribution', '🍽️', 22),
  ('Supermarkets', 'Retail & Distribution', '🛒', 23),
  ('Consumer Goods', 'Retail & Distribution', '🛒', 24),
  ('Consumer Electronics', 'Retail & Distribution', '📱', 25),
  ('Apparel & Fashion', 'Retail & Distribution', '👔', 26),
  ('Cosmetics', 'Retail & Distribution', '💄', 27),
  ('Luxury Goods & Jewelry', 'Retail & Distribution', '💎', 28),
  ('Sporting Goods', 'Retail & Distribution', '⚽', 29),

  -- Logistics & Supply Chain (High Priority)
  ('Logistics & Supply Chain', 'Logistics & Supply Chain', '🚚', 30),
  ('Transportation/Trucking/Railroad', 'Logistics & Supply Chain', '🚛', 31),
  ('Warehousing', 'Logistics & Supply Chain', '🏭', 32),
  ('Package/Freight Delivery', 'Logistics & Supply Chain', '📦', 33),
  ('Airlines/Aviation', 'Logistics & Supply Chain', '✈️', 34),
  ('Aviation & Aerospace', 'Logistics & Supply Chain', '🛩️', 35),
  ('Maritime', 'Logistics & Supply Chain', '⚓', 36),
  ('Shipbuilding', 'Logistics & Supply Chain', '🚢', 37),
  ('Import & Export', 'Logistics & Supply Chain', '🌍', 38),

  -- Energy & Resources (High Priority for Gulf)
  ('Oil & Energy', 'Energy & Resources', '⛽', 40),
  ('Mining & Metals', 'Energy & Resources', '⛏️', 41),
  ('Utilities', 'Energy & Resources', '💡', 42),
  ('Renewables & Environment', 'Energy & Resources', '🌱', 43),
  ('Environmental Services', 'Energy & Resources', '♻️', 44),

  -- Healthcare & Pharmaceuticals (Medium Priority)
  ('Hospital & Health Care', 'Healthcare & Pharmaceuticals', '⚕️', 50),
  ('Medical Devices', 'Healthcare & Pharmaceuticals', '🩺', 51),
  ('Medical Practice', 'Healthcare & Pharmaceuticals', '🏥', 52),
  ('Pharmaceuticals', 'Healthcare & Pharmaceuticals', '💊', 53),
  ('Biotechnology', 'Healthcare & Pharmaceuticals', '🧬', 54),
  ('Mental Health Care', 'Healthcare & Pharmaceuticals', '🧠', 55),
  ('Health, Wellness & Fitness', 'Healthcare & Pharmaceuticals', '💪', 56),
  ('Veterinary', 'Healthcare & Pharmaceuticals', '🐾', 57),

  -- Real Estate & Hospitality (High Priority for Gulf)
  ('Real Estate', 'Real Estate & Hospitality', '🏢', 60),
  ('Commercial Real Estate', 'Real Estate & Hospitality', '🏬', 61),
  ('Architecture & Planning', 'Real Estate & Hospitality', '📐', 62),
  ('Civil Engineering', 'Real Estate & Hospitality', '🏗️', 63),
  ('Hospitality', 'Real Estate & Hospitality', '🏨', 64),
  ('Restaurants', 'Real Estate & Hospitality', '🍴', 65),
  ('Leisure, Travel & Tourism', 'Real Estate & Hospitality', '✈️', 66),
  ('Recreational Facilities & Services', 'Real Estate & Hospitality', '🎾', 67),

  -- Financial Services (High Priority)
  ('Banking', 'Financial Services', '🏦', 70),
  ('Financial Services', 'Financial Services', '💰', 71),
  ('Insurance', 'Financial Services', '🛡️', 72),
  ('Accounting', 'Financial Services', '🧮', 73),
  ('Investment Banking', 'Financial Services', '📊', 74),
  ('Investment Management', 'Financial Services', '💼', 75),
  ('Venture Capital & Private Equity', 'Financial Services', '💵', 76),
  ('Capital Markets', 'Financial Services', '📈', 77),

  -- Professional Services (Medium Priority)
  ('Management Consulting', 'Professional Services', '💼', 80),
  ('Law Practice', 'Professional Services', '⚖️', 81),
  ('Legal Services', 'Professional Services', '📜', 82),
  ('Human Resources', 'Professional Services', '👥', 83),
  ('Staffing & Recruiting', 'Professional Services', '🤝', 84),
  ('Professional Training & Coaching', 'Professional Services', '📚', 85),
  ('Market Research', 'Professional Services', '📊', 86),
  ('Public Relations & Communications', 'Professional Services', '📢', 87),
  ('Marketing & Advertising', 'Professional Services', '📣', 88),
  ('Events Services', 'Professional Services', '🎉', 89),

  -- Technology & IT (Medium Priority)
  ('Information Technology & Services', 'Technology & IT', '💻', 90),
  ('Computer Software', 'Technology & IT', '💿', 91),
  ('Computer Hardware', 'Technology & IT', '🖥️', 92),
  ('Computer & Network Security', 'Technology & IT', '🔒', 93),
  ('Computer Networking', 'Technology & IT', '🌐', 94),
  ('Telecommunications', 'Technology & IT', '📡', 95),
  ('Wireless', 'Technology & IT', '📶', 96),
  ('Internet', 'Technology & IT', '🌍', 97),
  ('E-Learning', 'Technology & IT', '📖', 98),
  ('Semiconductors', 'Technology & IT', '🔬', 99),
  ('Nanotechnology', 'Technology & IT', '🔭', 100),

  -- Media & Entertainment (Lower Priority)
  ('Broadcast Media', 'Media & Entertainment', '📺', 110),
  ('Online Media', 'Media & Entertainment', '💻', 111),
  ('Publishing', 'Media & Entertainment', '📚', 112),
  ('Printing', 'Media & Entertainment', '🖨️', 113),
  ('Media Production', 'Media & Entertainment', '🎬', 114),
  ('Entertainment', 'Media & Entertainment', '🎭', 115),
  ('Motion Pictures & Film', 'Media & Entertainment', '🎥', 116),
  ('Animation', 'Media & Entertainment', '🎨', 117),

  -- Education (Medium Priority)
  ('Education Management', 'Education', '🎓', 120),
  ('Higher Education', 'Education', '🏫', 121),
  ('Primary/Secondary Education', 'Education', '📚', 122),

  -- Agriculture & Food (Medium Priority)
  ('Agriculture', 'Agriculture & Food', '🌾', 130),
  ('Farming', 'Agriculture & Food', '🚜', 131),
  ('Ranching', 'Agriculture & Food', '🐄', 132),
  ('Dairy', 'Agriculture & Food', '🥛', 133),
  ('Fishery', 'Agriculture & Food', '🐟', 134),
  ('Wine & Spirits', 'Agriculture & Food', '🍷', 135),

  -- Government & Nonprofit (Lower Priority)
  ('Government Administration', 'Government & Nonprofit', '🏛️', 140),
  ('Nonprofit Organization Management', 'Government & Nonprofit', '🤲', 141),
  ('Civic & Social Organization', 'Government & Nonprofit', '🏘️', 142),

  -- Other Industries (Lower Priority)
  ('Design', 'Other Industries', '🎨', 150),
  ('Graphic Design', 'Other Industries', '🖌️', 151),
  ('Photography', 'Other Industries', '📷', 152),
  ('Translation & Localization', 'Other Industries', '🌐', 153),
  ('Security & Investigations', 'Other Industries', '🔍', 154),
  ('Facilities Services', 'Other Industries', '🏢', 155)
ON CONFLICT (name) DO NOTHING;

-- Insert job titles (Common ERP decision-maker titles - organized by seniority)
INSERT INTO job_titles (title, category, seniority_level, is_decision_maker, display_order) VALUES
  -- C-Level Executives (Highest Priority)
  ('CEO', 'Executive', 'C-Level', true, 1),
  ('CFO', 'Finance', 'C-Level', true, 2),
  ('COO', 'Operations', 'C-Level', true, 3),
  ('CTO', 'Technology', 'C-Level', true, 4),
  ('CIO', 'Technology', 'C-Level', true, 5),
  ('Managing Director', 'Executive', 'C-Level', true, 6),
  ('President', 'Executive', 'C-Level', true, 7),
  ('Owner', 'Executive', 'C-Level', true, 8),

  -- Vice Presidents (High Priority)
  ('VP of Finance', 'Finance', 'VP', true, 10),
  ('VP of Operations', 'Operations', 'VP', true, 11),
  ('VP of IT', 'Technology', 'VP', true, 12),
  ('VP of Supply Chain', 'Operations', 'VP', true, 13),
  ('VP of Human Resources', 'HR', 'VP', true, 14),

  -- Directors (High Priority)
  ('Finance Director', 'Finance', 'Director', true, 20),
  ('Operations Director', 'Operations', 'Director', true, 21),
  ('IT Director', 'Technology', 'Director', true, 22),
  ('Supply Chain Director', 'Operations', 'Director', true, 23),
  ('HR Director', 'HR', 'Director', true, 24),
  ('Procurement Director', 'Procurement', 'Director', true, 25),

  -- Managers (Medium-High Priority)
  ('Finance Manager', 'Finance', 'Manager', true, 30),
  ('Operations Manager', 'Operations', 'Manager', true, 31),
  ('IT Manager', 'Technology', 'Manager', true, 32),
  ('Supply Chain Manager', 'Operations', 'Manager', true, 33),
  ('HR Manager', 'HR', 'Manager', true, 34),
  ('Procurement Manager', 'Procurement', 'Manager', true, 35),
  ('Warehouse Manager', 'Operations', 'Manager', true, 36),
  ('Production Manager', 'Operations', 'Manager', true, 37),
  ('Logistics Manager', 'Operations', 'Manager', true, 38),
  ('Inventory Manager', 'Operations', 'Manager', true, 39),
  ('Quality Manager', 'Operations', 'Manager', true, 40),
  ('Plant Manager', 'Operations', 'Manager', true, 41),
  ('General Manager', 'Executive', 'Manager', true, 42),

  -- Controllers & Accountants (Medium Priority)
  ('Controller', 'Finance', 'Manager', true, 50),
  ('Financial Controller', 'Finance', 'Manager', true, 51),
  ('Accounting Manager', 'Finance', 'Manager', true, 52),
  ('Chief Accountant', 'Finance', 'Manager', true, 53),

  -- Other Key Decision Makers (Medium Priority)
  ('Business Analyst', 'Business', 'Analyst', false, 60),
  ('ERP Manager', 'Technology', 'Manager', true, 61),
  ('Systems Manager', 'Technology', 'Manager', true, 62),
  ('Project Manager', 'Operations', 'Manager', false, 63)
ON CONFLICT (title) DO NOTHING;

-- Enable RLS
ALTER TABLE industries ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_titles ENABLE ROW LEVEL SECURITY;

-- Create permissive policies (read-only for all users)
CREATE POLICY "Allow read access to industries" ON industries
  FOR SELECT
  USING (true);

CREATE POLICY "Allow read access to job_titles" ON job_titles
  FOR SELECT
  USING (true);

-- Grant permissions
GRANT SELECT ON industries TO anon, authenticated;
GRANT SELECT ON job_titles TO anon, authenticated;

-- Success message
SELECT 'Industries and job_titles tables created successfully!' AS status;

export type Country = 'Qatar' | 'Saudi Arabia';

export type LeadTier = 'HOT' | 'WARM' | 'POTENTIAL' | 'MONITOR';

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'proposal' | 'won' | 'lost';

export interface Company {
  id: string;
  name: string;
  source: string;
  lead_source?: string;
  country?: Country | string;
  industry?: string;
  employee_count?: number;
  revenue?: number;
  website?: string;
  technologies?: string;
  lead_score: number;
  status?: LeadStatus;
  deal_value?: number;
  proposal_value?: number;
  discovered_at?: string;
  last_updated?: string;

  // User tracking fields
  created_by_user_id?: string;
  assigned_to_user_id?: string;
  created_by_user_name?: string;
  assigned_to_user_name?: string;

  // Contact tracking fields
  last_contact_method?: 'email' | 'whatsapp' | 'both';
  last_contact_date?: string;
  last_email_date?: string;
  last_whatsapp_date?: string;
}

export interface Contact {
  id: string;
  company_id: string;
  full_name: string;
  job_title: string;
  email?: string;
  email_verified: boolean;
  phone?: string;
  linkedin_url?: string;
  is_decision_maker: boolean;
  apollo_id?: string;
}

export interface CompanyWithContacts extends Company {
  contacts: Contact[];
}

// ============================================
// USER MANAGEMENT TYPES
// ============================================

export interface Role {
  id: string;
  name: string;
  description?: string;
  can_delete_leads: boolean;
  can_see_all_leads: boolean;
  can_assign_leads: boolean;
  can_manage_kpis: boolean;
  can_view_team_performance: boolean;
  can_see_unassigned_leads: boolean;
  is_system_role: boolean;
  created_at?: string;
}

export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: 'admin' | 'manager' | 'sales_rep'; // Legacy field
  role_id?: string; // New flexible role system
  can_delete_leads: boolean; // Legacy field
  can_see_all_leads: boolean; // Legacy field
  can_assign_leads: boolean; // Legacy field
  can_manage_kpis: boolean; // Legacy field
  is_active: boolean;
  whatsapp_number?: string; // User's personal WhatsApp number
  // Email SMTP Configuration
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_password?: string;
  smtp_from_name?: string;
  smtp_secure?: boolean; // TLS/SSL
  created_at?: string;
  last_login?: string;
}

export interface UserWithRole extends User {
  role_data?: Role;
}

export interface UserSession {
  userId: string;
  email: string;
  fullName: string;
  role: string; // Role name (e.g., "Super Admin")
  roleId: string; // Role ID for lookups
  permissions: {
    canDeleteLeads: boolean;
    canSeeAllLeads: boolean;
    canAssignLeads: boolean;
    canManageKPIs: boolean;
    canViewTeamPerformance: boolean;
    canSeeUnassignedLeads: boolean;
  };
}

export type OffDayType = 'weekly_off' | 'public_holiday' | 'custom';

export interface UserOffDay {
  id: string;
  user_id: string;
  type: OffDayType;
  day_of_week?: number; // 0=Sunday, 1=Monday, ..., 6=Saturday (for weekly_off)
  specific_date?: string; // YYYY-MM-DD format (for public_holiday and custom)
  reason?: string;
  created_at: string;
  updated_at: string;
}

// ============================================
// WHATSAPP TYPES
// ============================================

export interface WhatsAppTemplate {
  id: string;
  user_id: string;
  name: string;
  message: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface WhatsAppMessage {
  id: string;
  contact_id: string;
  company_id: string;
  user_id: string;
  template_id?: string;
  message_sent: string;
  contact_phone: string;
  user_whatsapp: string;
  sent_at?: string;
  // Joined data
  contact?: Contact;
  company?: Company;
  user?: User;
  template?: WhatsAppTemplate;
}

// ============================================
// EMAIL TYPES
// ============================================

export interface EmailTemplate {
  id: string;
  user_id: string;
  name: string;
  subject: string;
  html_body: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface EmailMessage {
  id: string;
  contact_id: string;
  company_id: string;
  user_id: string;
  template_id?: string;
  subject: string;
  html_body: string;
  contact_email: string;
  user_email: string;
  sent_at?: string;
  // Joined data
  contact?: Contact;
  company?: Company;
  user?: User;
  template?: EmailTemplate;
}

export interface AIResearch {
  id: string;
  company_id: string;
  company_name: string;
  website_url?: string | null;
  research_summary: string;
  business_type?: string | null;
  products_services?: string | null;
  employee_count_estimate?: string | null;
  additional_info?: {
    research_method?: string;
    social_media?: {
      linkedin?: string;
      facebook?: string;
      twitter?: string;
      instagram?: string;
    };
    has_social_media?: boolean;
  };
  researched_at?: string;
  researched_by?: string;
  created_at: string;
  updated_at?: string;
}

// ============================================
// STARRED LEADS TYPES
// ============================================

export interface StarredLead {
  company_id: string;
  starred_at: string;
}

// ============================================
// LOCATION TYPES
// ============================================

export interface CountryData {
  id: string;
  name: string;
  code: string;
  apollo_supported: boolean;
  created_at: string;
}

export interface CityData {
  id: string;
  name: string;
  country_id: string;
  region?: string;
  apollo_location: string;
  created_at: string;
}

// ============================================
// INDUSTRY & JOB TITLE TYPES
// ============================================

export interface IndustryData {
  id: string;
  name: string;
  category?: string;
  icon?: string;
  display_order: number;
  apollo_supported: boolean;
  created_at: string;
}

export interface JobTitleData {
  id: string;
  title: string;
  category?: string;
  seniority_level?: string;
  is_decision_maker: boolean;
  display_order: number;
  created_at: string;
}

// ============================================
// LEAD SOURCE TYPES
// ============================================

export interface LeadSource {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================
// KPI MANAGEMENT TYPES
// ============================================

export type KPIType = 'sales_target' | 'contact_target' | 'meeting_target' | 'proposal_target' | 'win_rate';
export type KPIPeriodType = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface UserKPI {
  id: string;
  user_id: string;
  kpi_type: KPIType;
  target_value: number;
  period_type: KPIPeriodType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserKPIWithUser extends UserKPI {
  user?: {
    id: string;
    full_name: string;
    email: string;
  };
}

export interface KPIProgress {
  kpi_type: KPIType;
  target_value: number;
  current_value: number;
  percentage: number;
  period_type: KPIPeriodType;
  period_start: string;
  period_end: string;
  days_remaining: number;
  working_days_remaining: number;
  total_days_in_period: number;
  total_off_days_in_period: number;
  working_days_in_period: number;
  is_today_off_day: boolean;
  today_off_day_reason?: string;
}

// Leaderboard types
export interface UserLeaderboardData {
  user_id: string;
  user_name: string;
  user_email: string;
  kpis: {
    sales_target?: KPIProgress;
    contact_target?: KPIProgress;
    meeting_target?: KPIProgress;
    proposal_target?: KPIProgress;
    win_rate?: KPIProgress;
  };
  overall_score: number; // Average percentage across all active KPIs
  rank: number;
  trend: 'up' | 'down' | 'stable';
  badges: string[];
}

export interface TeamAggregate {
  total_target: number;
  total_current: number;
  average_percentage: number;
  users_hitting_target: number;
  total_users: number;
  achievement_rate: number;
}

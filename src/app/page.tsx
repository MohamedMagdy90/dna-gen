'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDistanceToNow } from 'date-fns';
import {
  Phone,
  Mail,
  Building2,
  TrendingUp,
  Users,
  Target,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Settings,
  Search,
  X,
  Filter,
  MessageCircle,
  Save,
  Star,
  Bookmark,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Edit,
  MoreVertical,
  UserCog,
} from 'lucide-react';
import type { CompanyWithContacts } from '@/types';
import { LeadSearchFilters } from '@/components/lead-search-filters';
import { CompanyDetailModal } from '@/components/company-detail-modal';
import { CreateLeadDialog } from '@/components/create-lead-dialog';
import { AssignLeadDialog } from '@/components/assign-lead-dialog';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MeetingsTab } from '@/components/meetings-tab';
import { IndustryCell } from '@/components/industry-cell';
import { StatusBadge } from '@/components/status-badge';
import { UpdateStatusDialog } from '@/components/update-status-dialog';
import { NotificationBell } from '@/components/notification-bell';
import { KPIDashboardCards } from '@/components/kpi-dashboard-cards';
import { BadgeTrophyCase } from '@/components/badge-trophy-case';

interface SearchFilters {
  countries: string[];
  industries: string[];
  employeeRanges: string[];
  revenueMin: number;
  technologies: string[];
  jobTitles: string[];
  pageNumber?: number;
  companyName?: string;
}

interface FilterConfig {
  filterCountry: string;
  filterCompanyName: string;
  filterPhoneEmail: string;
  filterContactMethod: string;
  filterStarred?: string;
  filterAssignment?: string;
  filterOwner?: string;
  filterStatus?: string[];
  filterContactType?: string[];
  filterFetchedBy?: string[];
  filterLeadSource?: string[];
}

interface SavedFilter {
  id: string;
  user_id: string;
  name: string;
  filter_config: FilterConfig;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [companies, setCompanies] = useState<CompanyWithContacts[]>([]);
  const [filteredCompanies, setFilteredCompanies] = useState<CompanyWithContacts[]>([]);
  const [stats, setStats] = useState({ total: 0, hot: 0, warm: 0, potential: 0, contacted: 0 });
  const [selectedCompany, setSelectedCompany] = useState<CompanyWithContacts | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [currentPageNumber, setCurrentPageNumber] = useState(1); // Tracks which Apollo page to fetch next

  // Filter states
  const [filterCountry, setFilterCountry] = useState<string>('');
  const [filterCompanyName, setFilterCompanyName] = useState<string>('');
  const [filterPhoneEmail, setFilterPhoneEmail] = useState<string>('');
  const [filterContactMethod, setFilterContactMethod] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  // Saved filters state
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [showSaveFilterDialog, setShowSaveFilterDialog] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [showSavedFiltersMenu, setShowSavedFiltersMenu] = useState(false);

  // Starred leads state
  const [starredCompanyIds, setStarredCompanyIds] = useState<Set<string>>(new Set());
  const [filterStarred, setFilterStarred] = useState<string>('all'); // 'all' | 'starred'

  // Assignment filter state
  const [filterAssignment, setFilterAssignment] = useState<string>('all'); // 'all' | 'my-leads' | 'unassigned'
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [canViewTeamPerformance, setCanViewTeamPerformance] = useState<boolean>(false);
  const [canSeeUnassignedLeads, setCanSeeUnassignedLeads] = useState<boolean>(false);

  // Status filter state - now supports multiple selections
  const [filterStatus, setFilterStatus] = useState<string[]>([]); // empty array = all, otherwise filter by selected statuses

  // Owner filter state
  const [filterOwner, setFilterOwner] = useState<string>('all'); // 'all' | user_id
  const [users, setUsers] = useState<Array<{ id: string; name: string }>>([]);

  // Contact type filter state - now supports multiple selections
  const [filterContactType, setFilterContactType] = useState<string[]>([]); // empty array = all, otherwise filter by selected types

  // Fetched By filter state - supports multiple selections
  const [filterFetchedBy, setFilterFetchedBy] = useState<string[]>([]); // empty array = all, otherwise filter by selected user IDs

  // Lead Source filter state - supports multiple selections
  const [filterLeadSource, setFilterLeadSource] = useState<string[]>([]); // empty array = all, otherwise filter by selected lead sources
  const [leadSources, setLeadSources] = useState<Array<{ id: string; name: string }>>([]);

  // Status update dialog state
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [statusUpdatingCompany, setStatusUpdatingCompany] = useState<CompanyWithContacts | null>(null);

  // Create lead dialog state
  const [showCreateLeadDialog, setShowCreateLeadDialog] = useState(false);

  // Edit lead dialog state
  const [showEditLeadDialog, setShowEditLeadDialog] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyWithContacts | null>(null);

  // Assignment dialog state (for dashboard quick assign)
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assigningCompany, setAssigningCompany] = useState<CompanyWithContacts | null>(null);

  // Sorting state
  type SortField = 'name' | 'industry' | 'country' | 'employee_count' | 'lead_score' | 'last_contact_date' | 'created_by_user_name' | 'assigned_to_user_name' | 'discovered_at' | 'status';
  type SortDirection = 'asc' | 'desc';
  const [sortField, setSortField] = useState<SortField>('discovered_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc'); // Default: newest first

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(100);

  async function fetchData() {
    try {
      console.log('🔍 DEBUG Frontend: Fetching companies from API...');
      const [companiesRes, statsRes] = await Promise.all([
        fetch('/api/companies'),
        fetch('/api/stats'),
      ]);

      if (companiesRes.ok) {
        const companiesData = await companiesRes.json();
        console.log('🔍 DEBUG Frontend: Received response from API:', {
          isArray: Array.isArray(companiesData),
          count: Array.isArray(companiesData) ? companiesData.length : 0,
          sample: companiesData?.slice(0, 2), // Log first 2 companies
        });
        setCompanies(Array.isArray(companiesData) ? companiesData : []);
        console.log('✅ Frontend: Set companies state with', Array.isArray(companiesData) ? companiesData.length : 0, 'companies');
      } else {
        console.log('❌ Frontend: API response not OK:', companiesRes.status);
        setCompanies([]);
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
    } catch (error) {
      console.error('❌ Frontend Error fetching data:', error);
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  }

  async function fetchSavedFilters() {
    try {
      const response = await fetch('/api/filters');
      if (response.ok) {
        const data = await response.json();
        setSavedFilters(data.filters || []);

        // Load default filter if exists
        const defaultFilter = data.filters?.find((f: SavedFilter) => f.is_default);
        if (defaultFilter) {
          loadFilter(defaultFilter);
        }
      }
    } catch (error) {
      console.error('Error fetching saved filters:', error);
    }
  }

  async function fetchCurrentUser() {
    try {
      const response = await fetch('/api/auth/me');
      if (response.ok) {
        const data = await response.json();
        if (data.user) {
          setCurrentUserId(data.user.userId);
          setCanViewTeamPerformance(data.user.permissions?.canViewTeamPerformance || false);
          setCanSeeUnassignedLeads(data.user.permissions?.canSeeUnassignedLeads || false);
        }
      }
    } catch (error) {
      console.error('Error fetching current user:', error);
    }
  }

  async function fetchUsers() {
    try {
      const response = await fetch('/api/users');
      if (response.ok) {
        const data = await response.json();
        // Map users to include name from full_name
        const mappedUsers = (data.users || []).map((user: { id: string; full_name: string }) => ({
          id: user.id,
          name: user.full_name
        }));
        setUsers(mappedUsers);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  }

  async function fetchLeadSources() {
    try {
      const response = await fetch('/api/lead-sources');
      if (response.ok) {
        const data = await response.json();
        const mappedSources = (data || []).map((source: { id: string; name: string }) => ({
          id: source.id,
          name: source.name
        }));
        setLeadSources(mappedSources);
      }
    } catch (error) {
      console.error('Error fetching lead sources:', error);
    }
  }

  async function fetchStarredLeads() {
    try {
      const response = await fetch('/api/starred-leads');
      if (response.ok) {
        const data = await response.json();
        const starredIds = new Set<string>(data.map((item: { company_id: string }) => item.company_id));
        setStarredCompanyIds(starredIds);
      }
    } catch (error) {
      console.error('Error fetching starred leads:', error);
    }
  }

  async function toggleStarred(companyId: string, event: React.MouseEvent) {
    event.stopPropagation(); // Prevent row click

    try {
      const response = await fetch('/api/starred-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_id: companyId }),
      });

      if (response.ok) {
        const data = await response.json();

        // Update local state
        setStarredCompanyIds((prev) => {
          const newSet = new Set(prev);
          if (data.starred) {
            newSet.add(companyId);
          } else {
            newSet.delete(companyId);
          }
          return newSet;
        });
      }
    } catch (error) {
      console.error('Error toggling starred lead:', error);
    }
  }

  const saveCurrentFilter = async () => {
    if (!newFilterName.trim()) {
      alert('Please enter a filter name');
      return;
    }

    const filterConfig = {
      filterCountry,
      filterCompanyName,
      filterPhoneEmail,
      filterContactMethod,
      filterStarred,
      filterAssignment,
      filterStatus,
      filterOwner,
      filterContactType,
      filterFetchedBy,
      filterLeadSource,
    };

    try {
      const response = await fetch('/api/filters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFilterName,
          filter_config: filterConfig,
          is_default: setAsDefault,
        }),
      });

      if (response.ok) {
        setNewFilterName('');
        setSetAsDefault(false);
        setShowSaveFilterDialog(false);
        fetchSavedFilters();
      }
    } catch (error) {
      console.error('Error saving filter:', error);
    }
  };

  const loadFilter = (filter: SavedFilter) => {
    const config = filter.filter_config;
    setFilterCountry(config?.filterCountry || '');
    setFilterCompanyName(config?.filterCompanyName || '');
    setFilterPhoneEmail(config?.filterPhoneEmail || '');
    setFilterContactMethod(config?.filterContactMethod || '');
    setFilterStarred(config?.filterStarred || 'all');
    setFilterAssignment(config?.filterAssignment || 'all');
    setFilterOwner(config?.filterOwner || 'all');
    setFilterStatus(Array.isArray(config?.filterStatus) ? config.filterStatus : []);
    setFilterContactType(Array.isArray(config?.filterContactType) ? config.filterContactType : []);
    setFilterFetchedBy(Array.isArray(config?.filterFetchedBy) ? config.filterFetchedBy : []);
    setFilterLeadSource(Array.isArray(config?.filterLeadSource) ? config.filterLeadSource : []);
    setShowSavedFiltersMenu(false);
  };

  const deleteFilter = async (filterId: string) => {
    if (!confirm('Are you sure you want to delete this saved filter?')) {
      return;
    }

    try {
      const response = await fetch(`/api/filters?id=${filterId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchSavedFilters();
      }
    } catch (error) {
      console.error('Error deleting filter:', error);
    }
  };

  const setFilterAsDefault = async (filterId: string) => {
    try {
      const response = await fetch('/api/filters', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: filterId,
          is_default: true,
        }),
      });

      if (response.ok) {
        fetchSavedFilters();
      }
    } catch (error) {
      console.error('Error setting default filter:', error);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Toggle direction if clicking the same field
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // New field, default to ascending (except for dates and scores, which default to descending)
      setSortField(field);
      if (field === 'discovered_at' || field === 'last_contact_date' || field === 'lead_score') {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-4 h-4 ml-1 opacity-50" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-4 h-4 ml-1" />
    ) : (
      <ArrowDown className="w-4 h-4 ml-1" />
    );
  };

  const applyFilters = useCallback(() => {
    let filtered = [...companies];

    // Filter by starred status
    if (filterStarred === 'starred') {
      filtered = filtered.filter((company) => starredCompanyIds.has(company.id));
    }

    // Filter by assignment status
    if (filterAssignment === 'my-leads' && currentUserId) {
      filtered = filtered.filter((company) => company.assigned_to_user_id === currentUserId);
    } else if (filterAssignment === 'unassigned') {
      // Only show unassigned leads if user has permission
      if (canSeeUnassignedLeads) {
        filtered = filtered.filter((company) => !company.assigned_to_user_id);
      } else {
        // If user doesn't have permission, show no results
        filtered = [];
      }
    }

    // Filter by status
    if (filterStatus.length > 0) {
      filtered = filtered.filter((company) => {
        const companyStatus = company.status || 'new';
        return filterStatus.includes(companyStatus);
      });
    }

    // Filter by country
    if (filterCountry) {
      filtered = filtered.filter((company) =>
        company.country?.toLowerCase().includes(filterCountry.toLowerCase())
      );
    }

    // Filter by company name
    if (filterCompanyName) {
      filtered = filtered.filter((company) =>
        company.name?.toLowerCase().includes(filterCompanyName.toLowerCase())
      );
    }

    // Filter by phone or email
    if (filterPhoneEmail) {
      filtered = filtered.filter((company) => {
        const searchTerm = filterPhoneEmail.toLowerCase();
        return company.contacts?.some(
          (contact) =>
            contact.email?.toLowerCase().includes(searchTerm) ||
            contact.phone?.toLowerCase().includes(searchTerm)
        );
      });
    }

    // Filter by last contact method
    if (filterContactMethod) {
      if (filterContactMethod === 'contacted') {
        // Show all contacted leads (email, whatsapp, or both)
        filtered = filtered.filter((company) => company.last_contact_method);
      } else if (filterContactMethod === 'not_contacted') {
        // Show only leads that haven't been contacted
        filtered = filtered.filter((company) => !company.last_contact_method);
      } else {
        // Show leads contacted via specific method (email, whatsapp, or both)
        filtered = filtered.filter((company) => company.last_contact_method === filterContactMethod);
      }
    }

    // Filter by owner (specific user)
    if (filterOwner !== 'all') {
      filtered = filtered.filter((company) => company.assigned_to_user_id === filterOwner);
    }

    // Filter by fetched by (created by user)
    if (filterFetchedBy.length > 0) {
      filtered = filtered.filter((company) => {
        const createdById = company.created_by_user_id;
        // If no created_by_user_id, it's a system-created lead
        if (!createdById) {
          return filterFetchedBy.includes('system');
        }
        return filterFetchedBy.includes(createdById);
      });
    }

    // Filter by contact type (email only, phone only, both, all)
    if (filterContactType.length > 0) {
      filtered = filtered.filter((company) => {
        const primaryContact = company.contacts?.find((c) => c.is_decision_maker) || company.contacts?.[0];

        if (!primaryContact) return false;

        const hasEmail = !!primaryContact.email;
        const hasPhone = !!primaryContact.phone;

        // Check if any of the selected contact types match
        return filterContactType.some((type) => {
          if (type === 'email_only') {
            return hasEmail && !hasPhone;
          } else if (type === 'phone_only') {
            return hasPhone && !hasEmail;
          } else if (type === 'both') {
            return hasEmail && hasPhone;
          }
          return false;
        });
      });
    }

    // Filter by lead source
    if (filterLeadSource.length > 0) {
      filtered = filtered.filter((company) => {
        // If company has a lead_source, check if it's in the selected list
        if (company.lead_source) {
          // Check if it matches by ID
          if (filterLeadSource.includes(company.lead_source)) {
            return true;
          }
          // Also check if it matches by name (for backward compatibility)
          const matchingSource = leadSources.find(s => s.id === company.lead_source);
          if (matchingSource && filterLeadSource.includes(matchingSource.id)) {
            return true;
          }
          // Check if the lead_source is the name and match it to the selected IDs
          const sourceByName = leadSources.find(s => s.name === company.lead_source);
          if (sourceByName && filterLeadSource.includes(sourceByName.id)) {
            return true;
          }
        }
        // If no lead_source, don't include it
        return false;
      });
    }

    // Apply sorting
    const sortedFiltered = [...filtered].sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortField) {
        case 'name':
          aValue = a.name?.toLowerCase() || '';
          bValue = b.name?.toLowerCase() || '';
          break;
        case 'industry':
          aValue = a.industry?.toLowerCase() || '';
          bValue = b.industry?.toLowerCase() || '';
          break;
        case 'country':
          aValue = a.country?.toLowerCase() || '';
          bValue = b.country?.toLowerCase() || '';
          break;
        case 'employee_count':
          aValue = a.employee_count || 0;
          bValue = b.employee_count || 0;
          break;
        case 'lead_score':
          aValue = a.lead_score || 0;
          bValue = b.lead_score || 0;
          break;
        case 'last_contact_date':
          aValue = a.last_contact_date ? new Date(a.last_contact_date).getTime() : 0;
          bValue = b.last_contact_date ? new Date(b.last_contact_date).getTime() : 0;
          break;
        case 'created_by_user_name':
          aValue = a.created_by_user_name?.toLowerCase() || 'system';
          bValue = b.created_by_user_name?.toLowerCase() || 'system';
          break;
        case 'assigned_to_user_name':
          aValue = a.assigned_to_user_name?.toLowerCase() || 'zzz_unassigned';
          bValue = b.assigned_to_user_name?.toLowerCase() || 'zzz_unassigned';
          break;
        case 'discovered_at':
          aValue = a.discovered_at ? new Date(a.discovered_at).getTime() : 0;
          bValue = b.discovered_at ? new Date(b.discovered_at).getTime() : 0;
          break;
        case 'status':
          const statusOrder = { new: 0, contacted: 1, qualified: 2, won: 3, lost: 4 };
          aValue = statusOrder[(a.status || 'new') as keyof typeof statusOrder];
          bValue = statusOrder[(b.status || 'new') as keyof typeof statusOrder];
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    console.log('🔍 DEBUG: Filter results:', {
      inputCount: filtered.length,
      outputCount: sortedFiltered.length,
      activeFilters: {
        filterCountry,
        filterCompanyName,
        filterPhoneEmail,
        filterContactMethod,
        filterStarred,
        filterAssignment,
        filterStatus,
        filterOwner,
        filterContactType,
        filterFetchedBy,
        filterLeadSource,
      },
    });

    setFilteredCompanies(sortedFiltered);
  }, [companies, filterCountry, filterCompanyName, filterPhoneEmail, filterContactMethod, filterStarred, starredCompanyIds, filterAssignment, currentUserId, filterStatus, filterOwner, filterContactType, filterFetchedBy, filterLeadSource, leadSources, sortField, sortDirection, canSeeUnassignedLeads]);

  useEffect(() => {
    fetchData();
    fetchSavedFilters();
    fetchStarredLeads();
    fetchCurrentUser();
    fetchUsers();
    fetchLeadSources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debug: Log when companies state changes
  useEffect(() => {
    console.log('🔍 DEBUG: Companies state changed:', {
      totalCompanies: companies.length,
      sampleIds: companies.slice(0, 3).map(c => ({ id: c.id, name: c.name })),
    });
  }, [companies]);

  // Apply filters whenever companies or filter values change
  useEffect(() => {
    console.log('🔍 DEBUG: Applying filters on', companies.length, 'companies');
    applyFilters();
  }, [applyFilters, companies]);

  // Reset to page 1 when filters or items per page change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterCountry, filterCompanyName, filterPhoneEmail, filterContactMethod, filterStarred, filterAssignment, filterStatus, filterOwner, filterContactType, filterFetchedBy, filterLeadSource, itemsPerPage]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredCompanies.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCompanies = filteredCompanies.slice(startIndex, endIndex);

  const clearFilters = () => {
    setFilterCountry('');
    setFilterCompanyName('');
    setFilterPhoneEmail('');
    setFilterContactMethod('');
    setFilterStarred('all');
    setFilterAssignment('all');
    setFilterStatus([]);
    setFilterOwner('all');
    setFilterContactType([]);
    setFilterFetchedBy([]);
    setFilterLeadSource([]);
  };

  const hasActiveFilters = filterCountry || filterCompanyName || filterPhoneEmail || filterContactMethod || filterStarred !== 'all' || filterAssignment !== 'all' || filterStatus.length > 0 || filterOwner !== 'all' || filterContactType.length > 0 || filterFetchedBy.length > 0 || filterLeadSource.length > 0;

  const handleSearch = async (filters: SearchFilters, resetProgress = false) => {
    setIsSearching(true);
    setSearchMessage(null);

    try {
      // Build request body with filters and reset flag
      const requestBody = {
        filters,
        resetProgress,
      };

      const response = await fetch('/api/search-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      // Check content type before parsing
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Non-JSON response:', text);
        setSearchMessage({
          type: 'error',
          text: `Server error: ${text.substring(0, 100)}`,
        });
        return;
      }

      const result = await response.json();

      if (!response.ok) {
        setSearchMessage({
          type: 'error',
          text: result.error || result.message || 'Failed to search leads',
        });
        return;
      }

      // Show search progress info
      if (result.searchProgress) {
        console.log(`📊 Search Progress:`, result.searchProgress);
        console.log(`   📄 Searched pages ${result.searchProgress.startPage} to ${result.searchProgress.lastPage}`);
        console.log(`   🆕 Found ${result.newCompaniesFound} new companies`);
        console.log(`   💾 Total ever found: ${result.searchProgress.totalEverFound}`);
      }

      setSearchMessage({
        type: 'success',
        text: result.message,
      });

      // Refresh data
      await fetchData();
    } catch (error) {
      console.error('Search error:', error);
      setSearchMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to search leads. Please try again.',
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleCompanyClick = (company: CompanyWithContacts) => {
    setSelectedCompany(company);
    setIsModalOpen(true);
  };

  const handleEditLead = (company: CompanyWithContacts, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening the detail modal
    setEditingCompany(company);
    setShowEditLeadDialog(true);
  };

  const handleDeleteLead = async (companyId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening the detail modal

    if (!confirm('Are you sure you want to delete this lead? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/leads?id=${companyId}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (response.ok) {
        // Refresh the leads list
        fetchData();
      } else {
        alert(result.error || 'Failed to delete lead');
      }
    } catch (error) {
      console.error('Error deleting lead:', error);
      alert('Failed to delete lead');
    }
  };



  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-8 sm:h-10">
                <Logo className="h-full" width={140} height={40} />
              </div>
              <div className="hidden md:block border-l pl-4 ml-1">
                <p className="text-sm text-muted-foreground">
                  AI-powered lead generation intelligence
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
              <NotificationBell />
              <ThemeToggle />
              {canViewTeamPerformance && (
                <Button
                  onClick={() => router.push('/leaderboard')}
                  variant="outline"
                  size="sm"
                  className="flex-1 sm:flex-initial border-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-950"
                >
                  <Target className="w-4 h-4 sm:mr-2 text-yellow-600" />
                  <span className="hidden sm:inline">Leaderboard</span>
                </Button>
              )}
              <Button
                onClick={() => router.push('/settings')}
                variant="outline"
                size="sm"
                className="flex-1 sm:flex-initial"
              >
                <Settings className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* KPI Dashboard Cards */}
        <KPIDashboardCards />

        {/* Badge Trophy Case */}
        {currentUserId && (
          <div className="mb-6 sm:mb-8">
            <BadgeTrophyCase userId={currentUserId} />
          </div>
        )}

        {/* Search Filters */}
        <div className="mb-6 sm:mb-8">
          <LeadSearchFilters onSearch={handleSearch} isSearching={isSearching} />
        </div>

        {/* Search Result Message */}
        {searchMessage && (
          <div
            className={`mb-6 p-4 rounded-lg border ${
              searchMessage.type === 'success'
                ? 'bg-green-100 border-green-200 dark:bg-green-900/20 dark:border-green-800'
                : 'bg-red-100 border-red-200 dark:bg-red-900/20 dark:border-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {searchMessage.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
              )}
              <p
                className={`font-medium text-sm ${
                  searchMessage.type === 'success'
                    ? 'text-green-800 dark:text-green-400'
                    : 'text-red-800 dark:text-red-400'
                }`}
              >
                {searchMessage.text}
              </p>
            </div>
          </div>
        )}

        {/* Main Tabs: Leads and Meetings */}
        <Tabs defaultValue="leads" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="leads">Your Leads</TabsTrigger>
            <TabsTrigger value="meetings">Meetings</TabsTrigger>
          </TabsList>

          {/* Leads Tab Content */}
          <TabsContent value="leads" className="mt-6">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <CardTitle>Your Leads</CardTitle>
                    <CardDescription className="mt-1">
                      Click on any lead to view full details
                  {hasActiveFilters && (
                    <span className="ml-2 font-medium text-foreground">
                      ({filteredCompanies.length} of {companies.length} shown)
                    </span>
                  )}
                </CardDescription>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <Button
                  onClick={() => setShowCreateLeadDialog(true)}
                  variant="default"
                  size="sm"
                  className="flex-1 sm:flex-initial"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Lead
                </Button>
                <Button
                  onClick={() => setShowFilters(!showFilters)}
                  variant="outline"
                  size="sm"
                  className="flex-1 sm:flex-initial"
                >
                  <Filter className="w-4 h-4 mr-2" />
                  {showFilters ? 'Hide Filters' : 'Show Filters'}
                </Button>
              </div>
            </div>

            {/* Filter Controls */}
            {showFilters && (
              <div className="mt-4 p-4 bg-muted/50 rounded-lg border">
                {/* Saved Filters Row */}
                <div className="mb-4 flex flex-wrap gap-2 items-center">
                  <span className="text-sm font-medium">Saved Filters:</span>
                  <div className="flex gap-2 flex-wrap flex-1">
                    {savedFilters.length === 0 ? (
                      <span className="text-sm text-muted-foreground">No saved filters yet</span>
                    ) : (
                      savedFilters.map((filter) => (
                        <div key={filter.id} className="flex items-center gap-1 bg-background border rounded-md px-2 py-1">
                          <button
                            onClick={() => loadFilter(filter)}
                            className="text-sm hover:text-primary transition-colors"
                          >
                            {filter.name}
                          </button>
                          {filter.is_default ? (
                            <span title="Default filter">
                              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                            </span>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setFilterAsDefault(filter.id);
                              }}
                              className="text-muted-foreground hover:text-yellow-500 transition-colors ml-1"
                              title="Set as default"
                            >
                              <Star className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteFilter(filter.id);
                            }}
                            className="text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <Button
                    onClick={() => setShowSaveFilterDialog(!showSaveFilterDialog)}
                    variant="outline"
                    size="sm"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save Current Filter
                  </Button>
                </div>

                {/* Save Filter Dialog */}
                {showSaveFilterDialog && (
                  <div className="mb-4 p-3 bg-background border rounded-lg">
                    <h4 className="text-sm font-medium mb-3">Save Current Filter</h4>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Input
                        placeholder="Filter name..."
                        value={newFilterName}
                        onChange={(e) => setNewFilterName(e.target.value)}
                        className="flex-1"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="setAsDefault"
                          checked={setAsDefault}
                          onChange={(e) => setSetAsDefault(e.target.checked)}
                          className="rounded border-input"
                        />
                        <label htmlFor="setAsDefault" className="text-sm">
                          Set as default
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={saveCurrentFilter} size="sm">
                          Save
                        </Button>
                        <Button
                          onClick={() => {
                            setShowSaveFilterDialog(false);
                            setNewFilterName('');
                            setSetAsDefault(false);
                          }}
                          variant="ghost"
                          size="sm"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-8 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Country</label>
                    <Input
                      placeholder="Filter by country..."
                      value={filterCountry}
                      onChange={(e) => setFilterCountry(e.target.value)}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Company Name</label>
                    <Input
                      placeholder="Search company name..."
                      value={filterCompanyName}
                      onChange={(e) => setFilterCompanyName(e.target.value)}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Phone / Email</label>
                    <Input
                      placeholder="Search phone or email..."
                      value={filterPhoneEmail}
                      onChange={(e) => setFilterPhoneEmail(e.target.value)}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Last Contact</label>
                    <select
                      value={filterContactMethod}
                      onChange={(e) => setFilterContactMethod(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                    >
                      <option value="">All Leads</option>
                      <option value="contacted">Contacted (Any Method)</option>
                      <option value="not_contacted">Not Contacted</option>
                      <option value="email">Email Only</option>
                      <option value="whatsapp">WhatsApp Only</option>
                      <option value="both">Both Email & WhatsApp</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Starred</label>
                    <select
                      value={filterStarred}
                      onChange={(e) => setFilterStarred(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                    >
                      <option value="all">All Leads</option>
                      <option value="starred">Starred Only</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Assignment</label>
                    <select
                      value={filterAssignment}
                      onChange={(e) => setFilterAssignment(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                    >
                      <option value="all">All Leads</option>
                      <option value="my-leads">My Leads</option>
                      {canSeeUnassignedLeads && (
                        <option value="unassigned">Unassigned</option>
                      )}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Status</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full justify-between text-sm h-auto py-2">
                          {filterStatus.length === 0
                            ? 'All Status'
                            : filterStatus.length === 1
                            ? filterStatus[0].charAt(0).toUpperCase() + filterStatus[0].slice(1)
                            : `${filterStatus.length} selected`}
                          <Filter className="ml-2 h-4 w-4 opacity-50" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56">
                        {['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'].map((status) => {
                          const isSelected = filterStatus.includes(status);
                          const label = status.charAt(0).toUpperCase() + status.slice(1);

                          return (
                            <DropdownMenuItem
                              key={status}
                              className="cursor-pointer"
                              onSelect={(e) => {
                                e.preventDefault();
                                if (isSelected) {
                                  setFilterStatus(filterStatus.filter((s) => s !== status));
                                } else {
                                  setFilterStatus([...filterStatus, status]);
                                }
                              }}
                            >
                              <div className="flex items-center gap-2 w-full">
                                <div className={`w-4 h-4 border rounded flex items-center justify-center ${isSelected ? 'bg-primary border-primary' : 'border-input'}`}>
                                  {isSelected && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                                </div>
                                <span className="flex-1">{label}</span>
                              </div>
                            </DropdownMenuItem>
                          );
                        })}
                        {filterStatus.length > 0 && (
                          <>
                            <div className="h-px bg-border my-1" />
                            <DropdownMenuItem
                              className="cursor-pointer text-muted-foreground"
                              onSelect={(e) => {
                                e.preventDefault();
                                setFilterStatus([]);
                              }}
                            >
                              <X className="w-4 h-4 mr-2" />
                              Clear Selection
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Owner</label>
                    <select
                      value={filterOwner}
                      onChange={(e) => setFilterOwner(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                    >
                      <option value="all">All Owners</option>
                      {users.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Contact Info</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full justify-between text-sm h-auto py-2">
                          {filterContactType.length === 0
                            ? 'All Leads'
                            : filterContactType.length === 1
                            ? filterContactType[0] === 'email_only'
                              ? 'Email Only'
                              : filterContactType[0] === 'phone_only'
                              ? 'Phone Only'
                              : 'Email & Phone'
                            : `${filterContactType.length} selected`}
                          <Filter className="ml-2 h-4 w-4 opacity-50" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56">
                        {['email_only', 'phone_only', 'both'].map((type) => {
                          const isSelected = filterContactType.includes(type);
                          const label =
                            type === 'email_only'
                              ? 'Email Only'
                              : type === 'phone_only'
                              ? 'Phone Only'
                              : 'Email & Phone';

                          return (
                            <DropdownMenuItem
                              key={type}
                              className="cursor-pointer"
                              onSelect={(e) => {
                                e.preventDefault();
                                if (isSelected) {
                                  setFilterContactType(filterContactType.filter((t) => t !== type));
                                } else {
                                  setFilterContactType([...filterContactType, type]);
                                }
                              }}
                            >
                              <div className="flex items-center gap-2 w-full">
                                <div className={`w-4 h-4 border rounded flex items-center justify-center ${isSelected ? 'bg-primary border-primary' : 'border-input'}`}>
                                  {isSelected && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                                </div>
                                <span className="flex-1">{label}</span>
                              </div>
                            </DropdownMenuItem>
                          );
                        })}
                        {filterContactType.length > 0 && (
                          <>
                            <div className="h-px bg-border my-1" />
                            <DropdownMenuItem
                              className="cursor-pointer text-muted-foreground"
                              onSelect={(e) => {
                                e.preventDefault();
                                setFilterContactType([]);
                              }}
                            >
                              <X className="w-4 h-4 mr-2" />
                              Clear Selection
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Fetched By</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full justify-between text-sm h-auto py-2">
                          {filterFetchedBy.length === 0
                            ? 'All Users'
                            : filterFetchedBy.length === 1
                            ? users.find(u => u.id === filterFetchedBy[0])?.name || 'System'
                            : `${filterFetchedBy.length} selected`}
                          <Filter className="ml-2 h-4 w-4 opacity-50" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56">
                        <DropdownMenuItem
                          className="cursor-pointer"
                          onSelect={(e) => {
                            e.preventDefault();
                            const isSelected = filterFetchedBy.includes('system');
                            if (isSelected) {
                              setFilterFetchedBy(filterFetchedBy.filter((id) => id !== 'system'));
                            } else {
                              setFilterFetchedBy([...filterFetchedBy, 'system']);
                            }
                          }}
                        >
                          <div className="flex items-center gap-2 w-full">
                            <div className={`w-4 h-4 border rounded flex items-center justify-center ${filterFetchedBy.includes('system') ? 'bg-primary border-primary' : 'border-input'}`}>
                              {filterFetchedBy.includes('system') && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                            </div>
                            <span className="flex-1">System</span>
                          </div>
                        </DropdownMenuItem>
                        {users.map((user) => {
                          const isSelected = filterFetchedBy.includes(user.id);
                          return (
                            <DropdownMenuItem
                              key={user.id}
                              className="cursor-pointer"
                              onSelect={(e) => {
                                e.preventDefault();
                                if (isSelected) {
                                  setFilterFetchedBy(filterFetchedBy.filter((id) => id !== user.id));
                                } else {
                                  setFilterFetchedBy([...filterFetchedBy, user.id]);
                                }
                              }}
                            >
                              <div className="flex items-center gap-2 w-full">
                                <div className={`w-4 h-4 border rounded flex items-center justify-center ${isSelected ? 'bg-primary border-primary' : 'border-input'}`}>
                                  {isSelected && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                                </div>
                                <span className="flex-1">{user.name}</span>
                              </div>
                            </DropdownMenuItem>
                          );
                        })}
                        {filterFetchedBy.length > 0 && (
                          <>
                            <div className="h-px bg-border my-1" />
                            <DropdownMenuItem
                              className="cursor-pointer text-muted-foreground"
                              onSelect={(e) => {
                                e.preventDefault();
                                setFilterFetchedBy([]);
                              }}
                            >
                              <X className="w-4 h-4 mr-2" />
                              Clear Selection
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Lead Source</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full justify-between text-sm h-auto py-2">
                          {filterLeadSource.length === 0
                            ? 'All Sources'
                            : filterLeadSource.length === 1
                            ? leadSources.find(s => s.id === filterLeadSource[0])?.name || 'Unknown'
                            : `${filterLeadSource.length} selected`}
                          <Filter className="ml-2 h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56 max-h-[300px] overflow-y-auto">
                        {leadSources.map((source) => {
                          const isSelected = filterLeadSource.includes(source.id);
                          return (
                            <DropdownMenuItem
                              key={source.id}
                              className="cursor-pointer"
                              onSelect={(e) => {
                                e.preventDefault();
                                if (isSelected) {
                                  setFilterLeadSource(filterLeadSource.filter((id) => id !== source.id));
                                } else {
                                  setFilterLeadSource([...filterLeadSource, source.id]);
                                }
                              }}
                            >
                              <div className="flex items-center gap-2 w-full">
                                <div className={`w-4 h-4 border rounded flex items-center justify-center ${isSelected ? 'bg-primary border-primary' : 'border-input'}`}>
                                  {isSelected && <CheckCircle2 className="w-3 h-3 text-primary-foreground" />}
                                </div>
                                <span className="flex-1">{source.name}</span>
                              </div>
                            </DropdownMenuItem>
                          );
                        })}
                        {filterLeadSource.length > 0 && (
                          <>
                            <div className="h-px bg-border my-1" />
                            <DropdownMenuItem
                              className="cursor-pointer text-muted-foreground"
                              onSelect={(e) => {
                                e.preventDefault();
                                setFilterLeadSource([]);
                              }}
                            >
                              <X className="w-4 h-4 mr-2" />
                              Clear Selection
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                {hasActiveFilters && (
                  <div className="mt-4 flex justify-end">
                    <Button onClick={clearFilters} variant="ghost" size="sm">
                      <X className="w-4 h-4 mr-2" />
                      Clear Filters
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent>
            {companies.length === 0 ? (
              <div className="text-center py-12">
                <Building2 className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No leads yet</h3>
                <p className="text-muted-foreground mb-6">
                  Use the filters above to search for qualified ERP prospects
                </p>
              </div>
            ) : filteredCompanies.length === 0 ? (
              <div className="text-center py-12">
                <Search className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No matches found</h3>
                <p className="text-muted-foreground mb-6">
                  Try adjusting your filters to see more results
                </p>
                <Button onClick={clearFilters} variant="outline">
                  Clear Filters
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto scrollable-content">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead className="min-w-[200px]">
                        <button
                          onClick={() => handleSort('name')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Company
                          {getSortIcon('name')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        <button
                          onClick={() => handleSort('industry')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Industry
                          {getSortIcon('industry')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden md:table-cell">
                        <button
                          onClick={() => handleSort('country')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Country
                          {getSortIcon('country')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden xl:table-cell">
                        <button
                          onClick={() => handleSort('employee_count')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Employees
                          {getSortIcon('employee_count')}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          onClick={() => handleSort('lead_score')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Score
                          {getSortIcon('lead_score')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden sm:table-cell">Contact</TableHead>
                      <TableHead className="hidden xl:table-cell">
                        <button
                          onClick={() => handleSort('last_contact_date')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Last Contact
                          {getSortIcon('last_contact_date')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        <button
                          onClick={() => handleSort('created_by_user_name')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Fetched By
                          {getSortIcon('created_by_user_name')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden xl:table-cell">
                        <button
                          onClick={() => handleSort('assigned_to_user_name')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Owner
                          {getSortIcon('assigned_to_user_name')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden md:table-cell">
                        <button
                          onClick={() => handleSort('discovered_at')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Added
                          {getSortIcon('discovered_at')}
                        </button>
                      </TableHead>
                      <TableHead className="hidden sm:table-cell">
                        <button
                          onClick={() => handleSort('status')}
                          className="flex items-center hover:text-foreground transition-colors font-semibold"
                        >
                          Status
                          {getSortIcon('status')}
                        </button>
                      </TableHead>
                      <TableHead className="text-right">
                        <span className="font-semibold">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedCompanies.map((company) => {
                      // Find the best contact to display - prioritize those with email or phone
                      const primaryContact = (() => {
                        if (!company.contacts || company.contacts.length === 0) return undefined;

                        // First try: decision maker with contact info
                        const decisionMakerWithInfo = company.contacts.find(
                          (c) => c.is_decision_maker && (c.email || c.phone)
                        );
                        if (decisionMakerWithInfo) return decisionMakerWithInfo;

                        // Second try: any contact with both email and phone
                        const contactWithBoth = company.contacts.find((c) => c.email && c.phone);
                        if (contactWithBoth) return contactWithBoth;

                        // Third try: any contact with email
                        const contactWithEmail = company.contacts.find((c) => c.email);
                        if (contactWithEmail) return contactWithEmail;

                        // Fourth try: any contact with phone
                        const contactWithPhone = company.contacts.find((c) => c.phone);
                        if (contactWithPhone) return contactWithPhone;

                        // Fall back to decision maker or first contact
                        return company.contacts.find((c) => c.is_decision_maker) || company.contacts[0];
                      })();

                      const getScoreBadge = (score: number) => {
                        if (score >= 100) return <Badge variant="error">HOT</Badge>;
                        if (score >= 70) return <Badge variant="warning">WARM</Badge>;
                        if (score >= 40) return <Badge variant="info">POTENTIAL</Badge>;
                        return <Badge variant="secondary">MONITOR</Badge>;
                      };

                      const isStarred = starredCompanyIds.has(company.id);

                      return (
                        <TableRow
                          key={company.id}
                          className="cursor-pointer hover:bg-accent/50 transition-colors"
                          onClick={() => handleCompanyClick(company)}
                        >
                          <TableCell className="text-center">
                            <button
                              onClick={(e) => toggleStarred(company.id, e)}
                              className="text-muted-foreground hover:text-yellow-500 transition-colors"
                              title={isStarred ? 'Unstar lead' : 'Star lead'}
                            >
                              <Star
                                className={`w-5 h-5 ${isStarred ? 'fill-yellow-500 text-yellow-500' : ''}`}
                              />
                            </button>
                          </TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <span className="line-clamp-2">{company.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <IndustryCell industry={company.industry} />
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <span className="text-sm text-muted-foreground">{company.country || '-'}</span>
                          </TableCell>
                          <TableCell className="hidden xl:table-cell">
                            <span className="text-sm text-muted-foreground">
                              {company.employee_count ? `~${company.employee_count.toLocaleString()}` : '-'}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold">{company.lead_score}</span>
                              {getScoreBadge(company.lead_score)}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {primaryContact ? (
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1 text-sm">
                                  <Mail className="w-3 h-3 text-muted-foreground" />
                                  <span className="text-muted-foreground truncate max-w-[150px]">
                                    {primaryContact.email || 'No email'}
                                  </span>
                                </div>
                                {primaryContact.phone && (
                                  <div className="flex items-center gap-1 text-sm">
                                    <Phone className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-muted-foreground">{primaryContact.phone}</span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">No contact</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden xl:table-cell">
                            {company.last_contact_method ? (
                              <div className="flex flex-col gap-1">
                                {company.last_contact_method === 'email' && (
                                  <div className="flex items-center gap-1.5">
                                    <Mail className="w-3.5 h-3.5 text-blue-500" />
                                    <Badge variant="secondary" className="text-xs">Email</Badge>
                                  </div>
                                )}
                                {company.last_contact_method === 'whatsapp' && (
                                  <div className="flex items-center gap-1.5">
                                    <MessageCircle className="w-3.5 h-3.5 text-green-500" />
                                    <Badge variant="secondary" className="text-xs">WhatsApp</Badge>
                                  </div>
                                )}
                                {company.last_contact_method === 'both' && (
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-1.5">
                                      <Mail className="w-3 h-3 text-blue-500" />
                                      <MessageCircle className="w-3 h-3 text-green-500" />
                                    </div>
                                    <Badge variant="success" className="text-xs">Both</Badge>
                                  </div>
                                )}
                                {company.last_contact_date && (
                                  <span className="text-xs text-muted-foreground">
                                    {formatDistanceToNow(new Date(company.last_contact_date), { addSuffix: true })}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <Badge variant="secondary" className="text-xs">Not Contacted</Badge>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <div className="flex items-center gap-2">
                              <Users className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                              <span className="text-sm text-muted-foreground">
                                {company.created_by_user_name || 'System'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden xl:table-cell">
                            {company.assigned_to_user_name ? (
                              <Badge variant="secondary" className="text-xs">
                                {company.assigned_to_user_name}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">Unassigned</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(
                                new Date(company.discovered_at || new Date().toISOString()),
                                { addSuffix: true }
                              )}
                            </span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <StatusBadge status={company.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={(e) => {
                                  e.stopPropagation();
                                  setAssigningCompany(company);
                                  setShowAssignDialog(true);
                                }}>
                                  <UserCog className="w-4 h-4 mr-2" />
                                  Assign Lead
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={(e) => {
                                  e.stopPropagation();
                                  setStatusUpdatingCompany(company);
                                  setShowStatusDialog(true);
                                }}>
                                  <Target className="w-4 h-4 mr-2" />
                                  Update Status
                                </DropdownMenuItem>
                                {company.source === 'Manual Entry' && (
                                  <>
                                    <DropdownMenuItem onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditLead(company, e);
                                    }}>
                                      <Edit className="w-4 h-4 mr-2" />
                                      Edit Lead
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteLead(company.id, e);
                                      }}
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Delete Lead
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Pagination Controls */}
            {filteredCompanies.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 px-3 sm:px-6 py-3 sm:py-4 border-t">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
                  <span>
                    Showing {startIndex + 1}-{Math.min(endIndex, filteredCompanies.length)} of {filteredCompanies.length} leads
                  </span>
                </div>

                <div className="flex items-center gap-2 sm:gap-4 flex-wrap justify-center">
                  <div className="flex items-center gap-2">
                    <label className="text-xs sm:text-sm text-muted-foreground hidden sm:inline">Per page:</label>
                    <select
                      value={itemsPerPage}
                      onChange={(e) => setItemsPerPage(Number(e.target.value))}
                      className="px-2 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm rounded-md border border-input bg-background"
                    >
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                      <option value={500}>500</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="hidden sm:inline-flex"
                    >
                      First
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="text-xs sm:text-sm px-2 sm:px-4"
                    >
                      <span className="sm:hidden">Prev</span>
                      <span className="hidden sm:inline">Previous</span>
                    </Button>
                    <span className="text-xs sm:text-sm text-muted-foreground px-1 sm:px-2">
                      <span className="hidden sm:inline">Page </span>{currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="text-xs sm:text-sm px-2 sm:px-4"
                    >
                      Next
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                      className="hidden sm:inline-flex"
                    >
                      Last
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Meetings Tab Content */}
      <TabsContent value="meetings" className="mt-6">
        <MeetingsTab companies={companies} />
      </TabsContent>
    </Tabs>
  </main>

      {/* Company Detail Modal */}
      <CompanyDetailModal
        company={selectedCompany}
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onContactEnriched={fetchData}
      />

      {/* Create Lead Dialog */}
      <CreateLeadDialog
        isOpen={showCreateLeadDialog}
        onClose={() => setShowCreateLeadDialog(false)}
        onSuccess={() => {
          fetchData(); // Refresh the leads list
        }}
      />

      {/* Edit Lead Dialog */}
      <CreateLeadDialog
        isOpen={showEditLeadDialog}
        onClose={() => {
          setShowEditLeadDialog(false);
          setEditingCompany(null);
        }}
        onSuccess={() => {
          fetchData(); // Refresh the leads list
        }}
        editingCompany={editingCompany}
      />

      {/* Assign Lead Dialog (from dashboard quick actions) */}
      <AssignLeadDialog
        open={showAssignDialog}
        onOpenChange={setShowAssignDialog}
        company={assigningCompany}
        onAssignSuccess={() => {
          fetchData(); // Refresh the leads list
          setAssigningCompany(null);
        }}
      />

      {/* Update Status Dialog */}
      {statusUpdatingCompany && (
        <UpdateStatusDialog
          open={showStatusDialog}
          onOpenChange={setShowStatusDialog}
          companyId={statusUpdatingCompany.id}
          companyName={statusUpdatingCompany.name}
          currentStatus={statusUpdatingCompany.status}
          onStatusUpdated={() => {
            fetchData(); // Refresh the leads list
            setStatusUpdatingCompany(null);
          }}
        />
      )}
    </div>
  );
}

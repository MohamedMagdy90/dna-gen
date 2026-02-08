'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Shield, Users, Plus, Edit2, Trash2, Save, X, LogOut, ChevronLeft, MessageCircle, Mail, Sparkles, Loader2, CheckCircle2, AlertCircle, Target, Tags, Calendar } from 'lucide-react';
import type { Role, UserWithRole, WhatsAppTemplate, EmailTemplate, UserKPIWithUser, KPIType, KPIPeriodType, LeadSource } from '@/types';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ManageOffDaysDialog } from '@/components/manage-off-days-dialog';

type Tab = 'roles' | 'users' | 'kpis' | 'lead-sources' | 'whatsapp' | 'email' | 'ai-research';

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('roles');
  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    can_delete_leads: false,
    can_see_all_leads: false,
    can_assign_leads: false,
    can_manage_kpis: false,
    can_view_team_performance: false,
    can_see_unassigned_leads: false
  });
  const [showNewRoleForm, setShowNewRoleForm] = useState(false);
  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    full_name: '',
    role_id: ''
  });
  const [showNewUserForm, setShowNewUserForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserWithRole | null>(null);
  const [editUserPassword, setEditUserPassword] = useState('');

  // WhatsApp state
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [whatsappTemplates, setWhatsappTemplates] = useState<WhatsAppTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<WhatsAppTemplate | null>(null);
  const [showNewTemplateForm, setShowNewTemplateForm] = useState(false);
  const [newTemplate, setNewTemplate] = useState({ name: '', message: '' });
  const [savingWhatsApp, setSavingWhatsApp] = useState(false);

  // Email state
  const [smtpConfig, setSmtpConfig] = useState({
    smtp_host: '',
    smtp_port: 587,
    smtp_user: '',
    smtp_password: '',
    smtp_from_name: '',
    smtp_secure: true,
  });
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [editingEmailTemplate, setEditingEmailTemplate] = useState<EmailTemplate | null>(null);
  const [showNewEmailTemplateForm, setShowNewEmailTemplateForm] = useState(false);
  const [newEmailTemplate, setNewEmailTemplate] = useState({ name: '', subject: '', html_body: '' });
  const [savingEmail, setSavingEmail] = useState(false);

  // AI Research state
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [savingAiSettings, setSavingAiSettings] = useState(false);
  const [aiSettingsSaved, setAiSettingsSaved] = useState(false);

  // KPI Management state
  const [kpis, setKpis] = useState<UserKPIWithUser[]>([]);
  const [showNewKPIForm, setShowNewKPIForm] = useState(false);
  const [editingKPI, setEditingKPI] = useState<UserKPIWithUser | null>(null);
  const [newKPI, setNewKPI] = useState({
    user_id: '',
    kpi_type: '' as KPIType,
    target_value: '',
    period_type: '' as KPIPeriodType,
  });
  const [savingKPI, setSavingKPI] = useState(false);

  // Lead Sources state
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [showNewLeadSourceForm, setShowNewLeadSourceForm] = useState(false);
  const [newLeadSource, setNewLeadSource] = useState({ name: '', description: '' });
  const [savingLeadSource, setSavingLeadSource] = useState(false);

  // Off days dialog state
  const [offDaysDialogOpen, setOffDaysDialogOpen] = useState(false);
  const [selectedUserForOffDays, setSelectedUserForOffDays] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    fetchData();
    fetchWhatsAppData();
    fetchEmailData();
    fetchAiSettings();
    fetchKPIs();
    fetchLeadSources();
  }, []);

  async function fetchData() {
    try {
      const [rolesRes, usersRes] = await Promise.all([
        fetch('/api/roles'),
        fetch('/api/users')
      ]);

      if (rolesRes.ok) {
        const rolesData = await rolesRes.json();
        setRoles(rolesData);
      }

      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(usersData.users || usersData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchWhatsAppData() {
    try {
      const [meRes, templatesRes] = await Promise.all([
        fetch('/api/users/me'),
        fetch('/api/whatsapp/templates')
      ]);

      if (meRes.ok) {
        const { user } = await meRes.json();
        setWhatsappNumber(user.whatsapp_number || '');
      }

      if (templatesRes.ok) {
        const { templates } = await templatesRes.json();
        setWhatsappTemplates(templates || []);
      }
    } catch (error) {
      console.error('Error fetching WhatsApp data:', error);
    }
  }

  async function fetchEmailData() {
    try {
      const [meRes, templatesRes] = await Promise.all([
        fetch('/api/users/me'),
        fetch('/api/email/templates')
      ]);

      if (meRes.ok) {
        const { user } = await meRes.json();
        setSmtpConfig({
          smtp_host: user.smtp_host || '',
          smtp_port: user.smtp_port || 587,
          smtp_user: user.smtp_user || '',
          smtp_password: user.smtp_password || '',
          smtp_from_name: user.smtp_from_name || '',
          smtp_secure: user.smtp_secure !== undefined ? user.smtp_secure : true,
        });
      }

      if (templatesRes.ok) {
        const { templates } = await templatesRes.json();
        setEmailTemplates(templates || []);
      }
    } catch (error) {
      console.error('Error fetching email data:', error);
    }
  }

  async function fetchAiSettings() {
    try {
      const response = await fetch('/api/ai-settings');
      if (response.ok) {
        const data = await response.json();
        setGeminiApiKey(data.gemini_api_key || '');
      }
    } catch (error) {
      console.error('Error fetching AI settings:', error);
    }
  }

  async function fetchKPIs() {
    try {
      const response = await fetch('/api/kpis');
      if (response.ok) {
        const data = await response.json();
        setKpis(data || []);
      }
    } catch (error) {
      console.error('Error fetching KPIs:', error);
    }
  }

  async function handleCreateKPI() {
    if (!newKPI.user_id || !newKPI.kpi_type || !newKPI.target_value || !newKPI.period_type) {
      alert('Please fill in all fields');
      return;
    }

    setSavingKPI(true);
    try {
      const response = await fetch('/api/kpis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: newKPI.user_id,
          kpi_type: newKPI.kpi_type,
          target_value: parseFloat(newKPI.target_value),
          period_type: newKPI.period_type,
        }),
      });

      if (response.ok) {
        setNewKPI({ user_id: '', kpi_type: '' as KPIType, target_value: '', period_type: '' as KPIPeriodType });
        setShowNewKPIForm(false);
        fetchKPIs();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create KPI');
      }
    } catch (error) {
      console.error('Error creating KPI:', error);
      alert('Failed to create KPI');
    } finally {
      setSavingKPI(false);
    }
  }

  async function handleUpdateKPI() {
    if (!editingKPI || !editingKPI.target_value || !editingKPI.period_type) {
      alert('Please fill in all fields');
      return;
    }

    setSavingKPI(true);
    try {
      const response = await fetch(`/api/kpis/${editingKPI.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_value: editingKPI.target_value,
          period_type: editingKPI.period_type,
        }),
      });

      if (response.ok) {
        setEditingKPI(null);
        fetchKPIs();
      } else {
        alert('Failed to update KPI');
      }
    } catch (error) {
      console.error('Error updating KPI:', error);
      alert('Failed to update KPI');
    } finally {
      setSavingKPI(false);
    }
  }

  async function handleDeleteKPI(kpiId: string) {
    if (!confirm('Are you sure you want to delete this KPI?')) {
      return;
    }

    try {
      const response = await fetch(`/api/kpis/${kpiId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchKPIs();
      } else {
        alert('Failed to delete KPI');
      }
    } catch (error) {
      console.error('Error deleting KPI:', error);
      alert('Failed to delete KPI');
    }
  }

  async function fetchLeadSources() {
    try {
      const response = await fetch('/api/lead-sources');
      if (response.ok) {
        const data = await response.json();
        setLeadSources(data || []);
      }
    } catch (error) {
      console.error('Error fetching lead sources:', error);
    }
  }

  async function handleCreateLeadSource() {
    if (!newLeadSource.name.trim()) {
      alert('Lead source name is required');
      return;
    }

    setSavingLeadSource(true);
    try {
      const response = await fetch('/api/lead-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLeadSource),
      });

      if (response.ok) {
        setNewLeadSource({ name: '', description: '' });
        setShowNewLeadSourceForm(false);
        fetchLeadSources();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create lead source');
      }
    } catch (error) {
      console.error('Error creating lead source:', error);
      alert('Failed to create lead source');
    } finally {
      setSavingLeadSource(false);
    }
  }

  async function handleDeleteLeadSource(id: string) {
    if (!confirm('Are you sure you want to delete this lead source?')) {
      return;
    }

    try {
      const response = await fetch(`/api/lead-sources?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchLeadSources();
      } else {
        alert('Failed to delete lead source');
      }
    } catch (error) {
      console.error('Error deleting lead source:', error);
      alert('Failed to delete lead source');
    }
  }

  async function handleSaveAiSettings() {
    setSavingAiSettings(true);
    setAiSettingsSaved(false);

    try {
      const response = await fetch('/api/ai-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gemini_api_key: geminiApiKey }),
      });

      if (response.ok) {
        setAiSettingsSaved(true);
        setTimeout(() => setAiSettingsSaved(false), 3000);
      } else {
        alert('Failed to save AI settings');
      }
    } catch (error) {
      console.error('Error saving AI settings:', error);
      alert('Failed to save AI settings');
    } finally {
      setSavingAiSettings(false);
    }
  }

  async function handleCreateRole() {
    try {
      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRole),
      });

      if (response.ok) {
        setNewRole({ name: '', description: '', can_delete_leads: false, can_see_all_leads: false, can_assign_leads: false, can_manage_kpis: false, can_view_team_performance: false, can_see_unassigned_leads: false });
        setShowNewRoleForm(false);
        fetchData();
      }
    } catch (error) {
      console.error('Error creating role:', error);
    }
  }

  async function handleUpdateRole(role: Role) {
    try {
      const response = await fetch(`/api/roles/${role.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(role),
      });

      if (response.ok) {
        setEditingRole(null);
        fetchData();
      }
    } catch (error) {
      console.error('Error updating role:', error);
    }
  }

  async function handleDeleteRole(roleId: string) {
    if (!confirm('Are you sure you want to delete this role?')) return;

    try {
      const response = await fetch(`/api/roles/${roleId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete role');
      }
    } catch (error) {
      console.error('Error deleting role:', error);
    }
  }

  async function handleCreateUser() {
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      });

      if (response.ok) {
        setNewUser({ email: '', password: '', full_name: '', role_id: '' });
        setShowNewUserForm(false);
        fetchData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create user');
      }
    } catch (error) {
      console.error('Error creating user:', error);
    }
  }

  async function handleUpdateUser(user: UserWithRole) {
    try {
      const updateData: {
        email: string;
        full_name: string;
        role_id: string | undefined;
        is_active: boolean;
        password?: string;
      } = {
        email: user.email,
        full_name: user.full_name,
        role_id: user.role_id,
        is_active: user.is_active,
      };

      if (editUserPassword) {
        updateData.password = editUserPassword;
      }

      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      if (response.ok) {
        setEditingUser(null);
        setEditUserPassword('');
        fetchData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update user');
      }
    } catch (error) {
      console.error('Error updating user:', error);
      alert('Failed to update user');
    }
  }

  async function handleDeleteUser(userId: string) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;

    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete user');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Failed to delete user');
    }
  }

  async function handleSaveWhatsAppNumber() {
    setSavingWhatsApp(true);
    try {
      const response = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsapp_number: whatsappNumber }),
      });

      if (response.ok) {
        alert('WhatsApp number saved successfully!');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to save WhatsApp number');
      }
    } catch (error) {
      console.error('Error saving WhatsApp number:', error);
      alert('Failed to save WhatsApp number');
    } finally {
      setSavingWhatsApp(false);
    }
  }

  async function handleCreateTemplate() {
    if (!newTemplate.name || !newTemplate.message) {
      alert('Please fill in both template name and message');
      return;
    }

    try {
      const response = await fetch('/api/whatsapp/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTemplate),
      });

      if (response.ok) {
        setNewTemplate({ name: '', message: '' });
        setShowNewTemplateForm(false);
        fetchWhatsAppData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create template');
      }
    } catch (error) {
      console.error('Error creating template:', error);
      alert('Failed to create template');
    }
  }

  async function handleUpdateTemplate(template: WhatsAppTemplate) {
    try {
      const response = await fetch('/api/whatsapp/templates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });

      if (response.ok) {
        setEditingTemplate(null);
        fetchWhatsAppData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update template');
      }
    } catch (error) {
      console.error('Error updating template:', error);
      alert('Failed to update template');
    }
  }

  async function handleDeleteTemplate(templateId: string) {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const response = await fetch(`/api/whatsapp/templates?id=${templateId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchWhatsAppData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete template');
      }
    } catch (error) {
      console.error('Error deleting template:', error);
      alert('Failed to delete template');
    }
  }

  // Email handlers
  async function handleSaveSmtpConfig() {
    setSavingEmail(true);
    try {
      const response = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(smtpConfig),
      });

      if (response.ok) {
        alert('SMTP configuration saved successfully!');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to save SMTP configuration');
      }
    } catch (error) {
      console.error('Error saving SMTP config:', error);
      alert('Failed to save SMTP configuration');
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleCreateEmailTemplate() {
    if (!newEmailTemplate.name || !newEmailTemplate.subject || !newEmailTemplate.html_body) {
      alert('Please fill in template name, subject, and HTML body');
      return;
    }

    try {
      const response = await fetch('/api/email/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEmailTemplate),
      });

      if (response.ok) {
        setNewEmailTemplate({ name: '', subject: '', html_body: '' });
        setShowNewEmailTemplateForm(false);
        fetchEmailData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create email template');
      }
    } catch (error) {
      console.error('Error creating email template:', error);
      alert('Failed to create email template');
    }
  }

  async function handleUpdateEmailTemplate(template: EmailTemplate) {
    try {
      const response = await fetch('/api/email/templates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });

      if (response.ok) {
        setEditingEmailTemplate(null);
        fetchEmailData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update email template');
      }
    } catch (error) {
      console.error('Error updating email template:', error);
      alert('Failed to update email template');
    }
  }

  async function handleDeleteEmailTemplate(templateId: string) {
    if (!confirm('Are you sure you want to delete this email template?')) return;

    try {
      const response = await fetch(`/api/email/templates?id=${templateId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchEmailData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete email template');
      }
    } catch (error) {
      console.error('Error deleting email template:', error);
      alert('Failed to delete email template');
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading settings...</p>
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
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <div className="h-8 sm:h-10">
                <Logo className="h-full" width={140} height={40} />
              </div>
              <div className="hidden md:block border-l pl-4 ml-1">
                <h1 className="text-xl sm:text-2xl font-bold">Settings</h1>
                <p className="text-sm text-muted-foreground">Manage roles and users</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
              <ThemeToggle />
              <Button
                onClick={() => router.push('/')}
                variant="outline"
                size="sm"
                className="flex-1 sm:flex-initial"
              >
                <ChevronLeft className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Dashboard</span>
              </Button>
              <Button
                onClick={handleLogout}
                variant="destructive"
                size="sm"
                className="flex-1 sm:flex-initial"
              >
                <LogOut className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Tabs */}
        <div className="flex gap-2 sm:gap-4 mb-6">
          <button
            onClick={() => setActiveTab('roles')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'roles'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Shield className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">Roles</span>
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'users'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Users className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">Users</span>
          </button>
          <button
            onClick={() => setActiveTab('kpis')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'kpis'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Target className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">KPIs</span>
          </button>
          <button
            onClick={() => setActiveTab('lead-sources')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'lead-sources'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Tags className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">Lead Sources</span>
          </button>
          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'whatsapp'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <MessageCircle className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
          <button
            onClick={() => setActiveTab('email')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'email'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Mail className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">Email</span>
          </button>
          <button
            onClick={() => setActiveTab('ai-research')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all ${
              activeTab === 'ai-research'
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-foreground hover:bg-accent'
            }`}
          >
            <Sparkles className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="hidden sm:inline">AI Research</span>
          </button>
        </div>

        {/* Roles Tab */}
        {activeTab === 'roles' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div>
                  <CardTitle>Role Management</CardTitle>
                  <CardDescription>Create and manage roles with custom permissions</CardDescription>
                </div>
                <Button
                  onClick={() => setShowNewRoleForm(true)}
                  size="sm"
                  className="w-full sm:w-auto"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Role
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {showNewRoleForm && (
                <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                  <h3 className="font-semibold mb-4">Create New Role</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Role Name *</label>
                      <Input
                        type="text"
                        value={newRole.name}
                        onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                        placeholder="e.g., Sales Manager"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Description</label>
                      <Input
                        type="text"
                        value={newRole.description}
                        onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                        placeholder="Role description"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_delete_leads}
                        onChange={(e) => setNewRole({ ...newRole, can_delete_leads: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can Delete Leads</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_see_all_leads}
                        onChange={(e) => setNewRole({ ...newRole, can_see_all_leads: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can See All Leads</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_assign_leads}
                        onChange={(e) => setNewRole({ ...newRole, can_assign_leads: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can Assign Leads</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_manage_kpis}
                        onChange={(e) => setNewRole({ ...newRole, can_manage_kpis: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can Manage KPIs</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_view_team_performance}
                        onChange={(e) => setNewRole({ ...newRole, can_view_team_performance: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can View Team Performance</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newRole.can_see_unassigned_leads}
                        onChange={(e) => setNewRole({ ...newRole, can_see_unassigned_leads: e.target.checked })}
                        className="w-4 h-4 rounded border-input"
                      />
                      <span className="text-sm">Can See Unassigned Leads</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleCreateRole} size="sm">
                      <Save className="w-4 h-4 mr-2" />
                      Create Role
                    </Button>
                    <Button onClick={() => setShowNewRoleForm(false)} variant="outline" size="sm">
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto scrollable-content">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Role Name</TableHead>
                      <TableHead className="hidden md:table-cell">Description</TableHead>
                      <TableHead className="hidden lg:table-cell">Delete</TableHead>
                      <TableHead className="hidden lg:table-cell">See All</TableHead>
                      <TableHead className="hidden lg:table-cell">Assign</TableHead>
                      <TableHead className="hidden lg:table-cell">KPIs</TableHead>
                      <TableHead className="hidden lg:table-cell">Team Perf</TableHead>
                      <TableHead className="hidden xl:table-cell">Unassigned</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roles.map((role) => (
                      <TableRow key={role.id}>
                        <TableCell className="font-medium">{role.name}</TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground">{role.description || '-'}</TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_delete_leads}
                              onChange={(e) => setEditingRole({ ...editingRole, can_delete_leads: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_delete_leads ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_see_all_leads}
                              onChange={(e) => setEditingRole({ ...editingRole, can_see_all_leads: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_see_all_leads ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_assign_leads}
                              onChange={(e) => setEditingRole({ ...editingRole, can_assign_leads: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_assign_leads ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_manage_kpis}
                              onChange={(e) => setEditingRole({ ...editingRole, can_manage_kpis: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_manage_kpis ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_view_team_performance}
                              onChange={(e) => setEditingRole({ ...editingRole, can_view_team_performance: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_view_team_performance ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {editingRole?.id === role.id ? (
                            <input
                              type="checkbox"
                              checked={editingRole.can_see_unassigned_leads}
                              onChange={(e) => setEditingRole({ ...editingRole, can_see_unassigned_leads: e.target.checked })}
                              className="w-4 h-4 rounded border-input"
                            />
                          ) : (
                            <span>{role.can_see_unassigned_leads ? '✅' : '❌'}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {role.is_system_role ? (
                            <Badge variant="secondary">System</Badge>
                          ) : (
                            <Badge variant="success">Custom</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {editingRole?.id === role.id ? (
                              <>
                                <Button onClick={() => handleUpdateRole(editingRole)} size="sm" variant="ghost">
                                  <Save className="w-4 h-4" />
                                </Button>
                                <Button onClick={() => setEditingRole(null)} size="sm" variant="ghost">
                                  <X className="w-4 h-4" />
                                </Button>
                              </>
                            ) : (
                              <>
                                {!role.is_system_role ? (
                                  <>
                                    <Button onClick={() => setEditingRole(role)} size="sm" variant="ghost">
                                      <Edit2 className="w-4 h-4" />
                                    </Button>
                                    <Button onClick={() => handleDeleteRole(role.id)} size="sm" variant="ghost" className="text-destructive">
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </>
                                ) : (
                                  <span className="text-xs text-muted-foreground italic">System role (cannot edit)</span>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div>
                  <CardTitle>User Management</CardTitle>
                  <CardDescription>Create users and assign roles</CardDescription>
                </div>
                <Button
                  onClick={() => setShowNewUserForm(true)}
                  size="sm"
                  className="w-full sm:w-auto"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create User
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {showNewUserForm && (
                <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                  <h3 className="font-semibold mb-4">Create New User</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Email *</label>
                      <Input
                        type="email"
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                        placeholder="user@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Full Name *</label>
                      <Input
                        type="text"
                        value={newUser.full_name}
                        onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                        placeholder="John Doe"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Password *</label>
                      <Input
                        type="password"
                        value={newUser.password}
                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                        placeholder="Min 8 chars, 1 uppercase, 1 number"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Role *</label>
                      <select
                        value={newUser.role_id}
                        onChange={(e) => setNewUser({ ...newUser, role_id: e.target.value })}
                        className="w-full px-3 h-10 sm:h-9 border border-input bg-background rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="">Select a role...</option>
                        {roles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleCreateUser} size="sm">
                      <Save className="w-4 h-4 mr-2" />
                      Create User
                    </Button>
                    <Button onClick={() => setShowNewUserForm(false)} variant="outline" size="sm">
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto scrollable-content">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden md:table-cell">Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead className="hidden lg:table-cell">Password</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden xl:table-cell">Last Login</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => {
                      const roleData = user.role_data as Role | undefined;
                      const isEditing = editingUser?.id === user.id;

                      return (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">
                            {isEditing ? (
                              <Input
                                type="text"
                                value={editingUser.full_name}
                                onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                                className="w-full"
                              />
                            ) : (
                              user.full_name
                            )}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {isEditing ? (
                              <Input
                                type="email"
                                value={editingUser.email}
                                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                                className="w-full"
                              />
                            ) : (
                              <span className="text-muted-foreground">{user.email}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <select
                                value={editingUser.role_id || ''}
                                onChange={(e) => setEditingUser({ ...editingUser, role_id: e.target.value })}
                                className="w-full px-2 py-1 border border-input bg-background rounded-md"
                              >
                                {roles.map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Badge variant="default">
                                {roleData?.name || user.role}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            {isEditing ? (
                              <Input
                                type="password"
                                value={editUserPassword}
                                onChange={(e) => setEditUserPassword(e.target.value)}
                                placeholder="Leave blank to keep current"
                                className="w-full"
                              />
                            ) : (
                              <span className="text-muted-foreground">••••••••</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <select
                                value={editingUser.is_active ? 'active' : 'inactive'}
                                onChange={(e) => setEditingUser({ ...editingUser, is_active: e.target.value === 'active' })}
                                className="px-2 py-1 border border-input bg-background rounded-md"
                              >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                              </select>
                            ) : user.is_active ? (
                              <Badge variant="success">Active</Badge>
                            ) : (
                              <Badge variant="secondary">Inactive</Badge>
                            )}
                          </TableCell>
                          <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                            {user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              {isEditing ? (
                                <>
                                  <Button
                                    onClick={() => handleUpdateUser(editingUser)}
                                    size="sm"
                                    variant="ghost"
                                    className="text-green-600 dark:text-green-400"
                                  >
                                    <Save className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      setEditingUser(null);
                                      setEditUserPassword('');
                                    }}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    onClick={() => {
                                      setSelectedUserForOffDays({ id: user.id, name: user.full_name });
                                      setOffDaysDialogOpen(true);
                                    }}
                                    size="sm"
                                    variant="ghost"
                                    title="Manage Off Days"
                                  >
                                    <Calendar className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      setEditingUser(user);
                                      setEditUserPassword('');
                                    }}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    onClick={() => handleDeleteUser(user.id)}
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* KPI Management Tab */}
        {activeTab === 'kpis' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div>
                  <CardTitle>KPI Management</CardTitle>
                  <CardDescription>Assign and manage user KPI targets</CardDescription>
                </div>
                <Button onClick={() => setShowNewKPIForm(true)} className="w-full sm:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Assign KPI
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {showNewKPIForm && (
                <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                  <h3 className="font-semibold mb-4">Assign New KPI</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">User</label>
                      <select
                        value={newKPI.user_id}
                        onChange={(e) => setNewKPI({ ...newKPI, user_id: e.target.value })}
                        className="w-full px-3 py-2 border rounded-md bg-background"
                      >
                        <option value="">Select User</option>
                        {users.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">KPI Type</label>
                      <select
                        value={newKPI.kpi_type}
                        onChange={(e) => setNewKPI({ ...newKPI, kpi_type: e.target.value as KPIType })}
                        className="w-full px-3 py-2 border rounded-md bg-background"
                      >
                        <option value="">Select KPI Type</option>
                        <option value="sales_target">Sales Target ($)</option>
                        <option value="contact_target">Contact Target (Count)</option>
                        <option value="meeting_target">Meeting Target (Count)</option>
                        <option value="proposal_target">Proposal Target ($)</option>
                        <option value="win_rate">Win Rate (%)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Target Value</label>
                      <Input
                        type="number"
                        value={newKPI.target_value}
                        onChange={(e) => setNewKPI({ ...newKPI, target_value: e.target.value })}
                        placeholder="Enter target value"
                        min="0"
                        step="0.01"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Period</label>
                      <select
                        value={newKPI.period_type}
                        onChange={(e) => setNewKPI({ ...newKPI, period_type: e.target.value as KPIPeriodType })}
                        className="w-full px-3 py-2 border rounded-md bg-background"
                      >
                        <option value="">Select Period</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button onClick={handleCreateKPI} disabled={savingKPI} className="flex-1 sm:flex-initial">
                      {savingKPI ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                      Save KPI
                    </Button>
                    <Button variant="outline" onClick={() => {
                      setShowNewKPIForm(false);
                      setNewKPI({ user_id: '', kpi_type: '' as KPIType, target_value: '', period_type: '' as KPIPeriodType });
                    }}>
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* KPIs Table */}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>KPI Type</TableHead>
                      <TableHead>Target Value</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {kpis.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          No KPIs assigned yet. Click &quot;Assign KPI&quot; to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      kpis.map((kpi) => (
                        <TableRow key={kpi.id}>
                          <TableCell>
                            <div className="font-medium">{kpi.user?.full_name}</div>
                            <div className="text-sm text-muted-foreground">{kpi.user?.email}</div>
                          </TableCell>
                          <TableCell>
                            {editingKPI?.id === kpi.id ? (
                              <select
                                value={editingKPI.kpi_type}
                                onChange={(e) => setEditingKPI({ ...editingKPI, kpi_type: e.target.value as KPIType })}
                                className="w-full px-2 py-1 border rounded-md bg-background text-sm"
                                disabled
                              >
                                <option value="sales_target">Sales Target ($)</option>
                                <option value="contact_target">Contact Target</option>
                                <option value="meeting_target">Meeting Target</option>
                                <option value="proposal_target">Proposal Target ($)</option>
                                <option value="win_rate">Win Rate (%)</option>
                              </select>
                            ) : (
                              <Badge variant="outline">
                                {kpi.kpi_type === 'sales_target' && 'Sales Target ($)'}
                                {kpi.kpi_type === 'contact_target' && 'Contact Target'}
                                {kpi.kpi_type === 'meeting_target' && 'Meeting Target'}
                                {kpi.kpi_type === 'proposal_target' && 'Proposal Target ($)'}
                                {kpi.kpi_type === 'win_rate' && 'Win Rate (%)'}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {editingKPI?.id === kpi.id ? (
                              <Input
                                type="number"
                                value={editingKPI.target_value}
                                onChange={(e) => setEditingKPI({ ...editingKPI, target_value: parseFloat(e.target.value) })}
                                className="w-24"
                                min="0"
                                step="0.01"
                              />
                            ) : (
                              <span className="font-medium">
                                {(kpi.kpi_type === 'sales_target' || kpi.kpi_type === 'proposal_target') && `${kpi.target_value.toLocaleString()}`}
                                {kpi.kpi_type === 'win_rate' && `${kpi.target_value}%`}
                                {(kpi.kpi_type === 'contact_target' || kpi.kpi_type === 'meeting_target') && kpi.target_value}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {editingKPI?.id === kpi.id ? (
                              <select
                                value={editingKPI.period_type}
                                onChange={(e) => setEditingKPI({ ...editingKPI, period_type: e.target.value as KPIPeriodType })}
                                className="w-full px-2 py-1 border rounded-md bg-background text-sm"
                              >
                                <option value="daily">Daily</option>
                                <option value="weekly">Weekly</option>
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                                <option value="yearly">Yearly</option>
                              </select>
                            ) : (
                              <Badge>
                                {kpi.period_type.charAt(0).toUpperCase() + kpi.period_type.slice(1)}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {editingKPI?.id === kpi.id ? (
                              <div className="flex justify-end gap-2">
                                <Button size="sm" onClick={handleUpdateKPI} disabled={savingKPI}>
                                  <Save className="w-4 h-4" />
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setEditingKPI(null)}>
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex justify-end gap-2">
                                <Button size="sm" variant="ghost" onClick={() => setEditingKPI(kpi)}>
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => handleDeleteKPI(kpi.id)}>
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Lead Sources Tab */}
        {activeTab === 'lead-sources' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div>
                  <CardTitle>Lead Sources</CardTitle>
                  <CardDescription>Manage available lead sources for manual lead entry</CardDescription>
                </div>
                <Button onClick={() => setShowNewLeadSourceForm(!showNewLeadSourceForm)}>
                  {showNewLeadSourceForm ? <X className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                  {showNewLeadSourceForm ? 'Cancel' : 'Add Lead Source'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {showNewLeadSourceForm && (
                <div className="mb-6 p-4 border rounded-lg space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Name *</label>
                      <Input
                        placeholder="e.g., Referral, Website Form"
                        value={newLeadSource.name}
                        onChange={(e) => setNewLeadSource({ ...newLeadSource, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Description</label>
                      <Input
                        placeholder="Optional description"
                        value={newLeadSource.description}
                        onChange={(e) => setNewLeadSource({ ...newLeadSource, description: e.target.value })}
                      />
                    </div>
                  </div>
                  <Button onClick={handleCreateLeadSource} disabled={savingLeadSource}>
                    {savingLeadSource && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Create Lead Source
                  </Button>
                </div>
              )}

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Created At</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leadSources.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No lead sources found. Add your first lead source above.
                        </TableCell>
                      </TableRow>
                    ) : (
                      leadSources.map((source) => (
                        <TableRow key={source.id}>
                          <TableCell className="font-medium">{source.name}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {source.description || '-'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(source.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="ghost" onClick={() => handleDeleteLeadSource(source.id)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* WhatsApp Tab */}
        {activeTab === 'whatsapp' && (
          <div className="space-y-6">
            {/* WhatsApp Number Section */}
            <Card>
              <CardHeader>
                <CardTitle>WhatsApp Settings</CardTitle>
                <CardDescription>Configure your WhatsApp number for messaging leads</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">
                      Your WhatsApp Number
                    </label>
                    <p className="text-xs text-muted-foreground mb-2">
                      Enter your number with country code (e.g., +97150XXXXXXX for UAE)
                    </p>
                    <div className="flex gap-2">
                      <Input
                        type="tel"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+971501234567"
                        className="flex-1"
                      />
                      <Button
                        onClick={handleSaveWhatsAppNumber}
                        disabled={savingWhatsApp}
                        className="w-auto"
                      >
                        {savingWhatsApp ? (
                          <>
                            <Save className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 mr-2" />
                            Save Number
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Templates Section */}
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                  <div>
                    <CardTitle>Message Templates</CardTitle>
                    <CardDescription>
                      Create reusable templates with variables: {'{name}'}, {'{company}'}, {'{job_title}'}
                    </CardDescription>
                  </div>
                  <Button
                    onClick={() => setShowNewTemplateForm(true)}
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    New Template
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {showNewTemplateForm && (
                  <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                    <h3 className="font-semibold mb-4">Create New Template</h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="block text-sm font-medium">Template Name *</label>
                        <Input
                          type="text"
                          value={newTemplate.name}
                          onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                          placeholder="e.g., Initial Outreach"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-sm font-medium">Message *</label>
                        <textarea
                          value={newTemplate.message}
                          onChange={(e) => setNewTemplate({ ...newTemplate, message: e.target.value })}
                          placeholder="Hi {name}, I noticed {company} is in the {job_title} role..."
                          className="w-full min-h-[120px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y"
                          rows={5}
                        />
                        <p className="text-xs text-muted-foreground">
                          Use {'{name}'} for contact name, {'{company}'} for company name, {'{job_title}'} for job title
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={handleCreateTemplate} className="flex-1">
                          <Save className="w-4 h-4 mr-2" />
                          Create Template
                        </Button>
                        <Button
                          onClick={() => {
                            setShowNewTemplateForm(false);
                            setNewTemplate({ name: '', message: '' });
                          }}
                          variant="outline"
                          className="flex-1"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {whatsappTemplates.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No templates yet. Create your first template to get started!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {whatsappTemplates.map((template) => (
                      <div
                        key={template.id}
                        className="p-4 border rounded-lg bg-card hover:bg-accent/50 transition-colors"
                      >
                        {editingTemplate?.id === template.id ? (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="block text-sm font-medium">Template Name</label>
                              <Input
                                type="text"
                                value={editingTemplate.name}
                                onChange={(e) =>
                                  setEditingTemplate({ ...editingTemplate, name: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="block text-sm font-medium">Message</label>
                              <textarea
                                value={editingTemplate.message}
                                onChange={(e) =>
                                  setEditingTemplate({ ...editingTemplate, message: e.target.value })
                                }
                                className="w-full min-h-[120px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y"
                                rows={5}
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={editingTemplate.is_active}
                                  onChange={(e) =>
                                    setEditingTemplate({
                                      ...editingTemplate,
                                      is_active: e.target.checked,
                                    })
                                  }
                                  className="w-4 h-4 rounded border-input"
                                />
                                <span className="text-sm">Active</span>
                              </label>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                onClick={() => handleUpdateTemplate(editingTemplate)}
                                size="sm"
                                className="flex-1"
                              >
                                <Save className="w-4 h-4 mr-2" />
                                Save Changes
                              </Button>
                              <Button
                                onClick={() => setEditingTemplate(null)}
                                variant="outline"
                                size="sm"
                                className="flex-1"
                              >
                                <X className="w-4 h-4 mr-2" />
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-start justify-between gap-4 mb-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-semibold">{template.name}</h4>
                                  <Badge variant={template.is_active ? 'success' : 'secondary'} className="text-xs">
                                    {template.is_active ? 'Active' : 'Inactive'}
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">
                                  {template.message}
                                </p>
                              </div>
                              <div className="flex gap-1 flex-shrink-0">
                                <Button
                                  onClick={() => setEditingTemplate(template)}
                                  variant="ghost"
                                  size="sm"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button
                                  onClick={() => handleDeleteTemplate(template.id)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Email Tab */}
        {activeTab === 'email' && (
          <div className="space-y-6">
            {/* SMTP Configuration Section */}
            <Card>
              <CardHeader>
                <CardTitle>Email SMTP Configuration</CardTitle>
                <CardDescription>Configure your SMTP settings to send emails from your own email server</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        SMTP Host *
                      </label>
                      <Input
                        type="text"
                        value={smtpConfig.smtp_host}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_host: e.target.value })}
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        SMTP Port *
                      </label>
                      <Input
                        type="number"
                        value={smtpConfig.smtp_port}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_port: parseInt(e.target.value) || 587 })}
                        placeholder="587"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        SMTP Username *
                      </label>
                      <Input
                        type="text"
                        value={smtpConfig.smtp_user}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_user: e.target.value })}
                        placeholder="your-email@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        SMTP Password *
                      </label>
                      <Input
                        type="password"
                        value={smtpConfig.smtp_password}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_password: e.target.value })}
                        placeholder="Your app password"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        From Name
                      </label>
                      <Input
                        type="text"
                        value={smtpConfig.smtp_from_name}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_from_name: e.target.value })}
                        placeholder="John Doe"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 h-full pt-6">
                        <input
                          type="checkbox"
                          checked={smtpConfig.smtp_secure}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, smtp_secure: e.target.checked })}
                          className="w-4 h-4 rounded border-input"
                        />
                        <span className="text-sm">Use TLS/SSL</span>
                      </label>
                    </div>
                  </div>
                  <Button
                    onClick={handleSaveSmtpConfig}
                    disabled={savingEmail}
                    className="w-full md:w-auto"
                  >
                    {savingEmail ? (
                      <>
                        <Save className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save SMTP Configuration
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Email Templates Section */}
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                  <div>
                    <CardTitle>Email Templates</CardTitle>
                    <CardDescription>
                      Create HTML email templates with variables: {'{name}'}, {'{company}'}, {'{job_title}'}
                    </CardDescription>
                  </div>
                  <Button
                    onClick={() => setShowNewEmailTemplateForm(true)}
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    New Email Template
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {showNewEmailTemplateForm && (
                  <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                    <h3 className="font-semibold mb-4">Create New Email Template</h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="block text-sm font-medium">Template Name *</label>
                        <Input
                          type="text"
                          value={newEmailTemplate.name}
                          onChange={(e) => setNewEmailTemplate({ ...newEmailTemplate, name: e.target.value })}
                          placeholder="e.g., Initial Outreach Email"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-sm font-medium">Subject *</label>
                        <Input
                          type="text"
                          value={newEmailTemplate.subject}
                          onChange={(e) => setNewEmailTemplate({ ...newEmailTemplate, subject: e.target.value })}
                          placeholder="Meeting with {company}"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-sm font-medium">HTML Body *</label>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <textarea
                              value={newEmailTemplate.html_body}
                              onChange={(e) => setNewEmailTemplate({ ...newEmailTemplate, html_body: e.target.value })}
                              placeholder="<h1>Hi {name},</h1><p>I noticed {company} is looking for...</p>"
                              className="w-full min-h-[300px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y font-mono"
                              rows={12}
                            />
                            <p className="text-xs text-muted-foreground">
                              Use HTML tags and variables: {'{name}'}, {'{company}'}, {'{job_title}'}
                            </p>
                          </div>
                          <div className="space-y-2">
                            <label className="block text-xs font-medium text-muted-foreground">Live Preview</label>
                            <div className="w-full min-h-[300px] p-4 rounded-md border border-input bg-white overflow-auto">
                              {newEmailTemplate.html_body ? (
                                <div
                                  dangerouslySetInnerHTML={{
                                    __html: newEmailTemplate.html_body
                                      .replace(/{name}/g, '<span class="bg-yellow-200 px-1 rounded">John Doe</span>')
                                      .replace(/{company}/g, '<span class="bg-yellow-200 px-1 rounded">Acme Corp</span>')
                                      .replace(/{job_title}/g, '<span class="bg-yellow-200 px-1 rounded">CEO</span>')
                                  }}
                                />
                              ) : (
                                <p className="text-sm text-muted-foreground text-center py-8">
                                  HTML preview will appear here
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={handleCreateEmailTemplate} className="flex-1">
                          <Save className="w-4 h-4 mr-2" />
                          Create Template
                        </Button>
                        <Button
                          onClick={() => {
                            setShowNewEmailTemplateForm(false);
                            setNewEmailTemplate({ name: '', subject: '', html_body: '' });
                          }}
                          variant="outline"
                          className="flex-1"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {emailTemplates.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Mail className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No email templates yet. Create your first template to get started!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {emailTemplates.map((template) => (
                      <div
                        key={template.id}
                        className="p-4 border rounded-lg bg-card hover:bg-accent/50 transition-colors"
                      >
                        {editingEmailTemplate?.id === template.id ? (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="block text-sm font-medium">Template Name</label>
                              <Input
                                type="text"
                                value={editingEmailTemplate.name}
                                onChange={(e) =>
                                  setEditingEmailTemplate({ ...editingEmailTemplate, name: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="block text-sm font-medium">Subject</label>
                              <Input
                                type="text"
                                value={editingEmailTemplate.subject}
                                onChange={(e) =>
                                  setEditingEmailTemplate({ ...editingEmailTemplate, subject: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="block text-sm font-medium">HTML Body</label>
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <textarea
                                    value={editingEmailTemplate.html_body}
                                    onChange={(e) =>
                                      setEditingEmailTemplate({ ...editingEmailTemplate, html_body: e.target.value })
                                    }
                                    className="w-full min-h-[300px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y font-mono"
                                    rows={12}
                                  />
                                  <p className="text-xs text-muted-foreground">
                                    Use HTML tags and variables: {'{name}'}, {'{company}'}, {'{job_title}'}
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <label className="block text-xs font-medium text-muted-foreground">Live Preview</label>
                                  <div className="w-full min-h-[300px] p-4 rounded-md border border-input bg-white overflow-auto">
                                    {editingEmailTemplate.html_body ? (
                                      <div
                                        dangerouslySetInnerHTML={{
                                          __html: editingEmailTemplate.html_body
                                            .replace(/{name}/g, '<span class="bg-yellow-200 px-1 rounded">John Doe</span>')
                                            .replace(/{company}/g, '<span class="bg-yellow-200 px-1 rounded">Acme Corp</span>')
                                            .replace(/{job_title}/g, '<span class="bg-yellow-200 px-1 rounded">CEO</span>')
                                        }}
                                      />
                                    ) : (
                                      <p className="text-sm text-muted-foreground text-center py-8">
                                        HTML preview will appear here
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={editingEmailTemplate.is_active}
                                  onChange={(e) =>
                                    setEditingEmailTemplate({
                                      ...editingEmailTemplate,
                                      is_active: e.target.checked,
                                    })
                                  }
                                  className="w-4 h-4 rounded border-input"
                                />
                                <span className="text-sm">Active</span>
                              </label>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                onClick={() => handleUpdateEmailTemplate(editingEmailTemplate)}
                                size="sm"
                                className="flex-1"
                              >
                                <Save className="w-4 h-4 mr-2" />
                                Save Changes
                              </Button>
                              <Button
                                onClick={() => setEditingEmailTemplate(null)}
                                variant="outline"
                                size="sm"
                                className="flex-1"
                              >
                                <X className="w-4 h-4 mr-2" />
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-lg">{template.name}</h3>
                                <p className="text-sm text-muted-foreground truncate mt-1">
                                  <strong>Subject:</strong> {template.subject}
                                </p>
                                <div className="mt-2 p-2 bg-muted rounded text-xs font-mono max-h-32 overflow-auto">
                                  {template.html_body.slice(0, 200)}
                                  {template.html_body.length > 200 && '...'}
                                </div>
                                <div className="mt-2">
                                  <Badge variant={template.is_active ? 'success' : 'secondary'}>
                                    {template.is_active ? 'Active' : 'Inactive'}
                                  </Badge>
                                </div>
                              </div>
                              <div className="flex gap-1 flex-shrink-0">
                                <Button
                                  onClick={() => setEditingEmailTemplate(template)}
                                  variant="ghost"
                                  size="sm"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button
                                  onClick={() => handleDeleteEmailTemplate(template.id)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* AI Research Tab */}
        {activeTab === 'ai-research' && (
          <Card>
            <CardHeader>
              <CardTitle>AI Research Settings</CardTitle>
              <CardDescription>Configure AI-powered company research with Google Gemini</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                  <div className="flex items-start gap-3">
                    <Sparkles className="w-5 h-5 text-primary mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">How it works</h3>
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                        <li>Click "AI Research" button on any company in the dashboard</li>
                        <li>AI automatically searches for company website and information</li>
                        <li>Summarizes business type, products, services, and company size</li>
                        <li>Results are saved in database - no re-searching needed</li>
                        <li>Helps you gather intelligence before revealing contact info (spending credits)</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 border-l-4 border-primary bg-primary/5 rounded">
                    <h4 className="font-semibold mb-2">Get Your Free API Key</h4>
                    <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                      <li>Visit <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-primary underline">Google AI Studio</a></li>
                      <li>Click "Create API Key"</li>
                      <li>Copy the key and paste it below</li>
                    </ol>
                    <p className="text-xs text-muted-foreground mt-2">
                      Free tier: 1,500 requests per day (more than enough for daily use)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium">Google Gemini API Key</label>
                    <Input
                      type="password"
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                      placeholder="Enter your Gemini API key"
                      className="font-mono"
                    />
                    <p className="text-xs text-muted-foreground">
                      Your API key is securely stored and only visible to you
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveAiSettings}
                      disabled={savingAiSettings || !geminiApiKey.trim()}
                      className="w-full sm:w-auto"
                    >
                      {savingAiSettings ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Save API Key
                        </>
                      )}
                    </Button>
                    {aiSettingsSaved && (
                      <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span className="text-sm font-medium">Saved successfully!</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold text-amber-900 dark:text-amber-100 mb-1">Privacy & Cost</p>
                      <ul className="space-y-1 text-amber-800 dark:text-amber-200">
                        <li>• Company names and countries are sent to Google Gemini for research</li>
                        <li>• Free tier: 1,500 requests/day (resets daily)</li>
                        <li>• Research results are cached in your database</li>
                        <li>• You can review what data is sent in the browser console</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Off Days Management Dialog */}
      {selectedUserForOffDays && (
        <ManageOffDaysDialog
          userId={selectedUserForOffDays.id}
          userName={selectedUserForOffDays.name}
          open={offDaysDialogOpen}
          onOpenChange={setOffDaysDialogOpen}
        />
      )}
    </div>
  );
}

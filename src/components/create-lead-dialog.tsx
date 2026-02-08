'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, X, Loader2 } from 'lucide-react';
import type { CountryData, CityData, IndustryData, JobTitleData, CompanyWithContacts, LeadSource } from '@/types';

interface ContactFormData {
  id: string;
  full_name: string;
  job_title: string;
  email: string;
  phone: string;
  is_decision_maker: boolean;
}

interface CreateLeadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingCompany?: CompanyWithContacts | null;
}

export function CreateLeadDialog({ isOpen, onClose, onSuccess, editingCompany }: CreateLeadDialogProps) {
  const isEditing = !!editingCompany;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countries, setCountries] = useState<CountryData[]>([]);
  const [cities, setCities] = useState<CityData[]>([]);
  const [availableIndustries, setAvailableIndustries] = useState<IndustryData[]>([]);
  const [availableJobTitles, setAvailableJobTitles] = useState<JobTitleData[]>([]);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);

  // Company fields
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [countryId, setCountryId] = useState('');
  const [cityId, setCityId] = useState('');
  const [employeeCount, setEmployeeCount] = useState('');
  const [website, setWebsite] = useState('');

  // Contacts array
  const [contacts, setContacts] = useState<ContactFormData[]>([
    {
      id: crypto.randomUUID(),
      full_name: '',
      job_title: '',
      email: '',
      phone: '',
      is_decision_maker: false,
    },
  ]);

  // Fetch countries, cities, industries, job titles, and lead sources when dialog opens
  useEffect(() => {
    if (isOpen) {
      // Fetch countries
      fetch('/api/countries')
        .then((res) => res.json())
        .then((data) => setCountries(data as CountryData[]))
        .catch((err) => console.error('Error fetching countries:', err));

      // Fetch industries from database
      fetch('/api/industries')
        .then((res) => res.json())
        .then((data) => setAvailableIndustries(data as IndustryData[]))
        .catch((err) => console.error('Error fetching industries:', err));

      // Fetch job titles from database
      fetch('/api/job-titles')
        .then((res) => res.json())
        .then((data) => setAvailableJobTitles(data as JobTitleData[]))
        .catch((err) => console.error('Error fetching job titles:', err));

      // Fetch lead sources
      fetch('/api/lead-sources')
        .then((res) => res.json())
        .then((data) => setLeadSources(data as LeadSource[]))
        .catch((err) => console.error('Error fetching lead sources:', err));
    }
  }, [isOpen]);

  // Fetch cities when country changes
  useEffect(() => {
    if (countryId) {
      fetch(`/api/cities?country_id=${countryId}`)
        .then((res) => res.json())
        .then((data) => setCities(data as CityData[]))
        .catch((err) => console.error('Error fetching cities:', err));
    } else {
      setCities([]);
      setCityId('');
    }
  }, [countryId]);

  // Populate form when editing an existing company
  useEffect(() => {
    if (editingCompany && isOpen) {
      setCompanyName(editingCompany.name);
      setIndustry(editingCompany.industry || '');
      setEmployeeCount(editingCompany.employee_count ? String(editingCompany.employee_count) : '');
      setWebsite(editingCompany.website || '');

      // Find country ID from country name
      const matchingCountry = countries.find((c) => c.name === editingCompany.country);
      if (matchingCountry) {
        setCountryId(matchingCountry.id);
      }

      // Populate contacts
      if (editingCompany.contacts && editingCompany.contacts.length > 0) {
        setContacts(
          editingCompany.contacts.map((contact) => ({
            id: contact.id,
            full_name: contact.full_name,
            job_title: contact.job_title,
            email: contact.email || '',
            phone: contact.phone || '',
            is_decision_maker: contact.is_decision_maker,
          }))
        );
      }
    } else if (!isOpen) {
      // Reset form when dialog closes
      resetForm();
    }
  }, [editingCompany, isOpen, countries]);

  const addContact = () => {
    setContacts([
      ...contacts,
      {
        id: crypto.randomUUID(),
        full_name: '',
        job_title: '',
        email: '',
        phone: '',
        is_decision_maker: false,
      },
    ]);
  };

  const removeContact = (id: string) => {
    if (contacts.length === 1) return; // Keep at least one contact
    setContacts(contacts.filter((c) => c.id !== id));
  };

  const updateContact = (id: string, field: keyof ContactFormData, value: string | boolean) => {
    setContacts(
      contacts.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const resetForm = () => {
    setCompanyName('');
    setIndustry('');
    setLeadSource('');
    setCountryId('');
    setCityId('');
    setEmployeeCount('');
    setWebsite('');
    setContacts([
      {
        id: crypto.randomUUID(),
        full_name: '',
        job_title: '',
        email: '',
        phone: '',
        is_decision_maker: false,
      },
    ]);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate company name
    if (!companyName.trim()) {
      setError('Company name is required');
      return;
    }

    // Validate lead source (required for manual entry)
    if (!leadSource) {
      setError('Lead source is required');
      return;
    }

    // Validate at least one contact with name and title
    const validContacts = contacts.filter((c) => c.full_name.trim() && c.job_title.trim());
    if (validContacts.length === 0) {
      setError('At least one contact with name and job title is required');
      return;
    }

    setLoading(true);

    try {
      // Get apollo_location from selected city (or just country name if no city)
      let locationValue: string | undefined;
      if (cityId && cities.length > 0) {
        const selectedCity = cities.find((cityItem) => cityItem.id === cityId);
        locationValue = selectedCity?.apollo_location;
      } else if (countryId && countries.length > 0) {
        const selectedCountry = countries.find((countryItem) => countryItem.id === countryId);
        locationValue = selectedCountry?.name;
      }

      const response = await fetch('/api/leads', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditing && { company_id: editingCompany.id }),
          company_name: companyName,
          industry: industry || undefined,
          lead_source: leadSource,
          country: locationValue,
          employee_count: employeeCount ? Number.parseInt(employeeCount, 10) : undefined,
          website: website || undefined,
          contacts: validContacts.map((c) => ({
            full_name: c.full_name,
            job_title: c.job_title,
            email: c.email || undefined,
            phone: c.phone || undefined,
            is_decision_maker: c.is_decision_maker,
          })),
        }),
      });

      if (response.ok) {
        resetForm();
        onSuccess();
        onClose();
      } else {
        const data = await response.json();
        setError(data.error || `Failed to ${isEditing ? 'update' : 'create'} lead`);
      }
    } catch (err) {
      console.error('Error creating lead:', err);
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Lead' : 'Create Manual Lead'}</DialogTitle>
          <DialogDescription>
            Add a new lead manually by entering company and contact details
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Company Details Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Company Details</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Company Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Enter company name"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Lead Source <span className="text-destructive">*</span>
                </label>
                <select
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                >
                  <option value="">Select lead source</option>
                  {leadSources.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Industry</label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                >
                  <option value="">Select industry</option>
                  {availableIndustries.map((ind) => (
                    <option key={ind.id} value={ind.name}>
                      {ind.icon && `${ind.icon} `}{ind.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Country</label>
                <select
                  value={countryId}
                  onChange={(e) => setCountryId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                >
                  <option value="">Select country</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  City {countryId && <span className="text-muted-foreground text-xs">(Optional)</span>}
                </label>
                <select
                  value={cityId}
                  onChange={(e) => setCityId(e.target.value)}
                  disabled={!countryId}
                  className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">{countryId ? 'Select city (optional)' : 'Select country first'}</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.region && `(${c.region})`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Employee Count</label>
                <Input
                  type="number"
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(e.target.value)}
                  placeholder="e.g., 100"
                  min="1"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium">Website</label>
                <Input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                />
              </div>
            </div>
          </div>

          {/* Contacts Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                Contacts <span className="text-destructive">*</span>
              </h3>
              <Button
                type="button"
                onClick={addContact}
                variant="outline"
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Contact
              </Button>
            </div>

            {contacts.map((contact, index) => (
              <div
                key={contact.id}
                className="p-4 border rounded-lg bg-muted/30 space-y-3"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Contact {index + 1}</span>
                  {contacts.length > 1 && (
                    <Button
                      type="button"
                      onClick={() => removeContact(contact.id)}
                      variant="ghost"
                      size="sm"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Full Name <span className="text-destructive">*</span>
                    </label>
                    <Input
                      value={contact.full_name}
                      onChange={(e) =>
                        updateContact(contact.id, 'full_name', e.target.value)
                      }
                      placeholder="Enter full name"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Job Title <span className="text-destructive">*</span>
                    </label>
                    <select
                      value={contact.job_title}
                      onChange={(e) =>
                        updateContact(contact.id, 'job_title', e.target.value)
                      }
                      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
                      required
                    >
                      <option value="">Select job title</option>
                      {availableJobTitles.map((jobTitle) => (
                        <option key={jobTitle.id} value={jobTitle.title}>
                          {jobTitle.title}
                          {jobTitle.seniority_level && ` (${jobTitle.seniority_level})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Email</label>
                    <Input
                      type="email"
                      value={contact.email}
                      onChange={(e) =>
                        updateContact(contact.id, 'email', e.target.value)
                      }
                      placeholder="contact@company.com"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Phone</label>
                    <Input
                      type="tel"
                      value={contact.phone}
                      onChange={(e) =>
                        updateContact(contact.id, 'phone', e.target.value)
                      }
                      placeholder="+974 XXXX XXXX"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`decision-maker-${contact.id}`}
                      checked={contact.is_decision_maker}
                      onChange={(e) =>
                        updateContact(contact.id, 'is_decision_maker', e.target.checked)
                      }
                      className="rounded border-input"
                    />
                    <label
                      htmlFor={`decision-maker-${contact.id}`}
                      className="text-sm font-medium"
                    >
                      Decision Maker
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              variant="outline"
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isEditing ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                isEditing ? 'Update Lead' : 'Create Lead'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, Filter, Loader2, Building2, Users, DollarSign, Briefcase, Code, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { CountryData, CityData, IndustryData, JobTitleData } from '@/types';

interface SearchFilters {
  countries: string[];
  industries: string[];
  employeeRanges: string[];
  revenueMin: number;
  technologies: string[];
  jobTitles: string[];
  companyName?: string;
}

interface LeadSearchFiltersProps {
  onSearch: (filters: SearchFilters, resetProgress?: boolean) => Promise<void>;
  isSearching: boolean;
}

export function LeadSearchFilters({ onSearch, isSearching }: LeadSearchFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [countries, setCountries] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedEmployeeRanges, setSelectedEmployeeRanges] = useState<string[]>(['1-20', '20-200']); // Default: Micro and SME
  const [selectedJobTitles, setSelectedJobTitles] = useState<string[]>([
    // C-Level Executives (both abbreviations and full titles)
    'CEO',
    'Chief Executive Officer',
    'CFO',
    'Chief Financial Officer',
    'COO',
    'Chief Operating Officer',
    'CTO',
    'Chief Technology Officer',
    'CIO',
    'Chief Information Officer',
    'CMO',
    'Chief Marketing Officer',
    'CHRO',
    'Chief Human Resources Officer',
    'Chief HR Officer',

    // Executive Leadership
    'Managing Director',
    'President',
    'Vice President',
    'VP',
    'Vice Chairman',
    'Chairman',
    'Owner',
    'Co-Founder',
    'Founder',
    'Partner',
    'Managing Partner',

    // Combined Executive Titles (common in Gulf region)
    'Vice Chairman and President',
    'Chairman and CEO',
    'Chairman and Managing Director',
    'President and CEO',
    'Managing Director and CEO',
    'Owner and CEO',
    'Founder and CEO',
    'Co-Founder and CEO',

    // Vice Presidents (full titles)
    'VP of Finance',
    'Vice President of Finance',
    'VP of Operations',
    'Vice President of Operations',
    'VP of IT',
    'Vice President of IT',
    'VP of Information Technology',
    'VP of Supply Chain',
    'Vice President of Supply Chain',
    'VP of Human Resources',
    'Vice President of Human Resources',
    'VP of Sales',
    'Vice President of Sales',
    'VP of Marketing',
    'Vice President of Marketing',

    // Directors
    'Finance Director',
    'Director of Finance',
    'Financial Director',
    'Operations Director',
    'Director of Operations',
    'IT Director',
    'Director of IT',
    'Director of Information Technology',
    'Supply Chain Director',
    'Director of Supply Chain',
    'HR Director',
    'Director of HR',
    'Director of Human Resources',
    'Procurement Director',
    'Director of Procurement',
    'Sales Director',
    'Director of Sales',
    'Marketing Director',
    'Director of Marketing',

    // Managers
    'Finance Manager',
    'Financial Manager',
    'Operations Manager',
    'IT Manager',
    'Information Technology Manager',
    'Supply Chain Manager',
    'HR Manager',
    'Human Resources Manager',
    'Procurement Manager',
    'Warehouse Manager',
    'Production Manager',
    'Logistics Manager',
    'Inventory Manager',
    'Quality Manager',
    'Plant Manager',
    'General Manager',

    // Controllers & Accountants
    'Financial Controller',
    'Controller',
    'Accounting Manager',
    'Chief Accountant',
    'Accountant',

    // Specialists
    'Business Analyst',
    'ERP Manager',
    'Systems Manager',
    'Project Manager',
    'Product Manager'
  ]);
  const [companyName, setCompanyName] = useState('');
  const [industrySearch, setIndustrySearch] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [resetProgress, setResetProgress] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Database-driven countries, cities, industries, and job titles
  const [availableCountries, setAvailableCountries] = useState<CountryData[]>([]);
  const [availableCities, setAvailableCities] = useState<CityData[]>([]);
  const [availableIndustries, setAvailableIndustries] = useState<IndustryData[]>([]);
  const [availableJobTitles, setAvailableJobTitles] = useState<JobTitleData[]>([]);

  // Fetch all dropdown data from database on mount
  useEffect(() => {
    // Fetch countries
    fetch('/api/countries')
      .then((res) => res.json())
      .then((data: CountryData[]) => setAvailableCountries(data))
      .catch((err) => console.error('Error fetching countries:', err));

    // Fetch industries
    fetch('/api/industries')
      .then((res) => res.json())
      .then((data: IndustryData[]) => setAvailableIndustries(data))
      .catch((err) => console.error('Error fetching industries:', err));

    // Fetch job titles
    fetch('/api/job-titles')
      .then((res) => res.json())
      .then((data: JobTitleData[]) => setAvailableJobTitles(data))
      .catch((err) => console.error('Error fetching job titles:', err));
  }, []);

  // Fetch cities when a country is selected
  useEffect(() => {
    if (countries.length > 0) {
      // Find the selected country IDs
      const selectedCountryIds = availableCountries
        .filter((c) => countries.includes(c.name))
        .map((c) => c.id);

      if (selectedCountryIds.length > 0) {
        // Fetch cities for all selected countries
        Promise.all(
          selectedCountryIds.map((id) =>
            fetch(`/api/cities?country_id=${id}`).then((res) => res.json())
          )
        )
          .then((results) => {
            const allCities = results.flat();
            setAvailableCities(allCities);
          })
          .catch((err) => console.error('Error fetching cities:', err));
      } else {
        setAvailableCities([]);
      }
    } else {
      setAvailableCities([]);
      setSelectedCities([]);
    }
  }, [countries, availableCountries]);

  // Filter countries and industries based on search
  const filteredCountries = availableCountries.filter((country) =>
    country.name.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const filteredIndustries = availableIndustries.filter((industry) =>
    industry.name.toLowerCase().includes(industrySearch.toLowerCase())
  );

  const employeeRanges = [
    { value: '1-20', label: '1-20 (Micro)', description: 'Micro Enterprise' },
    { value: '20-200', label: '20-200 (SME)', description: 'Small to Medium Enterprise' },
    { value: '200-1000', label: '200-1,000 (Mid-Market)', description: 'Mid-Market Enterprise' },
    { value: '1000+', label: '1,000+ (Enterprise)', description: 'Large Enterprise' },
  ];

  const toggleCountry = (country: string) => {
    setCountries(prev => {
      const newCountries = prev.includes(country) ? prev.filter(c => c !== country) : [...prev, country];
      // Clear cities if deselecting Saudi Arabia
      if (country === 'Saudi Arabia' && !newCountries.includes('Saudi Arabia')) {
        setSelectedCities([]);
      }
      return newCountries;
    });
  };

  const toggleCity = (city: string) => {
    setSelectedCities(prev =>
      prev.includes(city) ? prev.filter(c => c !== city) : [...prev, city]
    );
  };

  const toggleIndustry = (industryName: string) => {
    setSelectedIndustries(prev =>
      prev.includes(industryName) ? prev.filter(i => i !== industryName) : [...prev, industryName]
    );
  };

  const toggleEmployeeRange = (range: string) => {
    setSelectedEmployeeRanges(prev =>
      prev.includes(range) ? prev.filter(r => r !== range) : [...prev, range]
    );
  };

  const toggleJobTitle = (titleText: string) => {
    setSelectedJobTitles(prev =>
      prev.includes(titleText) ? prev.filter(t => t !== titleText) : [...prev, titleText]
    );
  };

  const handleSearch = async () => {
    // Build location filters: cities take priority, then countries
    let locations: string[] = [];

    if (selectedCities.length > 0) {
      // If cities selected, use apollo_location format from database
      locations = availableCities
        .filter((city) => selectedCities.includes(city.name))
        .map((city) => city.apollo_location);
    } else {
      // Otherwise use countries
      locations = countries;
    }

    await onSearch({
      countries: locations, // Now includes cities in "City, Country" format
      industries: selectedIndustries,
      employeeRanges: selectedEmployeeRanges,
      revenueMin: 0, // No minimum revenue by default
      technologies: [], // Technologies feature removed
      jobTitles: selectedJobTitles,
      companyName: companyName.trim() || undefined,
    }, resetProgress);

    // Reset the toggle after search
    if (resetProgress) {
      setResetProgress(false);
    }
  };

  const handleResetToggle = (checked: boolean) => {
    if (checked) {
      // Show confirmation dialog
      setShowResetConfirm(true);
    } else {
      setResetProgress(false);
    }
  };

  const confirmReset = () => {
    setResetProgress(true);
    setShowResetConfirm(false);
  };

  const cancelReset = () => {
    setResetProgress(false);
    setShowResetConfirm(false);
  };



  return (
    <Card className="border-2">
      <CardHeader
        className="border-b bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary rounded-lg">
              <Filter className="w-5 h-5 text-primary-foreground" />
            </div>
            <CardTitle className="text-xl">Advanced Lead Filters</CardTitle>
          </div>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
            {isExpanded ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </Button>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="p-6 space-y-6">
        {/* Countries */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm">Target Countries</h3>
            <Badge variant="outline" className="text-xs">
              {countries.length} selected
            </Badge>
          </div>

          {/* Country Search */}
          <input
            type="text"
            placeholder="Search countries..."
            value={countrySearch}
            onChange={(e) => setCountrySearch(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />

          {/* Country Pills */}
          <div className="max-h-32 overflow-y-auto scrollable-content border rounded-lg p-3 bg-muted/20">
            <div className="flex flex-wrap gap-2">
              {filteredCountries.map((country) => (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => toggleCountry(country.name)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all ${
                    countries.includes(country.name)
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-muted text-foreground hover:bg-muted/70'
                  }`}
                >
                  {country.name}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            💡 Select one or more countries to search
          </p>
        </div>

        {/* Cities - Show when any country is selected */}
        {countries.length > 0 && availableCities.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-sm">Cities</h3>
              <Badge variant="success" className="text-xs">
                {selectedCities.length > 0 ? `${selectedCities.length} selected` : 'Optional - FREE'}
              </Badge>
            </div>
            <div className="max-h-48 overflow-y-auto scrollable-content border rounded-lg p-3 bg-muted/20">
              <div className="flex flex-wrap gap-2">
                {availableCities.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => toggleCity(city.name)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                      selectedCities.includes(city.name)
                        ? 'bg-primary/10 text-primary border-primary/30 shadow-sm'
                        : 'bg-card text-foreground hover:bg-accent border-border'
                    }`}
                  >
                    {city.name}
                    {city.region && <span className="ml-1 text-xs opacity-70">({city.region})</span>}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedCities.length === 0
                ? '💡 Leave blank to search all selected countries, or select specific cities (100% FREE)'
                : `✅ Searching ${selectedCities.length} ${selectedCities.length === 1 ? 'city' : 'cities'} only (0 credits)`}
            </p>
          </div>
        )}

        {/* Company Name Search - Optional */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm">Company Name (Optional)</h3>
            <Badge variant="secondary" className="text-xs">
              FREE - No Credits
            </Badge>
          </div>

          <input
            type="text"
            placeholder="e.g., Aramco, Emirates, Qatar Airways..."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full px-4 h-10 text-sm border border-input bg-background rounded-lg focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring placeholder:text-muted-foreground"
          />

          <p className="text-xs text-muted-foreground">
            💡 Search for specific companies by name. Leave blank to search all companies in selected countries/industries.
          </p>
        </div>

        {/* Industries */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm">Industries</h3>
            <Badge variant="outline" className="text-xs">
              {selectedIndustries.length} selected
            </Badge>
          </div>

          {/* Industry Search */}
          <input
            type="text"
            placeholder="Search industries... (e.g., Manufacturing, Healthcare)"
            value={industrySearch}
            onChange={(e) => setIndustrySearch(e.target.value)}
            className="w-full px-4 h-10 sm:h-9 text-sm border border-input bg-background rounded-lg focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring placeholder:text-muted-foreground"
          />

          {/* Scrollable Industry List */}
          <div className="max-h-64 overflow-y-auto scrollable-content border rounded-lg p-3 bg-muted/20">
            <div className="flex flex-wrap gap-2">
              {filteredIndustries.length > 0 ? (
                filteredIndustries.map(industry => (
                  <button
                    key={industry.id}
                    type="button"
                    onClick={() => toggleIndustry(industry.name)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                      selectedIndustries.includes(industry.name)
                        ? 'bg-primary/10 text-primary border-primary/30 shadow-sm'
                        : 'bg-card text-foreground hover:bg-accent border-border'
                    }`}
                  >
                    {industry.icon && <span className="mr-1">{industry.icon}</span>}
                    {industry.name}
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center w-full">
                  No industries found matching "{industrySearch}"
                </p>
              )}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {selectedIndustries.length === 0
              ? '💡 Leave blank for FREE search, or select industries (costs 1 Apollo credit)'
              : `✅ Filtering by ${selectedIndustries.length} ${selectedIndustries.length === 1 ? 'industry' : 'industries'} (1 credit per search)`}
          </p>
        </div>

        {/* Employee Size */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">Company Size (Employees)</h3>
            <Badge variant="secondary" className="text-xs">
              {selectedEmployeeRanges.length} selected
            </Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {employeeRanges.map(range => (
              <button
                key={range.value}
                type="button"
                onClick={() => toggleEmployeeRange(range.value)}
                className={`p-3 rounded-lg text-left border-2 transition-all ${
                  selectedEmployeeRanges.includes(range.value)
                    ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/50'
                }`}
              >
                <div className="font-semibold text-sm">{range.label}</div>
                <div className={`text-xs mt-1 ${
                  selectedEmployeeRanges.includes(range.value)
                    ? 'text-primary-foreground/80'
                    : 'text-muted-foreground'
                }`}>{range.description}</div>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            💡 Micro & SME selected by default. Adjust ranges or clear all to search any size (100% FREE)
          </p>
        </div>

        {/* Job Titles */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold text-sm text-foreground">Target Job Titles</h3>
            <Badge variant="outline" className="text-xs">
              {selectedJobTitles.length} selected
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableJobTitles.map(jobTitle => (
              <button
                key={jobTitle.id}
                type="button"
                onClick={() => toggleJobTitle(jobTitle.title)}
                className={`px-3 py-2 rounded-lg text-sm font-medium border transition-all ${
                  selectedJobTitles.includes(jobTitle.title)
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-card text-foreground hover:bg-accent hover:text-accent-foreground border-border'
                }`}
              >
                {jobTitle.title}
              </button>
            ))}
          </div>
        </div>

        {/* Search Button - DNA Intelligence */}
        <div className="pt-4 border-t space-y-3">
          {/* Reset Progress Toggle */}
          <div className="flex items-center justify-start gap-3 px-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={resetProgress}
                  onChange={(e) => handleResetToggle(e.target.checked)}
                  disabled={isSearching}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed"></div>
              </div>
              <div className="flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                  Search from Beginning
                </span>
              </div>
            </label>
          </div>

          {/* Main Search Button */}
          <div className="ai-button-wrapper w-full">
            <Button
              onClick={handleSearch}
              disabled={isSearching || countries.length === 0 || selectedJobTitles.length === 0}
              variant="ghost"
              className="ai-button-inner w-full h-12 text-base font-semibold"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Searching Apollo.io Database...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5 mr-2" />
                  Find Leads with DNA Intelligence
                </>
              )}
            </Button>
          </div>

          {(countries.length === 0 || selectedJobTitles.length === 0) && (
            <p className="text-xs text-amber-600 mt-2 text-center">
              {countries.length === 0
                ? 'Please select at least one country'
                : 'Please select at least one job title to search'}
            </p>
          )}
          {countries.length > 0 && selectedJobTitles.length > 0 && (
            <p className="text-xs text-muted-foreground text-center">
              {selectedIndustries.length === 0
                ? '💡 No industry selected = FREE search (0 credits)'
                : `🔍 Industry filter active = 1 credit per search`}
            </p>
          )}
        </div>

        {/* Confirmation Dialog */}
        <AlertDialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-amber-500" />
                Reset Search Progress?
              </AlertDialogTitle>
              <AlertDialogDescription className="space-y-2">
                <p>
                  This will start searching from page 1 again, ignoring your previous search progress.
                </p>
                <p className="font-medium text-foreground">
                  Are you sure you want to reset?
                </p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={cancelReset}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmReset} className="bg-amber-500 hover:bg-amber-600">
                Yes, Reset Progress
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
      )}
    </Card>
  );
}

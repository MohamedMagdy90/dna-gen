import { NextResponse } from 'next/server';

interface SearchFilters {
  countries: string[];
  industries: string[];
  employeeRanges: string[];
  revenueMin: number;
  technologies: string[];
  jobTitles: string[];
}

function getCountryLocations(countries: string[]): string[] {
  const locations: string[] = [];
  if (countries.includes('Qatar')) {
    locations.push('Qatar');
  }
  if (countries.includes('Saudi Arabia')) {
    locations.push('Saudi Arabia');
  }
  return locations;
}

function getEmployeeCountRange(range: string): { min: number; max?: number } {
  switch (range) {
    case '20-200':
      return { min: 20, max: 200 };
    case '200-1000':
      return { min: 200, max: 1000 };
    case '1000+':
      return { min: 1000 };
    default:
      return { min: 20 };
  }
}

export async function POST(request: Request) {
  try {
    const filters: SearchFilters = await request.json();

    const searchRequest: Record<string, unknown> = {
      page: 1,
      per_page: 25,
      person_locations: getCountryLocations(filters.countries),
      person_titles: filters.jobTitles,
    };

    if (filters.industries.length > 0) {
      searchRequest.q_keywords = filters.industries.join(' OR ');
    }

    if (filters.employeeRanges.length > 0) {
      const ranges = filters.employeeRanges.map(range => {
        const r = getEmployeeCountRange(range);
        return `${r.min},${r.max || 999999}`;
      });
      searchRequest.organization_num_employees_ranges = ranges;
    }

    if (filters.technologies.length > 0) {
      const techKeywords = filters.technologies.join(' OR ');
      searchRequest.q_keywords = searchRequest.q_keywords
        ? `(${searchRequest.q_keywords}) AND (${techKeywords})`
        : techKeywords;
    }

    return NextResponse.json({
      message: 'This is what would be sent to Apollo.io API',
      apiEndpoint: 'https://api.apollo.io/api/v1/mixed_people/search',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.APOLLO_API_KEY ? '***' + process.env.APOLLO_API_KEY.slice(-4) : 'NOT SET',
      },
      requestBody: searchRequest,
      filters: filters,
    });
  } catch (error) {
    return NextResponse.json({
      error: 'Debug error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

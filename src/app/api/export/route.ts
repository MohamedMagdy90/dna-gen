import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';
import ExcelJS from 'exceljs';
import type { CompanyWithContacts, Contact } from '@/types';
export async function GET() {
  try {
    console.log('[EXPORT] Fetching companies with contacts...');

    const { data: companies, error } = await supabase
      .from('companies')
      .select(`
        *,
        contacts (*)
      `)
      .order('score', { ascending: false });

    if (error) {
      console.error('[EXPORT] Database error:', error);
      return NextResponse.json({ error: 'Failed to fetch companies' }, { status: 500 });
    }

    console.log(`[EXPORT] Found ${companies?.length || 0} companies`);

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('ERP Leads');

    // Define columns
    worksheet.columns = [
      { header: 'Company Name', key: 'company_name', width: 40 },
      { header: 'Industry', key: 'industry', width: 20 },
      { header: 'Country', key: 'country', width: 15 },
      { header: 'Employees', key: 'employees', width: 12 },
      { header: 'Revenue', key: 'revenue', width: 15 },
      { header: 'Website', key: 'website', width: 30 },
      { header: 'Technologies', key: 'technologies', width: 30 },
      { header: 'Lead Score', key: 'score', width: 12 },
      { header: 'Contact Name', key: 'contact_name', width: 25 },
      { header: 'Job Title', key: 'job_title', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Phone', key: 'phone', width: 20 },
      { header: 'LinkedIn', key: 'linkedin', width: 40 },
      { header: 'Decision Maker', key: 'is_decision_maker', width: 15 },
      { header: 'Source', key: 'source', width: 15 },
      { header: 'Date Added', key: 'date_added', width: 15 },
    ];

    // Style header row
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' }
    };

    // Add data rows
    companies?.forEach((company: CompanyWithContacts) => {
      if (company.contacts && company.contacts.length > 0) {
        // Add row for each contact
        company.contacts.forEach((contact: Contact) => {
          worksheet.addRow({
            company_name: company.name,
            industry: company.industry || '-',
            country: company.country || '-',
            employees: company.employee_count || '-',
            revenue: company.revenue ? `$${company.revenue.toLocaleString()}` : '-',
            website: company.website || '-',
            technologies: company.technologies || '-',
            score: company.lead_score,
            contact_name: contact.full_name,
            job_title: contact.job_title,
            email: contact.email || '-',
            phone: contact.phone || '-',
            linkedin: contact.linkedin_url || '-',
            is_decision_maker: contact.is_decision_maker ? 'Yes' : 'No',
            source: company.source,
            date_added: new Date(company.discovered_at || new Date()).toLocaleDateString(),
          });
        });
      } else {
        // Add row without contact
        worksheet.addRow({
          company_name: company.name,
          industry: company.industry || '-',
          country: company.country || '-',
          employees: company.employee_count || '-',
          revenue: company.revenue ? `$${company.revenue.toLocaleString()}` : '-',
          website: company.website || '-',
          technologies: company.technologies || '-',
          score: company.lead_score,
          contact_name: '-',
          job_title: '-',
          email: '-',
          phone: '-',
          linkedin: '-',
          is_decision_maker: '-',
          source: company.source,
          date_added: new Date(company.discovered_at || new Date()).toLocaleDateString(),
        });
      }
    });

    // Apply borders
    worksheet.eachRow((row) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          right: { style: 'thin', color: { argb: 'FFD1D5DB' } }
        };
      });
    });

    // Generate Excel file
    const buffer = await workbook.xlsx.writeBuffer();

    console.log('[EXPORT] Excel file generated successfully');

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="gulf-erp-leads-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('[EXPORT] Error:', error);
    return NextResponse.json(
      { error: 'Failed to generate export' },
      { status: 500 }
    );
  }
}

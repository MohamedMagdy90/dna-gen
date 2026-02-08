import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { logActivity } from '@/lib/database/activity-log';
import nodemailer from 'nodemailer';

// POST /api/email/send - Send email via SMTP
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { contact_id, company_id, template_id, subject, html_body, contact_email } = body;

    if (!contact_id || !company_id || !subject || !html_body || !contact_email) {
      return NextResponse.json(
        { error: 'Contact ID, company ID, subject, HTML body, and contact email are required' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Get user's SMTP configuration
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, smtp_host, smtp_port, smtp_user, smtp_password, smtp_from_name, smtp_secure')
      .eq('id', session.userId)
      .single();

    if (userError || !user) {
      console.error('Error fetching user SMTP config:', userError);
      return NextResponse.json({ error: 'Failed to fetch user configuration' }, { status: 500 });
    }

    // Check if user has configured SMTP
    if (!user.smtp_host || !user.smtp_user || !user.smtp_password) {
      return NextResponse.json(
        { error: 'SMTP configuration not set. Please configure your email settings first.' },
        { status: 400 }
      );
    }

    // Create nodemailer transporter
    const transporter = nodemailer.createTransport({
      host: user.smtp_host,
      port: user.smtp_port || 587,
      secure: user.smtp_secure || false, // true for 465, false for other ports
      auth: {
        user: user.smtp_user,
        pass: user.smtp_password,
      },
    });

    // Verify SMTP connection
    try {
      await transporter.verify();
    } catch (verifyError) {
      console.error('SMTP verification failed:', verifyError);
      return NextResponse.json(
        { error: 'Failed to connect to SMTP server. Please check your email configuration.' },
        { status: 500 }
      );
    }

    // Send email
    try {
      await transporter.sendMail({
        from: user.smtp_from_name
          ? `"${user.smtp_from_name}" <${user.smtp_user}>`
          : user.smtp_user,
        to: contact_email,
        subject: subject,
        html: html_body,
      });
    } catch (sendError) {
      console.error('Failed to send email:', sendError);
      return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
    }

    // Record email in database
    const { data: emailMessage, error: insertError } = await supabase
      .from('email_messages')
      .insert({
        contact_id,
        company_id,
        user_id: session.userId,
        template_id: template_id || null,
        subject,
        html_body,
        contact_email,
        user_email: user.smtp_user,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error recording email message:', insertError);
      // Email was sent but not recorded
      return NextResponse.json(
        { warning: 'Email sent but failed to record in database', error: insertError.message },
        { status: 200 }
      );
    }

    // Update company's last contact information
    const now = new Date().toISOString();

    // Get current company data to check WhatsApp contact
    const { data: company } = await supabase
      .from('companies')
      .select('last_whatsapp_date')
      .eq('id', company_id)
      .single();

    // Determine contact method: 'both' if WhatsApp was also used, otherwise 'email'
    const hasWhatsApp = company?.last_whatsapp_date;
    const contactMethod = hasWhatsApp ? 'both' : 'email';

    // Update company contact info and automatically set status to "contacted"
    const { error: updateError } = await supabase
      .from('companies')
      .update({
        last_contact_method: contactMethod,
        last_contact_date: now,
        last_email_date: now,
        status: 'contacted', // Auto-update status when email is sent
      })
      .eq('id', company_id);

    if (updateError) {
      console.error('Error updating company contact info:', updateError);
      // Continue anyway - email was sent
    }

    // Log activity
    await logActivity({
      companyId: company_id,
      userId: session.userId,
      userName: session.fullName,
      activityType: 'email_sent',
      title: 'Email sent',
      description: `Sent: "${subject}" to ${contact_email}`,
      metadata: {
        contact_id,
        template_id: template_id || null,
        subject,
        contact_email,
      },
    });

    return NextResponse.json({ message: emailMessage, success: true }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/email/send:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

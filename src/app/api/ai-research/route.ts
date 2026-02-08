import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

export const maxDuration = 60; // Allow up to 60 seconds for AI research (updated)

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const companyId = searchParams.get('companyId');

    if (!companyId) {
      return NextResponse.json({ error: 'Company ID required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Check if research already exists
    const { data: existingResearch, error: fetchError } = await supabase
      .from('ai_research')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('Error fetching research:', fetchError);
    }

    if (existingResearch) {
      return NextResponse.json({ research: existingResearch, cached: true });
    }

    return NextResponse.json({ research: null, cached: false });
  } catch (error) {
    console.error('Error in GET /api/ai-research:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { companyId, companyName, country } = await request.json();

    if (!companyId || !companyName) {
      return NextResponse.json({ error: 'Company ID and name required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Check if research already exists
    const { data: existingResearch } = await supabase
      .from('ai_research')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (existingResearch) {
      return NextResponse.json({ research: existingResearch, cached: true });
    }

    // Get Gemini API key
    const { data: aiSettings } = await supabase
      .from('ai_settings')
      .select('gemini_api_key')
      .eq('user_id', session.userId)
      .single();

    if (!aiSettings?.gemini_api_key) {
      return NextResponse.json(
        { error: 'Please configure your Gemini API key in Settings > AI Research' },
        { status: 400 }
      );
    }

    console.log(`[AI Research] Starting research for ${companyName} (${country || 'Unknown'})`);

    // Note: Jina AI Search now requires API key (401 error), so we skip website scraping
    // and rely on Gemini's knowledge + Google Search grounding instead
    console.log(`[AI Research] Using Gemini with Google Search grounding (no website scraping)`);

    const websiteUrl = '';
    const websiteContent = '';

    // Step 3: Generate summary using Google Gemini with Search Grounding
    const prompt = `Research and analyze the following company. Use Google Search to find current information about them:

Company Name: ${companyName}
Location: ${country || 'Unknown'}

Please search for this company online and provide a structured summary with:

1. Business Type: (e.g., Banking, Manufacturing, Technology, Retail, etc.)
2. Products/Services: (what they offer - be specific)
3. Company Size Estimate: (Small/Medium/Large/Enterprise based on employee count or revenue)
4. Website: (official website URL if found)
5. Social Media: (LinkedIn, Facebook, Twitter, Instagram URLs if found)
6. Key Information: (founding year, notable facts, market position)

Format the response clearly with each section labeled. Include full URLs for website and social media.
Important: Provide a comprehensive summary of at least 200 characters. Be specific and informative.`;

    let summary = '';
    let businessType = '';
    let productsServices = '';
    let employeeCountEstimate = '';
    let extractedWebsite = '';
    const socialMedia: Record<string, string> = {};

    // Step 3: Generate summary using Google Gemini - MUST SUCCEED
    try {
      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${aiSettings.gemini_api_key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            tools: [
              {
                googleSearch: {}
              }
            ],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 2000,
            },
          }),
        }
      );

      if (!geminiResponse.ok) {
        const errorData = await geminiResponse.json();
        console.error('[AI Research] Gemini API error:', errorData);
        const errorMessage = errorData.error?.message || 'Gemini API request failed';
        return NextResponse.json(
          { error: `AI Research failed: ${errorMessage}` },
          { status: 500 }
        );
      }

      const geminiData = await geminiResponse.json();
      summary = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';

      console.log(`[AI Research] Gemini response structure:`, {
        hasCandidates: !!geminiData.candidates,
        candidatesCount: geminiData.candidates?.length || 0,
        hasContent: !!geminiData.candidates?.[0]?.content,
        hasParts: !!geminiData.candidates?.[0]?.content?.parts,
        partsCount: geminiData.candidates?.[0]?.content?.parts?.length || 0,
        summaryLength: summary.length,
      });

      // Validate that we got actual content
      if (!summary || summary.length < 50) {
        console.error('[AI Research] Summary too short or empty. Length:', summary.length);
        console.error('[AI Research] Summary content:', summary);
        console.error('[AI Research] Full Gemini response:', JSON.stringify(geminiData, null, 2));
        return NextResponse.json(
          { error: 'AI Research failed: Generated summary is too short or empty. Please try again.' },
          { status: 500 }
        );
      }

      console.log(`[AI Research] Generated summary (${summary.length} characters)`);

      // Parse the summary to extract structured data
      const businessTypeMatch = summary.match(/Business Type:\s*(.+?)(?:\n|$)/i);
      const productsMatch = summary.match(/Products\/Services:\s*(.+?)(?:\n|$)/i);
      const sizeMatch = summary.match(/Company Size Estimate:\s*(.+?)(?:\n|$)/i);

      if (businessTypeMatch) businessType = businessTypeMatch[1].trim();
      if (productsMatch) productsServices = productsMatch[1].trim();
      if (sizeMatch) employeeCountEstimate = sizeMatch[1].trim();

      // Extract website URL - look for Website: label first, then any URL in the text
      const websiteMatch = summary.match(/Website:\s*(.+?)(?:\n|$)/i);
      if (websiteMatch) {
        const websiteText = websiteMatch[1].trim();
        // Handle markdown links [url](url) or just plain URLs
        const markdownMatch = websiteText.match(/\[([^\]]+)\]\(([^\)]+)\)/);
        if (markdownMatch) {
          extractedWebsite = markdownMatch[2].replace(/[,\)\.;\]\[]*$/, '');
        } else {
          const urlMatch = websiteText.match(/(https?:\/\/[^\s,\)\]\[]+)/);
          if (urlMatch) {
            extractedWebsite = urlMatch[1].replace(/[,\)\.;\]\[]*$/, '');
          }
        }
      }

      // If no website found with label, search for common domain patterns in the entire summary
      if (!extractedWebsite) {
        // Look for URLs that are likely company websites (not social media)
        const urlMatches = summary.match(/(https?:\/\/(?:www\.)?(?!linkedin|facebook|twitter|x\.com|instagram)[^\s,\)\]\[]+\.[a-z]{2,}(?:\/[^\s,\)\]\[]*)?)/gi);
        if (urlMatches && urlMatches.length > 0) {
          // Take the first non-social media URL and clean brackets
          extractedWebsite = urlMatches[0].replace(/[,\)\.;\]\[]*$/, '');
        }
      }

      // Extract social media URLs from anywhere in the summary
      // LinkedIn
      const linkedinMatch = summary.match(/(https?:\/\/(?:www\.)?linkedin\.com\/(?:company\/)?[^\s,\)\]\[]+)/i);
      if (linkedinMatch) socialMedia.linkedin = linkedinMatch[1].replace(/[,\)\.;\]\[]*$/, '');

      // Facebook
      const facebookMatch = summary.match(/(https?:\/\/(?:www\.)?facebook\.com\/[^\s,\)\]\[]+)/i);
      if (facebookMatch) socialMedia.facebook = facebookMatch[1].replace(/[,\)\.;\]\[]*$/, '');

      // Twitter/X
      const twitterMatch = summary.match(/(https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^\s,\)\]\[]+)/i);
      if (twitterMatch) socialMedia.twitter = twitterMatch[1].replace(/[,\)\.;\]\[]*$/, '');

      // Instagram
      const instagramMatch = summary.match(/(https?:\/\/(?:www\.)?instagram\.com\/[^\s,\)\]\[]+)/i);
      if (instagramMatch) socialMedia.instagram = instagramMatch[1].replace(/[,\)\.;\]\[]*$/, '');

      console.log(`[AI Research] Extracted website: ${extractedWebsite || 'none'}`);
      console.log(`[AI Research] Extracted social media:`, socialMedia);
    } catch (aiError) {
      console.error('[AI Research] AI summary error:', aiError);
      return NextResponse.json(
        { error: `AI Research failed: ${aiError instanceof Error ? aiError.message : 'Unknown error'}` },
        { status: 500 }
      );
    }

    // Step 4: Save research to database
    const { data: newResearch, error: insertError } = await supabase
      .from('ai_research')
      .insert({
        company_id: companyId,
        company_name: companyName,
        website_url: extractedWebsite || null,
        research_summary: summary,
        business_type: businessType || null,
        products_services: productsServices || null,
        employee_count_estimate: employeeCountEstimate || null,
        additional_info: {
          research_method: 'gemini-with-google-search',
          social_media: socialMedia,
          has_social_media: Object.keys(socialMedia).length > 0,
        },
        researched_by: session.userId,
      })
      .select()
      .single();

    if (insertError) {
      console.error('[AI Research] Database insert error:', insertError);
      return NextResponse.json({ error: 'Failed to save research' }, { status: 500 });
    }

    console.log(`[AI Research] Successfully saved research for ${companyName}`);

    return NextResponse.json({ research: newResearch, cached: false });
  } catch (error) {
    console.error('Error in POST /api/ai-research:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

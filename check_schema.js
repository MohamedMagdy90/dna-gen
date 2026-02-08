import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function checkSchema() {
  // Try to get any company to see the schema
  const { data, error } = await supabase
    .from('companies')
    .select('*')
    .limit(1);
  
  console.log('Companies schema:', data);
  console.log('Error:', error);
  
  // Check contacts schema
  const { data: contactData, error: contactError } = await supabase
    .from('contacts')
    .select('*')
    .limit(1);
  
  console.log('Contacts schema:', contactData);
  console.log('Contact Error:', contactError);
}

checkSchema();

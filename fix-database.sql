-- Sample query to see what's in the database
SELECT name_en, name_ar, cr_number, LENGTH(name_en) as name_length 
FROM companies 
ORDER BY LENGTH(name_en) DESC 
LIMIT 5;

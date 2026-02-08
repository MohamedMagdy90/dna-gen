-- Check existing indexes on critical tables
SELECT 
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename IN ('status_history', 'companies', 'meetings', 'user_kpis')
ORDER BY tablename, indexname;

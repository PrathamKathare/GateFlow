-- The gateway's database account: it reads configuration and writes statistics, nothing else.
-- It cannot read users or sessions. Run after migrations; safe to run again.
\set ON_ERROR_STOP on
SELECT 'CREATE ROLE gateflow_gateway LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'gateflow_gateway')\gexec
ALTER ROLE gateflow_gateway PASSWORD :'password';
GRANT USAGE ON SCHEMA public TO gateflow_gateway;
GRANT SELECT ON apis, api_keys, policies TO gateflow_gateway;
GRANT SELECT, INSERT, UPDATE ON request_stats TO gateflow_gateway;

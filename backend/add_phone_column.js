const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    await client.query("ALTER TABLE registration_requests ADD COLUMN IF NOT EXISTS phone character varying(255)");
    console.log("Added phone column to registration_requests");
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

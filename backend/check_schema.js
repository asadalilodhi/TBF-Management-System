const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    let res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'registration_requests'");
    console.log("REGISTRATION_REQUESTS:", res.rows.map(r => r.column_name).join(', '));
    
    res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'users'");
    console.log("USERS:", res.rows.map(r => r.column_name).join(', '));
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    await client.query("ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_status_check;");
    await client.query("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;");
    await client.query("UPDATE staff SET status = 'Active' WHERE status = 'active';");
    await client.query("UPDATE staff SET status = 'Inactive' WHERE status = 'inactive';");
    await client.query("UPDATE staff SET status = 'On Leave' WHERE status = 'on_leave';");
    console.log("Constraints dropped and status formats standardized to Capitalized.");
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

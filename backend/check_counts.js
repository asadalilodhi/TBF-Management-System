const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    const staffRes = await client.query("SELECT COUNT(*) FROM staff");
    console.log("STAFF COUNT:", staffRes.rows[0]);
    const usersRes = await client.query("SELECT COUNT(*) FROM users");
    console.log("USERS COUNT:", usersRes.rows[0]);
    
    // Also, fetch a user that is a teacher
    const teacher = await client.query("SELECT * FROM users WHERE role = 'teacher' LIMIT 1");
    console.log("Teacher:", teacher.rows[0]);

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

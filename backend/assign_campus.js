const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    const campRes = await client.query("SELECT id FROM campuses WHERE name = 'TBF-Main_Campus'");
    if (campRes.rows.length > 0) {
      const campusId = campRes.rows[0].id;
      await client.query("UPDATE users SET campus_id = $1 WHERE campus_id IS NULL", [campusId]);
      await client.query("UPDATE staff SET campus_id = $1 WHERE campus_id IS NULL", [campusId]);
      await client.query("UPDATE registration_requests SET campus_id = $1 WHERE campus_id IS NULL", [campusId]);
      console.log("Updated campus to TBF-Main_Campus for users, staff, and requests.");
    }
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

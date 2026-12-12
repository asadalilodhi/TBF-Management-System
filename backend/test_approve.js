const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    
    const reqRes = await client.query("SELECT * FROM registration_requests WHERE status='pending' LIMIT 1");
    if(reqRes.rows.length === 0) {
      console.log('No pending requests to test.');
      return;
    }
    const reqData = reqRes.rows[0];
    console.log('Pending Request:', reqData);

    const userRes = await client.query(`
      INSERT INTO users (id, email, password_hash, role, campus_id, full_name, status)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'active') RETURNING *
    `, [reqData.email, reqData.password_hash || 'fakehash', reqData.role, reqData.campus_id, reqData.full_name]);
    
    console.log('Inserted user:', userRes.rows[0]);

  } catch (err) {
    console.error('ERROR OCCURRED:', err);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
}
run();

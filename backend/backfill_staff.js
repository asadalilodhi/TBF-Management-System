const { Client } = require('pg');
const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    const usersRes = await client.query(`
      SELECT * FROM users 
      WHERE role IN ('teacher', 'admin', 'staff', 'campus_admin') 
      AND id NOT IN (SELECT user_id FROM staff)
    `);
    
    console.log(`Found ${usersRes.rows.length} users to backfill into staff.`);

    for (const u of usersRes.rows) {
      const designation = u.role === 'teacher' ? 'Teacher' : 'Administrator';
      await client.query(`
        INSERT INTO staff (id, user_id, campus_id, employee_id, full_name, email, department, designation, joining_date, status)
        VALUES (gen_random_uuid(), $1, $2, 'EMP-' || floor(random() * 100000)::text, $3, $4, 'Academic', $5, CURRENT_DATE, 'active')
      `, [u.id, u.campus_id, u.full_name, u.email, designation]);
      console.log(`Backfilled ${u.full_name}`);
    }
    
    console.log('Done.');

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
run();

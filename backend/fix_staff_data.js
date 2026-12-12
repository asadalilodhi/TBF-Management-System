const fs = require('fs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function fixData() {
  const serverPath = 'C:\\\\Users\\\\LENOVO\\\\Desktop\\\\coding\\\\khidmat\\\\TBF-Management-System\\\\backend\\\\server.js';
  let content = fs.readFileSync(serverPath, 'utf8');

  // Fix the route logic
  const oldQuery = `    const insertUserQuery = \`
      INSERT INTO users (full_name, email, password_hash, role, campus_id, created_at, status)
      VALUES ($1, $2, $3, $4, $5, NOW(), 'active')
      RETURNING id
    \`;
    const userResult = await client.query(insertUserQuery, [
      reqData.full_name, reqData.email, finalPasswordHash, reqData.role, reqData.campus_id
    ]);`;

  const newQuery = `    const insertUserQuery = \`
      INSERT INTO users (full_name, email, password_hash, role, campus_id, created_at, status, phone)
      VALUES ($1, $2, $3, $4, $5, NOW(), 'active', $6)
      RETURNING id
    \`;
    const userResult = await client.query(insertUserQuery, [
      reqData.full_name, reqData.email, finalPasswordHash, reqData.role, reqData.campus_id, reqData.phone
    ]);
    const newUserId = userResult.rows[0].id;

    if (reqData.role === 'teacher' || reqData.role === 'campus_admin') {
      const empId = 'EMP-' + Math.floor(Math.random() * 1000000);
      await client.query(\`
        INSERT INTO staff (user_id, campus_id, employee_id, full_name, email, phone, joining_date, status)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'active')
      \`, [newUserId, reqData.campus_id, empId, reqData.full_name, reqData.email, reqData.phone]);
    }`;

  if (content.includes("INSERT INTO users (full_name, email, password_hash, role, campus_id, created_at, status)")) {
      content = content.replace(oldQuery, newQuery);
      fs.writeFileSync(serverPath, content, 'utf8');
      console.log('Fixed server.js logic!');
  } else {
      console.log('Could not find logic in server.js');
  }

  // Backfill existing users
  try {
    const users = await pool.query("SELECT u.id, u.email, u.role, u.campus_id, u.full_name FROM users u WHERE u.role IN ('teacher', 'campus_admin') AND u.phone IS NULL");
    
    for (let u of users.rows) {
        // get phone from registration_requests
        const reqResult = await pool.query("SELECT phone FROM registration_requests WHERE email = $1 AND status = 'approved' LIMIT 1", [u.email]);
        let phone = reqResult.rows.length > 0 ? reqResult.rows[0].phone : null;
        
        if (phone) {
            await pool.query("UPDATE users SET phone = $1 WHERE id = $2", [phone, u.id]);
        }
        
        // Ensure staff record exists
        const staffRes = await pool.query("SELECT id FROM staff WHERE user_id = $1", [u.id]);
        if (staffRes.rows.length === 0) {
            const empId = 'EMP-' + Math.floor(Math.random() * 1000000);
            await pool.query(`
                INSERT INTO staff (user_id, campus_id, employee_id, full_name, email, phone, joining_date, status, designation, department)
                VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'active', 'Pending', 'Pending')
            `, [u.id, u.campus_id, empId, u.full_name, u.email, phone]);
            console.log(`Added staff record for ${u.full_name}`);
        }
    }
    console.log('Backfill complete!');
  } catch(e) {
      console.log('Backfill err:', e);
  }
  process.exit(0);
}
fixData();

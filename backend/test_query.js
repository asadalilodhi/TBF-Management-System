const pool = require('./db');

async function test() {
  const query = `
    SELECT u.id, u.full_name as name, u.full_name as full_name, u.role, u.role as user_role, c.name as campus, c.name as campus_name, u.campus_id,
           TO_CHAR(st.joining_date, 'YYYY-MM-DD') as "joiningDate", TO_CHAR(st.joining_date, 'YYYY-MM-DD') as joining_date, 
           st.department, st.designation, u.status, u.phone, u.email, u.email as user_email, st.employee_id
    FROM users u 
    LEFT JOIN staff st ON st.user_id = u.id 
    LEFT JOIN campuses c ON u.campus_id = c.id 
    WHERE c.name = 'TBF-Main_Campus' AND u.role IN ('teacher', 'campus_admin')
  `;
  const result = await pool.query(query);
  console.log('GET /api/staff sample output:');
  console.log(result.rows[0]);
  
  process.exit(0);
}
test();

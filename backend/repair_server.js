const fs = require('fs');
const file = 'server.js';
let code = fs.readFileSync(file, 'utf8');

const startMarker = "// ==========================================\n// REGISTRATION APPROVAL & USERS\n// ==========================================";
const endMarker = "// ==========================================\n// COURSES / SYLLABUS\n// ==========================================";

const startIndex = code.indexOf(startMarker);
const endIndex = code.indexOf(endMarker);

if (startIndex === -1 || endIndex === -1) {
  console.log("Markers not found!");
  console.log("start:", startIndex, "end:", endIndex);
  process.exit(1);
}

const cleanCode = `
app.put('/api/registrations/:id/approve', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Unauthorized' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const reqRes = await client.query("UPDATE registration_requests SET status='approved' WHERE id=$1 RETURNING *", [req.params.id]);
    const reqData = reqRes.rows[0];
    if (!reqData) throw new Error('Request not found');
    
    const userPasswordHash = reqData.password_hash || await bcrypt.hash('tbf123', 10);
    const userRes = await client.query(\`
      INSERT INTO users (id, email, password_hash, role, campus_id, full_name, phone, status)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'approved') RETURNING *
    \`, [reqData.email, userPasswordHash, reqData.role, reqData.campus_id, reqData.full_name, reqData.phone]);
    
    // Auto-create an HR staff record
    await client.query(\`
      INSERT INTO staff (id, user_id, campus_id, employee_id, full_name, email, phone, department, designation, joining_date, status)
      VALUES (gen_random_uuid(), $1, $2, 'EMP-' || floor(random() * 100000)::text, $3, $4, $5, 'Academic', $6, CURRENT_DATE, 'active')
    \`, [userRes.rows[0].id, reqData.campus_id, reqData.full_name, reqData.email, reqData.phone, reqData.role === 'teacher' ? 'Teacher' : 'Administrator']);
    
    await client.query('COMMIT');
    res.json(userRes.rows[0]);
  } catch (err) {
    console.error('Approve Error:', err);
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

app.put('/api/registrations/:id/reject', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const result = await pool.query("UPDATE registration_requests SET status='rejected', password_hash=NULL WHERE id=$1 RETURNING *", [req.params.id]);
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

app.put('/api/users/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const { full_name, role, status } = req.body;
    const result = await pool.query("UPDATE users SET full_name=$1, role=$2, status=$3 WHERE id=$4 RETURNING *", [full_name, role, status, req.params.id]);
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// ==========================================
// ATTENDANCE (STUDENT & STAFF)
// ==========================================

app.get('/api/attendance', authenticateToken, async (req, res) => {
  try {
    const { date, campus } = req.query;
    if (!date || !campus) return res.json([]);
    const campRes = await pool.query('SELECT id FROM campuses WHERE name = $1', [campus]);
    if (campRes.rows.length === 0) return res.json([]);
    const result = await pool.query('SELECT student_id, status FROM attendance WHERE attendance_date = $1 AND campus_id = $2', [date, campRes.rows[0].id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching attendance:', err);
    res.status(500).json({ error: 'Server error fetching attendance' });
  }
});

app.post('/api/attendance', authenticateToken, async (req, res) => {
  const { date, class: className, campus, records } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let grade_id = null;
    let section_id = null;
    let campus_id = null;

    if (campus) {
      const campRes = await client.query("SELECT id FROM campuses WHERE name=$1", [campus]);
      if (campRes.rows.length > 0) campus_id = campRes.rows[0].id;
    }

    if (className) {
      const parts = className.split(' - ');
      const gradeName = parts[0];
      const sectionName = parts[1];
      
      const gradeRes = await client.query("SELECT id FROM grades WHERE name=$1 AND campus_id=$2", [gradeName, campus_id]);
      if (gradeRes.rows.length > 0) {
         grade_id = gradeRes.rows[0].id;
         if (sectionName) {
            const secRes = await client.query("SELECT id FROM sections WHERE name=$1 AND grade_id=$2", [sectionName, grade_id]);
            if (secRes.rows.length > 0) section_id = secRes.rows[0].id;
         }
      }
    }

    // Delete existing records to allow updates
    await client.query(\`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3 AND section_id = $4\`, [date, campus_id, grade_id, section_id]);

    for (let r of records) {
      if (!r.status) continue;
      await client.query(\`
        INSERT INTO attendance (id, student_id, campus_id, grade_id, section_id, attendance_date, status, marked_by)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)
      \`, [r.studentId, campus_id, grade_id, section_id, date, r.status, req.user.id]);
    }
    
    await client.query('COMMIT');
    res.json({ message: 'Attendance saved successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Server error saving attendance' });
  } finally {
    client.release();
  }
});

app.get('/api/staff-attendance', authenticateToken, async (req, res) => {
  try {
    const { date, campus } = req.query;
    if (!date || !campus) return res.json([]);
    const campRes = await pool.query('SELECT id FROM campuses WHERE name = $1', [campus]);
    if (campRes.rows.length === 0) return res.json([]);
    const result = await pool.query('SELECT staff_id, status FROM staff_attendance WHERE attendance_date = $1 AND campus_id = $2', [date, campRes.rows[0].id]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching staff attendance:', err);
    res.status(500).json({ error: 'Server error fetching staff attendance' });
  }
});

app.post('/api/staff-attendance', authenticateToken, async (req, res) => {
  const { date, campus, records } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let campus_id = null;
    if (campus) {
      const campRes = await client.query("SELECT id FROM campuses WHERE name=$1", [campus]);
      if (campRes.rows.length > 0) campus_id = campRes.rows[0].id;
    }

    // Delete existing records to allow updates
    await client.query(\`DELETE FROM staff_attendance WHERE attendance_date = $1 AND campus_id = $2\`, [date, campus_id]);

    for (let r of records) {
      if (!r.status) continue;
      await client.query(\`
        INSERT INTO staff_attendance (id, staff_id, campus_id, attendance_date, status, marked_by)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5)
      \`, [r.staffId, campus_id, date, r.status, req.user.id]);
    }
    
    await client.query('COMMIT');
    res.json({ message: 'Staff Attendance saved successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Server error saving staff attendance' });
  } finally {
    client.release();
  }
});\n\n`;

code = code.slice(0, startIndex + startMarker.length) + '\n' + cleanCode + code.slice(endIndex);
fs.writeFileSync('server.js', code, 'utf8');
console.log("Successfully rebuilt the corrupted section.");

const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server.js');
let code = fs.readFileSync(file, 'utf8');

const startMarker = "// ATTENDANCE (STUDENT & STAFF)";
const endMarker = "// ==========================================\n// COURSES / SYLLABUS";

const startIndex = code.indexOf(startMarker);
const endIndex = code.indexOf(endMarker);

if (startIndex !== -1 && endIndex !== -1) {
  const correctCode = `// ATTENDANCE (STUDENT & STAFF)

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
});

`;

  code = code.slice(0, startIndex) + correctCode + code.slice(endIndex);
  fs.writeFileSync(file, code);
  console.log("Replaced attendance blocks successfully with string slice.");
} else {
  console.log("Start index:", startIndex, "End index:", endIndex);
}

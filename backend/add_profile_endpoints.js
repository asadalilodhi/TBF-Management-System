const fs = require('fs');
const path = require('path');

const serverPath = path.join(__dirname, 'server.js');
let code = fs.readFileSync(serverPath, 'utf8');

const newEndpoints = `
// ==========================================
// STUDENT PROFILE & FEES
// ==========================================

app.get('/api/students/:id/profile', authenticateToken, async (req, res) => {
  try {
    const studentId = req.params.id;
    // 1. Basic Info
    const studentRes = await pool.query(\`
      SELECT s.*, g.name as grade_name, c.name as campus_name
      FROM students s
      JOIN grades g ON s.current_grade_id = g.id
      JOIN campuses c ON s.campus_id = c.id
      WHERE s.id = $1
    \`, [studentId]);
    
    if (studentRes.rows.length === 0) return res.status(404).json({ error: 'Student not found' });
    const student = studentRes.rows[0];

    // 2. Attendance Stats (Current Month)
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    const attRes = await pool.query(\`
      SELECT count(*) as total_days,
             sum(case when status='present' then 1 else 0 end) as present_days
      FROM attendance
      WHERE student_id = $1 AND attendance_date >= $2
    \`, [studentId, startOfMonth]);

    // 3. Fee summary (Latest unpaid month if any, or just count of unpaid)
    const feeRes = await pool.query(\`
      SELECT count(*) as unpaid_months 
      FROM student_fees 
      WHERE student_id = $1 AND status = 'unpaid'
    \`, [studentId]);

    res.json({
      student,
      attendance: attRes.rows[0],
      fees: feeRes.rows[0]
    });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/students/:id/fees', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(\`
      SELECT id, fee_month, status, payment_date
      FROM student_fees
      WHERE student_id = $1
      ORDER BY fee_month DESC
    \`, [req.params.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/students/:id/fees', authenticateToken, async (req, res) => {
  try {
    // Generate a default fee entry for the given month if it doesn't exist, and mark it paid
    const { month, status } = req.body; // month string 'YYYY-MM-01'
    await pool.query(\`
      INSERT INTO student_fees (student_id, fee_month, status, payment_date, marked_by)
      VALUES ($1, $2, $3, NOW(), $4)
      ON CONFLICT (student_id, fee_month) DO UPDATE 
      SET status = EXCLUDED.status, payment_date = NOW(), marked_by = EXCLUDED.marked_by
    \`, [req.params.id, month, status, req.user.id]);
    
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

`;

if (!code.includes('/api/students/:id/profile')) {
  code = code.replace(
    "const PORT = process.env.PORT || 5000;",
    newEndpoints + "\nconst PORT = process.env.PORT || 5000;"
  );
  fs.writeFileSync(serverPath, code, 'utf8');
  console.log("Added profile and fee endpoints to server.js");
} else {
  console.log("Endpoints already exist.");
}

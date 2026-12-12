const fs = require('fs');
const file = 'C:/Users/LENOVO/Desktop/coding/khidmat/TBF-Management-System/backend/server.js';
let content = fs.readFileSync(file, 'utf8');

const endpointCode = `
// ── STUDENT PROFILE ENDPOINT ──────────────────────────────────
app.get('/api/students/:id/profile', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    const studentRes = await pool.query('SELECT * FROM students WHERE id = $1', [id]);
    if (studentRes.rows.length === 0) return res.status(404).json({ error: 'Student not found' });
    
    const attRes = await pool.query(\`
      SELECT 
        COUNT(*) as total_days,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_days
      FROM attendance 
      WHERE student_id = $1 
      AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)
      AND EXTRACT(YEAR FROM attendance_date) = EXTRACT(YEAR FROM CURRENT_DATE)
    \`, [id]);
    
    res.json({
      student: studentRes.rows[0],
      attendance: {
        total_days: parseInt(attRes.rows[0].total_days) || 0,
        present_days: parseInt(attRes.rows[0].present_days) || 0
      },
      fees: { unpaid_months: 0 }
    });
  } catch (err) {
    console.error('Error fetching student profile:', err);
    res.status(500).json({ error: 'Server error fetching student profile' });
  }
});
`;

if (!content.includes('/api/students/:id/profile')) {
  content = content.replace('app.put(\'/api/students/:id\'', endpointCode + '\\napp.put(\'/api/students/:id\'');
  fs.writeFileSync(file, content, 'utf8');
  console.log('Added profile endpoint!');
} else {
  console.log('Endpoint already exists.');
}

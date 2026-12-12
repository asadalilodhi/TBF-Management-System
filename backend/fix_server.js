const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server.js');
let code = fs.readFileSync(file, 'utf8');

// Remove the poorly placed blocks
code = code.replace(/\/\/ ATTENDANCE \(STUDENT & STAFF\)\napp\.get\('\/api\/attendance'[\s\S]*?\}\);\n\napp\.get\('\/api\/staff-attendance'[\s\S]*?\}\);\n/g, '');
code = code.replace(/app\.get\('\/api\/staff-attendance'[\s\S]*?\}\);\n\n/g, '');

// Insert them correctly before POST /api/attendance
const correctBlock = `// ATTENDANCE (STUDENT & STAFF)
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

app.post('/api/attendance', authenticateToken, async (req, res) => {`;

code = code.replace(/app\.post\('\/api\/attendance',\s*authenticateToken,\s*async\s*\(req,\s*res\)\s*=>\s*\{/g, correctBlock);

fs.writeFileSync(file, code);
console.log('Fixed server.js');

const fs = require('fs');

let serverCode = fs.readFileSync('server.js', 'utf8');

const routeCode = `
// ==========================================
// TEACHER PERSONAL ATTENDANCE
// ==========================================
app.get('/api/staff/teacher-attendance', authenticateToken, async (req, res) => {
  try {
    const { year, month } = req.query;
    
    // First, find the staff_id associated with this user
    const staffRes = await pool.query('SELECT id FROM staff WHERE user_id = $1', [req.user.id]);
    
    if (staffRes.rows.length === 0) {
       return res.json([]); // User is not a staff member
    }
    
    const staffId = staffRes.rows[0].id;
    
    // Query attendance for this staff member in the given month and year
    const query = \`
      SELECT attendance_date, status
      FROM staff_attendance
      WHERE staff_id = $1
        AND EXTRACT(YEAR FROM attendance_date) = $2
        AND EXTRACT(MONTH FROM attendance_date) = $3
    \`;
    const result = await pool.query(query, [staffId, year, month]);
    
    // Format dates to YYYY-MM-DD for frontend comparison
    const formattedData = result.rows.map(row => {
      const d = new Date(row.attendance_date);
      // Ensure local timezone doesn't shift the date backward
      const formattedDate = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      return {
        date: formattedDate,
        status: row.status
      };
    });
    
    res.json(formattedData);
  } catch (err) {
    console.error('Error fetching teacher personal attendance:', err);
    res.status(500).json({ error: 'Server error fetching teacher attendance' });
  }
});
`;

const targetIndex = serverCode.lastIndexOf('app.listen(');
if (targetIndex !== -1) {
    serverCode = serverCode.slice(0, targetIndex) + routeCode + '\n' + serverCode.slice(targetIndex);
    fs.writeFileSync('server.js', serverCode, 'utf8');
    console.log('Successfully injected /api/staff/teacher-attendance');
} else {
    console.log('Failed to find target in server.js');
}

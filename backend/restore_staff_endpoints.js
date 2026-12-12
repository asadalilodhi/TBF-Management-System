const fs = require('fs');
let serverCode = fs.readFileSync('server.js', 'utf8');

// 1. Add PUT and DELETE /api/staff/:id
const staffEndpoints = `
app.put('/api/staff/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, role, phone, designation, department, status, campusId } = req.body;
    
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const updateStaffQuery = \`
        UPDATE staff 
        SET full_name = $1, phone = $2, designation = $3, department = $4, status = $5, campus_id = COALESCE($6, campus_id)
        WHERE id = $7 RETURNING *\`;
      const staffResult = await client.query(updateStaffQuery, [fullName, phone, designation, department, status, campusId || null, id]);
      
      if (staffResult.rows.length === 0) throw new Error('Staff not found');

      const userId = staffResult.rows[0].user_id;
      if (userId) {
        const updateUserQuery = \`
          UPDATE users
          SET full_name = $1, phone = $2, role = COALESCE($3, role), campus_id = COALESCE($4, campus_id)
          WHERE id = $5\`;
        await client.query(updateUserQuery, [fullName, phone, role, campusId || null, userId]);
      }
      
      await client.query('COMMIT');
      res.json({ message: 'Staff updated successfully', staff: staffResult.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Update Staff Error:', err);
    res.status(500).json({ error: 'Server error updating staff details' });
  }
});

app.delete('/api/staff/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    await client.query('BEGIN');
    
    const staffRes = await client.query('SELECT user_id FROM staff WHERE id = $1', [id]);
    if (staffRes.rows.length === 0) throw new Error('Staff member not found');
    
    const userId = staffRes.rows[0].user_id;
    await client.query('DELETE FROM staff WHERE id = $1', [id]);
    
    if (userId) await client.query('DELETE FROM users WHERE id = $1', [userId]);
    
    await client.query('COMMIT');
    res.json({ message: 'Staff member permanently removed from the system' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Delete Staff Error:', err);
    res.status(500).json({ error: 'Server error deleting staff details' });
  } finally {
    client.release();
  }
});
`;

// Insert after app.get('/api/staff')
const insertIndex = serverCode.indexOf("app.get('/api/exams'");
if (insertIndex !== -1) {
    serverCode = serverCode.slice(0, insertIndex) + staffEndpoints + '\n' + serverCode.slice(insertIndex);
}

// 2. Fix the GET /api/staff query
serverCode = serverCode.replace(
  "const query = `SELECT st.*, c.name as campus_name FROM staff st",
  "const query = `SELECT st.*, st.full_name as name, u.role, c.name as campus, c.name as campus_name, st.joining_date as \"joiningDate\"\n                   FROM staff st \n                   LEFT JOIN users u ON st.user_id = u.id"
);

// 3. Add console.error to catch blocks of attendance routes
serverCode = serverCode.replace(
  "await client.query('ROLLBACK');\n    res.status(500).json({ error: 'Server error saving attendance' });",
  "await client.query('ROLLBACK');\n    console.error('Attendance Save Error:', err);\n    res.status(500).json({ error: 'Server error saving attendance' });"
);
serverCode = serverCode.replace(
  "await client.query('ROLLBACK');\n    res.status(500).json({ error: 'Server error saving staff attendance' });",
  "await client.query('ROLLBACK');\n    console.error('Staff Attendance Save Error:', err);\n    res.status(500).json({ error: 'Server error saving staff attendance' });"
);

fs.writeFileSync('server.js', serverCode, 'utf8');
console.log('Restored all missing endpoints and added error logging.');

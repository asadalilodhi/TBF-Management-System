const fs = require('fs');
let content = fs.readFileSync('server.js', 'utf8');

const regex = /\/\/ "Delete" \(Soft Delete\/Deactivate\) a Campus[\s\S]*?let campusId = null;/;

const replacementStr = `// "Delete" (Soft Delete/Deactivate) a Campus
app.delete('/api/campuses/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Admins can manage campuses.' });
  }

  try {
    // Instead of completely dropping the table row (which would break relational data like student records), 
    // we simply mark the campus as 'inactive'
    const query = \`
      UPDATE campuses
      SET status = 'inactive'
      WHERE id = $1
      RETURNING *
    \`;
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Campus not found.' });
    }

    res.json({ message: 'Campus deactivated successfully.' });
  } catch (err) {
    console.error('Error deleting campus:', err);
    res.status(500).json({ error: 'Server error while deleting campus.' });
  }
});

// ==========================================
// PUBLIC ROUTES (No Token Required)
// ==========================================

// Fetch active campuses for the registration dropdown
app.get('/api/public/campuses', async (req, res) => {
  try {
    const result = await pool.query("SELECT id, name FROM campuses WHERE status = 'active' ORDER BY name");
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching public campuses:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Submit a new registration request
app.post('/api/registrations', async (req, res) => {
  const { name, email, role, campus } = req.body;
  
  try {
    // 1. Look up the campus UUID based on the string name
    let campusId = null;`;

if (regex.test(content)) {
  content = content.replace(regex, replacementStr);
  fs.writeFileSync('server.js', content);
  console.log("Successfully fixed server.js");
} else {
  console.log("Could not find regex!");
}

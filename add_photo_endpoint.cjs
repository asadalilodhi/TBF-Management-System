const fs = require('fs');
const file = 'C:/Users/LENOVO/Desktop/coding/khidmat/TBF-Management-System/backend/server.js';
let content = fs.readFileSync(file, 'utf8');

const endpointCode = `
// ── STUDENT PHOTO UPLOAD ENDPOINT ──────────────────────────────────
app.put('/api/students/:id/photo', authenticateToken, upload.single('photo'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) return res.status(400).json({ error: 'No photo provided' });
    
    const photoUrl = '/uploads/students/' + req.file.filename;
    await pool.query('UPDATE students SET photo_url = $1 WHERE id = $2', [photoUrl, id]);
    
    res.json({ message: 'Photo updated successfully', photo_url: photoUrl });
  } catch (err) {
    console.error('Error updating student photo:', err);
    res.status(500).json({ error: 'Server error updating student photo' });
  }
});
`;

if (!content.includes('/api/students/:id/photo')) {
  content = content.replace('app.put(\'/api/students/:id\'', endpointCode + '\\napp.put(\'/api/students/:id\'');
  fs.writeFileSync(file, content, 'utf8');
  console.log('Added photo endpoint!');
}

const fs = require('fs');

let content = fs.readFileSync('server.js', 'utf8');

// 1. Inject logAudit function
const logAuditCode = `
// --- AUDIT LOG HELPER ---
async function logAudit(pool, userId, campusId, action, entityType, entityId, details) {
  try {
    await pool.query(
      \`INSERT INTO audit_logs (user_id, campus_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6)\`,
      [userId, campusId, action, entityType, entityId, JSON.stringify(details)]
    );
  } catch (err) {
    console.error('Audit Log Error:', err);
  }
}

// --- SECURE ROUTES ---`;
content = content.replace('// --- SECURE ROUTES ---', logAuditCode);

// 2. Update PUT /api/staff/:id
const putStaffOld = `      await client.query('COMMIT');
      res.json({ message: 'Staff updated successfully', staff: staffResult.rows[0] });`;
const putStaffNew = `      await client.query('COMMIT');
      await logAudit(pool, req.user.id, campusId || null, 'Updated Staff', 'Staff', id, { fullName, role, department, designation, campusId });
      res.json({ message: 'Staff updated successfully', staff: staffResult.rows[0] });`;
content = content.replace(putStaffOld, putStaffNew);

// 3. Update DELETE /api/staff/:id
const deleteOld = `app.delete('/api/staff/:id', authenticateToken, async (req, res) => {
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
});`;

const deleteNew = `app.delete('/api/staff/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only superadmin can remove staff members' });
  }
  
  const client = await pool.connect();
  try {
    const { id } = req.params;
    await client.query('BEGIN');
    
    const staffRes = await client.query('SELECT user_id, full_name, campus_id FROM staff WHERE id = $1', [id]);
    if (staffRes.rows.length === 0) throw new Error('Staff member not found');
    
    const userId = staffRes.rows[0].user_id;
    const staffCampusId = staffRes.rows[0].campus_id;
    const staffName = staffRes.rows[0].full_name;
    
    await client.query('DELETE FROM staff WHERE id = $1', [id]);
    
    if (userId) await client.query('DELETE FROM users WHERE id = $1', [userId]);
    
    await client.query('COMMIT');
    await logAudit(pool, req.user.id, staffCampusId, 'Deleted Staff', 'Staff', id, { staffName });
    res.json({ message: 'Staff member permanently removed from the system' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Delete Staff Error:', err);
    res.status(500).json({ error: 'Server error deleting staff details' });
  } finally {
    client.release();
  }
});

app.post('/api/staff/bulk-move', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only superadmin can move staff' });
  }

  const { staffIds, newCampusId } = req.body;
  if (!staffIds || !Array.isArray(staffIds) || staffIds.length === 0 || !newCampusId) {
    return res.status(400).json({ error: 'Invalid data provided' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Update the staff table
    const staffUpdateQuery = \`
      UPDATE staff SET campus_id = $1 
      WHERE id = ANY($2::uuid[]) 
      RETURNING id, user_id, full_name\`;
    const staffRes = await client.query(staffUpdateQuery, [newCampusId, staffIds]);

    const userIds = staffRes.rows.map(s => s.user_id).filter(id => id != null);

    // 2. Update the corresponding users table
    if (userIds.length > 0) {
      const userUpdateQuery = \`
        UPDATE users SET campus_id = $1 
        WHERE id = ANY($2::uuid[])\`;
      await client.query(userUpdateQuery, [newCampusId, userIds]);
    }

    await client.query('COMMIT');
    
    // Log the bulk move
    await logAudit(pool, req.user.id, newCampusId, 'Bulk Moved Staff', 'Staff', null, { 
      movedCount: staffIds.length, 
      targetCampusId: newCampusId,
      names: staffRes.rows.map(s => s.full_name)
    });

    res.json({ message: 'Staff moved successfully', updatedCount: staffIds.length });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Bulk Move Staff Error:', err);
    res.status(500).json({ error: 'Server error moving staff' });
  } finally {
    client.release();
  }
});`;

content = content.replace(deleteOld, deleteNew);

fs.writeFileSync('server.js', content, 'utf8');
console.log('Successfully updated server.js');

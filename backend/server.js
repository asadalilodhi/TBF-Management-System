require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const nodemailer = require('nodemailer');
const multer = require('multer');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/students/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });


const SECRET_KEY = 'your_super_secret_jwt_key';

async function logAudit(clientOrPool, userId, campusId, action, entityType, entityId, details) {
  try {
    await clientOrPool.query(
      `INSERT INTO audit_logs (user_id, campus_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, campusId, action, entityType, entityId, JSON.stringify(details)]
    );
  } catch (err) {
    console.error('Audit Log Error:', err);
  }
}
 // In prod, put this in .env


async function getLookupId(tableName, searchColumn, searchValue, parentColumn = null, parentId = null) {
  let query = `SELECT id FROM ${tableName} WHERE ${searchColumn} = $1`;
  let params = [searchValue];

  // Scoped lookup (e.g., Find "Section A", but ONLY inside "Grade 3")
  if (parentColumn && parentId) {
    query += ` AND ${parentColumn} = $2`;
    params.push(parentId);
  }

  const result = await pool.query(query, params);
  if (result.rows.length === 0) {
    throw new Error(`Could not find a valid ${tableName} matching '${searchValue}'`);
  }
  return result.rows[0].id;
}




// LOGIN ROUTE
app.post('/api/auth/login', async (req, res) => {
  const { email, password, campus } = req.body;
  
  try {
    // 1. Find user by email (include campuses table to get campus_name)
    const result = await pool.query(`
      SELECT u.*, c.name as campus_name 
      FROM users u 
      LEFT JOIN campuses c ON u.campus_id = c.id
      WHERE u.email = $1
    `, [email]);
    
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    // 2. Validate Password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    if (user.role !== 'super_admin' && campus) {
      if (user.campus_name && campus !== user.campus_name) {
        return res.status(403).json({ error: `Unauthorized. You are only assigned to ${user.campus_name}.` });
      }
    }

    // 3. Ensure they have a role
    if (!user.role) {
      // It's possible for super_admin to exist but campus_admin requires campus
      if (user.role === 'campus_admin' && !user.campus_id) {
         return res.status(403).json({ 
          error: 'Your account is misconfigured. Missing campus assignment.' 
        });
      }
    }

    // 4. Generate Token
    const token = jwt.sign(
      { id: user.id, role: user.role, campus_id: user.campus_id },
      SECRET_KEY,
      { expiresIn: '24h' }
    );

    // Fix 1: Translate DB role to UI role so the sidebar doesn't disappear
    let uiRole = user.role === 'campus_admin' ? 'admin' : user.role;

    // Fix 2: Set UI Campus to the user's actual campus if they have one (super_admin gets Both)
    let uiCampus = 'Both'; 
    if (user.role !== 'super_admin' && user.campus_name) {
      uiCampus = user.campus_name;
    }

    // 5. Format user exactly how App.jsx expects it
    const frontendUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      role: uiRole,
      campus: uiCampus 
    };

    res.json({ 
      message: 'Login successful', 
      token, 
      user: frontendUser,
      assignedCampus: uiCampus // Safely locks the Nav Bar dropdown!
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// TEST ROUTE
app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ message: 'TBF Backend Connected!', time: result.rows[0].now });
  } catch (err) {
    res.status(500).json({ error: 'Database connection failed' });
  }
});


// Add a new Campus (Super Admin Only)
app.post('/api/campuses', authenticateToken, async (req, res) => {
  const { name, address, phone } = req.body;

  // Security Check: Only Super Admins can create campuses
  if (req.user.role !== 'super_admin') {
    return await logAudit(pool, req.user.id, result.rows[0].id, 'Created Campus', 'Campus', result.rows[0].id, { name });
    res.status(403).json({ error: 'Only Super Admins can manage campuses.' });
  }

  if (!name) {
    return res.status(400).json({ error: 'Campus name is required.' });
  }

  try {
    const query = `
      INSERT INTO campuses (name, code, address, phone, status)
      VALUES ($1, $2, $3, $4, 'active')
      RETURNING *
    `;
    // We generate a simple code based on the first 3 letters of the name + random number
    const code = `${name.substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const values = [name, code, address, phone];

    const result = await pool.query(query, values);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating campus:', err);
    // Handle specific PostgreSQL error for duplicate names (unique constraint violation)
    if (err.code === '23505') {
      return res.status(400).json({ error: 'A campus with this name already exists.' });
    }
    res.status(500).json({ error: 'Server error while creating campus.' });
  }
});

// Update an existing Campus (Super Admin Only)
app.put('/api/campuses/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, address, phone } = req.body;

  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Admins can manage campuses.' });
  }

  try {
    const query = `
      UPDATE campuses
      SET name = $1, address = $2, phone = $3
      WHERE id = $4
      RETURNING *
    `;
    const result = await pool.query(query, [name, address, phone, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Campus not found.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating campus:', err);
    res.status(500).json({ error: 'Server error while updating campus.' });
  }
});

// "Delete" (Soft Delete/Deactivate) a Campus
app.delete('/api/campuses/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Admins can manage campuses.' });
  }

  try {
    // Instead of completely dropping the table row (which would break relational data like student records), 
    // we simply mark the campus as 'inactive'
    const query = `
      UPDATE campuses
      SET status = 'inactive'
      WHERE id = $1
      RETURNING *
    `;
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
  const { name, email, role, campus, password, phone } = req.body;
  
  try {
    let campusId = null;
    if (campus) {
      const campusRes = await pool.query('SELECT id FROM campuses WHERE name = $1 LIMIT 1', [campus]);
      if (campusRes.rows.length > 0) campusId = campusRes.rows[0].id;
    }

    let passwordHash = null;
    if (password) {
      passwordHash = await bcrypt.hash(password, 10);
    }

    const query = `
      INSERT INTO registration_requests (full_name, email, role, campus_id, status, password_hash, phone)
      VALUES ($1, $2, $3, $4, 'pending', $5, $6) RETURNING *
    `;
    const result = await pool.query(query, [name, email, role, campusId, passwordHash, phone || null]);
    
    // Send "Registration Received" email
    try {
      await transporter.sendMail({
        from: '"TBF Admin" <admin@tbf.edu>',
        to: email,
        subject: 'Registration Received - TBF Management System',
        html: `<div style="font-family: Arial, sans-serif; color: #333; padding: 20px;">
          <h2 style="color: #2563eb;">Registration Received</h2>
          <p>Hi ${name},</p>
          <p>We have successfully received your registration request for the TBF Management System.</p>
          <p><strong>Requested Role:</strong> ${role}</p>
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p style="margin: 0;"><strong>Your Password:</strong> ${password}</p>
            <p style="margin: 5px 0 0 0; font-size: 0.9em; color: #6b7280;">Please keep this password secure. You will need it to log in once your account is approved.</p>
          </div>
          <p>Your account is currently <strong>PENDING APPROVAL</strong> by the administration. You will receive another email once it is approved.</p>
          <br/>
          <p>Best regards,<br/>The Bridge Foundation Team</p>
        </div>`
      });
      console.log('Registration receipt email sent to ' + email);
    } catch (emailErr) {
      console.error('Failed to send registration receipt email:', emailErr);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating registration request:', err);
    res.status(500).json({ error: 'Server error while submitting request.' });
  }
});

// --- SECURITY MIDDLEWARE ---
function authenticateToken(req, res, next) { 
  // Get the token from the request headers
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Format is "Bearer <token>"

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  // Verify the token
  jwt.verify(token, SECRET_KEY, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token.' });
    }
    // Attach the user info (id, role, campus_id) to the request so routes can use it
    req.user = decodedUser;
    next(); // Pass them through to the actual route
  });
};

// --- SECURE ROUTES ---

// ── SECURE FETCH STUDENTS ROUTE ───────────────────────────────────────
app.get('/api/students', authenticateToken, async (req, res) => {
  try {
    // We explicitly select father_name and mother_name now
    const query = `
      SELECT 
        s.*, 
        c.name as campus_name, 
        g.name as grade_name
      FROM students s
      LEFT JOIN campuses c ON s.campus_id = c.id
      LEFT JOIN grades g ON s.current_grade_id = g.id
      
      ORDER BY s.created_at DESC
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching students:', err);
    res.status(500).json({ error: 'Server error while fetching students.' });
  }
});


// ==========================================
// CAMPUS & AUDIT ROUTES
// ==========================================

app.get('/api/campuses', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM campuses WHERE status = 'active' ORDER BY name");
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Server error fetching campuses' }); }
});

app.get('/api/audit-logs', authenticateToken, async (req, res) => {
  try {
    const query = `SELECT a.id, a.action, a.timestamp, a.details->>'description' as details, u.full_name as user 
                   FROM audit_logs a LEFT JOIN users u ON a.user_id = u.id ORDER BY a.timestamp DESC LIMIT 100`;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

app.post('/api/audit-logs', authenticateToken, async (req, res) => {
  try {
    const { action, details } = req.body;
    const query = `INSERT INTO audit_logs (action, details, user_id, timestamp) VALUES ($1, $2, $3, NOW()) RETURNING *`;
    const result = await pool.query(query, [action, JSON.stringify({ description: details }), req.user.id]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error adding audit log:', err);
    res.status(500).json({ error: 'Server error' });
  }
});


// FETCH ALL REGISTRATIONS
app.get('/api/registrations/all', authenticateToken, async (req, res) => {
  try {
    const query = `SELECT r.id, r.full_name as name, r.email, r.role, c.name as campus, r.request_date as "requestedAt", r.status
                   FROM registration_requests r LEFT JOIN campuses c ON r.campus_id = c.id ORDER BY r.request_date DESC`;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching all registrations:', err);
    res.status(500).json({ error: 'Server error fetching registrations' });
  }
});

app.get('/api/registrations/pending', authenticateToken, async (req, res) => {
  try {
    const query = `SELECT r.id, r.full_name as name, r.email, r.role, c.name as campus, r.request_date as "requestedAt", r.status
                   FROM registration_requests r LEFT JOIN campuses c ON r.campus_id = c.id WHERE r.status = 'pending'`;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});


// ==========================================
// EMAIL TRANSPORTER SETUP
// ==========================================
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER || 'no-reply@tbf.edu', // Fallback for dev
    pass: process.env.EMAIL_PASS || 'password'
  }
});

async function sendStatusEmail(email, status, role, campus, password = null, rejectionReason = null) {
  try {
    let subject, html;
    if (status === 'approved') {
      subject = 'Registration Approved - TBF Management System';
      html = `<div style="font-family: Arial, sans-serif; color: #333; padding: 20px;">
        <h2 style="color: #16a34a;">Congratulations!</h2>
        <p>Your registration for the TBF Management System has been <strong>APPROVED</strong>.</p>
        <p><strong>Assigned Role:</strong> ${role}</p>
        <p><strong>Campus:</strong> ${campus || 'All Campuses'}</p>
        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Your Login Password:</strong> ${password}</p>
          <p style="margin: 5px 0 0 0; font-size: 0.9em; color: #6b7280;">Please keep this password secure and do not share it.</p>
        </div>
        <p>You can now log in to the portal using your email and this password.</p>
        <br/>
        <p>Best regards,<br/>The Bridge Foundation Team</p>
      </div>`;
    } else {
      subject = 'Registration Status Update - TBF Management System';
      html = `<div style="font-family: Arial, sans-serif; color: #333; padding: 20px;">
        <h2 style="color: #dc2626;">Registration Update</h2>
        <p>Thank you for your interest in the TBF Management System.</p>
        <p>Unfortunately, your registration request has been <strong>REJECTED</strong> at this time.</p>
        ${rejectionReason ? `<p><strong>Reason:</strong> ${rejectionReason}</p>` : ''}
        <p>If you believe this is a mistake, please contact the administration.</p>
        <br/>
        <p>Best regards,<br/>The Bridge Foundation Team</p>
      </div>`;
    }

    await transporter.sendMail({
      from: '"TBF Admin" <admin@tbf.edu>',
      to: email,
      subject,
      html
    });
    console.log(`Email sent to ${email}`);
  } catch (err) {
    console.error('Failed to send email:', err);
  }
}

app.put('/api/registrations/:id/approve', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    
    // Get the request data
    const reqResult = await client.query('SELECT * FROM registration_requests WHERE id = $1', [id]);
    if (reqResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return await logAudit(client, req.user.id, userRes.rows[0].campus_id, 'Approved Registration', 'User', userRes.rows[0].id, { email: reqData.email, role: reqData.role });
    res.status(404).json({ error: 'Request not found' });
    }
    const reqData = reqResult.rows[0];

    // Fallback if password_hash is null due to old buggy code
    let finalPasswordHash = reqData.password_hash;
    let emailPasswordMsg = 'The password you chose during registration';
    
    if (!finalPasswordHash) {
      const crypto = require('crypto');
      const bcrypt = require('bcryptjs');
      const generatedPass = crypto.randomBytes(4).toString('hex');
      finalPasswordHash = await bcrypt.hash(generatedPass, 10);
      emailPasswordMsg = generatedPass;
    }

    const insertUserQuery = `
      INSERT INTO users (full_name, email, password_hash, role, campus_id, created_at, status, phone)
      VALUES ($1, $2, $3, $4, $5, NOW(), 'active', $6)
      RETURNING id
    `;
    const userResult = await client.query(insertUserQuery, [
      reqData.full_name, reqData.email, finalPasswordHash, reqData.role, reqData.campus_id, reqData.phone
    ]);
    const newUserId = userResult.rows[0].id;

    if (reqData.role === 'teacher' || reqData.role === 'campus_admin') {
      const empId = 'EMP-' + Math.floor(Math.random() * 1000000);
      await client.query(`
        INSERT INTO staff (user_id, campus_id, employee_id, full_name, email, phone, joining_date, status, designation, department)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), 'active', 'Pending', 'Pending')
      `, [newUserId, reqData.campus_id, empId, reqData.full_name, reqData.email, reqData.phone]);
    }

    await client.query('UPDATE registration_requests SET status = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3', ['approved', req.user.id, id]);
    
    await client.query('COMMIT');

    // Send approval email
    const campusNameResult = await client.query('SELECT name FROM campuses WHERE id = $1', [reqData.campus_id]);
    const campusName = campusNameResult.rows[0] ? campusNameResult.rows[0].name : null;
    await sendStatusEmail(reqData.email, 'approved', reqData.role, campusName, emailPasswordMsg);

    res.json({ message: 'User approved and account created successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error approving request:', err);
    res.status(500).json({ error: 'Server error during approval' });
  } finally {
    client.release();
  }
});

app.put('/api/registrations/:id/reject', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const reqResult = await pool.query('SELECT * FROM registration_requests WHERE id = $1', [id]);
    if (reqResult.rows.length === 0) {
      return await logAudit(pool, req.user.id, null, 'Rejected Registration', 'Registration', req.params.id, {});
    res.status(404).json({ error: 'Request not found' });
    }
    const reqData = reqResult.rows[0];

    await pool.query('UPDATE registration_requests SET status = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3', ['rejected', req.user.id, id]);
    
    // Send rejection email
    await sendStatusEmail(reqData.email, 'rejected', null, null, null, reason);

    res.json({ message: 'Request rejected' });
  } catch (err) {
    console.error('Error rejecting request:', err);
    res.status(500).json({ error: 'Server error during rejection' });
  }
});

// ==========================================
// STAFF & EXAM ROUTES

// ==========================================


app.get('/api/staff', authenticateToken, async (req, res) => {
  try {
    if (!req.query.campus || req.query.campus === 'No Campus Available') return res.json([]);
    
    const query = `SELECT u.id, u.full_name as name, u.full_name as full_name, u.role, u.role as user_role, c.name as campus, c.name as campus_name, u.campus_id,
                          TO_CHAR(st.joining_date, 'YYYY-MM-DD') as "joiningDate", TO_CHAR(st.joining_date, 'YYYY-MM-DD') as joining_date, 
                          st.department, st.designation, u.status, u.phone, u.email, u.email as user_email, st.employee_id
                   FROM users u 
                   LEFT JOIN staff st ON st.user_id = u.id 
                   LEFT JOIN campuses c ON u.campus_id = c.id 
                   WHERE c.name = $1 AND u.role IN ('teacher', 'campus_admin')`;
    const result = await pool.query(query, [req.query.campus]);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Server error fetching staff' }); }
});

// STAFF MISSING ROUTES

app.put('/api/staff/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { fullName, role, campusId, employeeId, phone, designation, department, joiningDate, status } = req.body;
    
    await client.query(
      `UPDATE users SET full_name = $1, role = $2, campus_id = $3, phone = $4, status = $5 WHERE id = $6`,
      [fullName, role, campusId, phone, status, id]
    );

    const staffCheck = await client.query('SELECT id FROM staff WHERE user_id = $1', [id]);
    if (staffCheck.rows.length > 0) {
      await client.query(
        `UPDATE staff SET full_name = $1, campus_id = $2, employee_id = $3, phone = $4, designation = $5, department = $6, joining_date = $7, status = $8 WHERE user_id = $9`,
        [fullName, campusId, employeeId || null, phone, designation, department, joiningDate || null, status, id]
      );
    } else {
      await client.query(
        `INSERT INTO staff (user_id, campus_id, employee_id, full_name, phone, designation, department, joining_date, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [id, campusId, employeeId || null, fullName, phone, designation, department, joiningDate || null, status]
      );
    }
    
    await client.query('COMMIT');
    await logAudit(client, req.user.id, campusId, 'Updated Staff', 'Staff', req.params.id, { fullName, role });
    res.json({ message: 'Staff updated' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Error updating staff' });
  } finally {
    client.release();
  }
});

app.delete('/api/staff/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM staff_attendance WHERE staff_id = $1', [req.params.id]);
    await client.query('DELETE FROM staff WHERE user_id = $1', [req.params.id]);
    await client.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
    await logAudit(client, req.user.id, null, 'Deleted Staff', 'Staff', req.params.id, {});
    res.json({ message: 'Staff deleted' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Error deleting staff' });
  } finally {
    client.release();
  }
});

app.post('/api/staff/bulk-move', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { staffIds, newCampusId } = req.body;
    for (const id of staffIds) {
      await client.query('UPDATE users SET campus_id = $1 WHERE id = $2', [newCampusId, id]);
      await client.query('UPDATE staff SET campus_id = $1 WHERE user_id = $2', [newCampusId, id]);
    }
    await client.query('COMMIT');
    await logAudit(client, req.user.id, newCampusId, 'Bulk Moved Staff', 'Staff', null, { count: staffIds.length });
    res.json({ message: 'Staff moved', updatedCount: staffIds.length });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Error bulk moving staff' });
  } finally {
    client.release();
  }
});

app.get('/api/staff/teacher-attendance', authenticateToken, async (req, res) => {
  try {
    const { year, month } = req.query;
    if (!year || !month) return res.status(400).json({ error: 'Year and month required' });

    // Ensure double-digit month for postgres TO_CHAR formatting (e.g., '2026-06')
    const monthStr = String(month).padStart(2, '0');
    const yearMonth = `${year}-${monthStr}`;

    const records = await pool.query(
      `SELECT TO_CHAR(attendance_date, 'YYYY-MM-DD') as date, status 
       FROM staff_attendance 
       WHERE staff_id = $1 
       AND TO_CHAR(attendance_date, 'YYYY-MM') = $2`,
      [req.user.id, yearMonth]
    );
    
    res.json(records.rows);
  } catch (err) {
    console.error('Error fetching teacher attendance:', err);
    res.status(500).json({ error: 'Error fetching attendance' });
  }
});

app.get('/api/staff-attendance', authenticateToken, async (req, res) => {
  try {
    const { date, campus } = req.query;
    if (!campus) return res.json([]);
    const campusRes = await pool.query('SELECT id FROM campuses WHERE name = $1', [campus]);
    if (campusRes.rows.length === 0) return res.json([]);
    const campusId = campusRes.rows[0].id;
    
    const records = await pool.query(
      `SELECT staff_id, status FROM staff_attendance WHERE attendance_date = $1 AND campus_id = $2`,
      [date, campusId]
    );
    res.json(records.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching staff attendance' });
  }
});

app.post('/api/staff-attendance', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { date, campus, records } = req.body;
    
    const campusRes = await client.query('SELECT id FROM campuses WHERE name = $1', [campus]);
    if (campusRes.rows.length === 0) throw new Error('Campus not found');
    const campusId = campusRes.rows[0].id;

    for (const rec of records) {
      const { staffId, status } = rec;
      if (!status) continue;
      
      const exists = await client.query(
        'SELECT id FROM staff_attendance WHERE staff_id = $1 AND attendance_date = $2',
        [staffId, date]
      );
      
      if (exists.rows.length > 0) {
        await client.query(
          'UPDATE staff_attendance SET status = $1, marked_by = $2, updated_at = NOW() WHERE id = $3',
          [status, req.user.id, exists.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO staff_attendance (staff_id, campus_id, attendance_date, status, marked_by, created_at, updated_at) 
           VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
          [staffId, campusId, date, status, req.user.id]
        );
      }
    }
    
    await client.query('COMMIT');
    res.json({ message: 'Attendance saved' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Error saving staff attendance' });
  } finally {
    client.release();
  }
});

app.get('/api/exams', authenticateToken, async (req, res) => {
  try {
    if (!req.query.campus || req.query.campus === 'No Campus Available') return res.json([]);
    
    const query = `SELECT e.*, e.start_date as date, e.results_json as results, c.name as campus FROM exams e 
                   LEFT JOIN campuses c ON e.campus_id = c.id 
                   WHERE c.name = $1`;
    const result = await pool.query(query, [req.query.campus]);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Server error fetching exams' }); }
});

app.post('/api/exams', authenticateToken, async (req, res) => {
  try {
    const { name, class: className, campus, date, results } = req.body;
    
    // Find campus ID
    const campRes = await pool.query('SELECT id FROM campuses WHERE name = $1', [campus]);
    if (campRes.rows.length === 0) return res.status(400).json({ error: 'Campus not found' });
    const campusId = campRes.rows[0].id;
    
    // Generate required default fields
    const code = `EXM-${Date.now()}`;
    const exam_type = 'Mid-term';
    const academic_year = '2025-26';

    const query = `
      INSERT INTO exams (campus_id, name, class, start_date, end_date, code, exam_type, academic_year, results_json, created_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      RETURNING *, start_date as date, results_json as results
    `;
    const result = await pool.query(query, [
      campusId, name, className, date, date, code, exam_type, academic_year, JSON.stringify(results), req.user.id
    ]);
    
    const newExam = result.rows[0];
    newExam.campus = campus; // attach campus name for frontend
    res.status(201).json(newExam);
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: 'Server error creating exam' }); 
  }
});

app.put('/api/exams/:id', authenticateToken, async (req, res) => {
  try {
    const { name, class: className, campus, date, results } = req.body;
    const { id } = req.params;
    
    const query = `
      UPDATE exams 
      SET name = $1, class = $2, start_date = $3, results_json = $4, updated_at = NOW()
      WHERE id = $5
      RETURNING *, start_date as date, results_json as results
    `;
    const result = await pool.query(query, [
      name, className, date, JSON.stringify(results), id
    ]);
    
    if (result.rows.length === 0) return res.status(404).json({ error: 'Exam not found' });
    
    const updatedExam = result.rows[0];
    updatedExam.campus = campus; // attach campus name for frontend
    res.json(updatedExam);
  } catch (err) { 
    console.error(err);
    res.status(500).json({ error: 'Server error updating exam' }); 
  }
});


// ── SECURE ADD STUDENT ROUTE ──────────────────────────────────────────
// ── SECURE ADD STUDENT ROUTE (WITH AUTO GR-NUMBER) ──────────────────────────
// ADD NEW STUDENT
app.post('/api/students', authenticateToken, upload.single('photo'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      fullName, admissionNumber, dateOfBirth, gender,
      campus, grade, phone, fatherName, fatherCnic, motherName, address,
      previousSchool, testResult, admissionStatus,
      registrationFee, tbsResultWritten, tbsResultInterview, dateOfTest, advanceFeeMonths, admissionCharges, previousSchoolGrade
    } = req.body;

    // Start a transaction in case a lookup fails
    await client.query('BEGIN');

    // 1. DYNAMIC UUID TRANSLATIONS
    // Translate "North Campus" -> UUID
    const campusId = await getLookupId('campuses', 'name', campus);
    
    // Translate "Grade 3" -> UUID (Scoped to the specific campus)
    const gradeId = await getLookupId('grades', 'name', grade, 'campus_id', campusId);
    
    // Translate "Section A" -> UUID (Scoped to the specific grade)
    

    // 2. INSERT THE STUDENT WITH PROPER UUIDs
    const insertQuery = `
      INSERT INTO students (
        admission_number, full_name, date_of_birth, gender,
        campus_id, current_grade_id, photo_url,
        guardian_phone, father_name, father_cnic, mother_name, address,
        previous_school, test_result, admission_status, created_by,
        registration_fee, tbs_result_written, tbs_result_interview, date_of_test, advance_fee_months, admission_charges, previous_school_grade
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
      RETURNING id, full_name, admission_number;
    `;
    
    const values = [
      admissionNumber, fullName, dateOfBirth || null, gender,
      campusId, gradeId, req.file ? '/uploads/students/' + req.file.filename : null,
      phone, fatherName, fatherCnic, motherName, address,
      previousSchool, testResult, admissionStatus, req.user.id,
      registrationFee !== undefined ? registrationFee : 200, 
      tbsResultWritten, tbsResultInterview, dateOfTest || null, 
      advanceFeeMonths, admissionCharges, previousSchoolGrade
    ];

    const newStudent = await client.query(insertQuery, values);
    
    // Commit the transaction
    await client.query('COMMIT');
    
    res.status(201).json(newStudent.rows[0]);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding student:', error);
    
    // If our translation helper threw an error, send that specific message to the frontend
    if (error.message.includes('Could not find')) {
      return res.status(400).json({ error: error.message });
    }
    
    // Handle Unique Constraint violations (like duplicate GR numbers)
    if (error.code === '23505') {
      return res.status(400).json({ error: 'A student with this GR Number already exists.' });
    }
    
    res.status(500).json({ error: 'Internal Server Error while creating student.' });
  } finally {
    client.release();
  }
});

// ── SECURE ADD GRADE & SECTION ROUTE ──────────────────────────────────
app.post('/api/setup/grade', authenticateToken, async (req, res) => {
  const { campusName, gradeName, sectionName } = req.body;
  
  // NEW: Allow UI to specify the section, otherwise default to Section A
  

  try {
    const campusRes = await pool.query(`SELECT id FROM campuses WHERE name LIKE $1 LIMIT 1`, [`%${campusName}%`]);
    const campusId = campusRes.rows[0]?.id;

    if (!campusId) return res.status(400).json({ error: `Campus '${campusName}' not found in database.` });

    const gradeCheck = await pool.query(`SELECT id FROM grades WHERE name = $1 AND campus_id = $2`, [gradeName, campusId]);
    let gradeId;

    if (gradeCheck.rows.length > 0) {
        gradeId = gradeCheck.rows[0].id;
    } else {
        const gradeCode = gradeName.replace('Grade ', 'G'); 
        const newGrade = await pool.query(`
          INSERT INTO grades (id, campus_id, name, code, display_order, academic_year, status)
          VALUES (gen_random_uuid(), $1, $2, $3, 99, '2025-2026', 'active')
          RETURNING id
        `, [campusId, gradeName, gradeCode]);
        gradeId = newGrade.rows[0].id;
    }

    

    res.status(201).json({ message: `${gradeName} successfully created for ${campusName}!` });
  } catch (err) {
    console.error('Error creating grade infrastructure:', err);
    res.status(500).json({ error: 'Server error while building Grade.' });
  }
});

// ── NEW: SECURE FETCH ALL EXISTING CLASSES ROUTE ─────────────────────────


// ── STUDENT PROFILE ENDPOINT ──────────────────────────────────
app.get('/api/students/:id/profile', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    const studentRes = await pool.query('SELECT * FROM students WHERE id = $1', [id]);
    if (studentRes.rows.length === 0) return res.status(404).json({ error: 'Student not found' });
    
    const attRes = await pool.query(`
      SELECT 
        COUNT(*) as total_days,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_days
      FROM attendance 
      WHERE student_id = $1 
      AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)
      AND EXTRACT(YEAR FROM attendance_date) = EXTRACT(YEAR FROM CURRENT_DATE)
    `, [id]);
    
    // Academic year usually starts in April in Pakistan
    const now = new Date();
    let academicYearStart = now.getFullYear();
    if (now.getMonth() < 3) {
      academicYearStart -= 1;
    }
    const startDate = `${academicYearStart}-04-01`;

    const attResAnnual = await pool.query(`
      SELECT 
        COUNT(*) as total_days,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_days
      FROM attendance 
      WHERE student_id = $1 
      AND attendance_date >= $2
    `, [id, startDate]);
    
    res.json({
      student: studentRes.rows[0],
      attendance: {
        total_days: parseInt(attRes.rows[0].total_days) || 0,
        present_days: parseInt(attRes.rows[0].present_days) || 0,
        annual_total_days: parseInt(attResAnnual.rows[0].total_days) || 0,
        annual_present_days: parseInt(attResAnnual.rows[0].present_days) || 0
      },
      fees: { unpaid_months: 0 }
    });
  } catch (err) {
    console.error('Error fetching student profile:', err);
    res.status(500).json({ error: 'Server error fetching student profile' });
  }
});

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
app.put('/api/students/:id', authenticateToken, upload.single('photo'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const {
      fullName, admissionNumber, dateOfBirth, gender,
      campus, grade, phone, fatherName, fatherCnic, motherName, address,
      previousSchool, testResult, admissionStatus, status,
      registrationFee, tbsResultWritten, tbsResultInterview, dateOfTest, advanceFeeMonths, admissionCharges, previousSchoolGrade
    } = req.body;

    await client.query('BEGIN');

    const campusId = await getLookupId('campuses', 'name', campus);
    const gradeId = await getLookupId('grades', 'name', grade, 'campus_id', campusId);
    
    
    // Ensure status matches DB constraints (e.g. 'Active' -> 'active')
    const dbStatus = status ? status.toLowerCase() : 'active';

    const updateQuery = `
      UPDATE students SET
        full_name = $1, date_of_birth = $2, gender = $3,
        campus_id = $4, current_grade_id = $5,
        guardian_phone = $7, father_name = $8, mother_name = $9, address = $10,
        previous_school = $11, test_result = $12, admission_status = $13,
        status = $14, admission_number = $15, father_cnic = $17,
        registration_fee = $18, tbs_result_written = $19, tbs_result_interview = $20, 
        date_of_test = $21, advance_fee_months = $22, admission_charges = $23, previous_school_grade = $24
      WHERE id = $16
      RETURNING id, full_name, admission_number;
    `;
    
    const values = [
      fullName, dateOfBirth || null, gender,
      campusId, gradeId,
      phone, fatherName, motherName, address,
      previousSchool, testResult, admissionStatus,
      dbStatus, admissionNumber, id, fatherCnic,
      registrationFee !== undefined ? registrationFee : 200, 
      tbsResultWritten, tbsResultInterview, dateOfTest || null, 
      advanceFeeMonths, admissionCharges, previousSchoolGrade
    ];

    const result = await client.query(updateQuery, values);
    
    // Call our audit log helper manually
    if (typeof logAudit === 'function') {
        await logAudit(client, req.user.id, campusId, 'Updated Student', 'Student', id, { full_name: fullName, status: dbStatus });
    }
    
    await client.query('COMMIT');
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    res.json({ message: 'Student updated successfully', student: result.rows[0] });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating student:', error);
    
    if (error.message.includes('Could not find')) {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === '23505') {
      return res.status(400).json({ error: 'A student with this GR Number already exists.' });
    }
    res.status(500).json({ error: 'Failed to update student' });
  } finally {
    client.release();
  }
});

app.get('/api/classes', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT c.name as campus_name, g.name as grade_name, '' as section_name
      FROM grades g
      
      JOIN campuses c ON g.campus_id = c.id
      ORDER BY c.name, g.display_order
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching classes:', err);
    res.status(500).json({ error: 'Server error fetching classes.' });
  }
});

app.get('/api/courses', authenticateToken, async (req, res) => {
  try {
    const { campus, grade } = req.query;
    if (!campus || !grade) return res.json([]);

    const query = `
      SELECT c.id, c.name, c.max_marks as "maxMarks"
      FROM courses c
      
      JOIN grades g ON s.grade_id = g.id
      JOIN campuses camp ON g.campus_id = camp.id
      WHERE CONCAT(g.name, ' - ', s.name) = $1 AND camp.name = $2
      ORDER BY c.display_order ASC
    `;
    const result = await pool.query(query, [grade, campus]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching courses:', err);
    res.status(500).json({ error: 'Server error fetching courses.' });
  }
});

// ==========================================
// ATTENDANCE (STUDENT)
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
    
    let campus_id = null;

    if (campus) {
      const campRes = await client.query("SELECT id FROM campuses WHERE name=$1", [campus]);
      if (campRes.rows.length > 0) campus_id = campRes.rows[0].id;
    }

    if (className) {
      const parts = className.split(' - ');
      const gradeName = parts[0];
      
      
      const gradeRes = await client.query("SELECT id FROM grades WHERE name=$1 AND campus_id=$2", [gradeName, campus_id]);
      if (gradeRes.rows.length > 0) {
         grade_id = gradeRes.rows[0].id;
         
      }
    }

    // Delete existing records to allow updates
    await client.query(`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3 `, [date, campus_id, grade_id]);

    for (let r of records) {
      if (!r.status) continue;
      await client.query(`
        INSERT INTO attendance (id, student_id, campus_id, grade_id, attendance_date, status, marked_by)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)
      `, [r.studentId, campus_id, grade_id, date, r.status, req.user.id]);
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

// ── SECURE ATTENDANCE ROUTE ──────────────────────────────────────────
// Teachers only get students they teach. Admins get their whole campus.
app.get('/api/attendance/my-students', authenticateToken, async (req, res) => {
  try {
    const { id, role, campus_id } = req.user;
    let query = '';
    let params = [];

    if (role === 'super_admin') {
      // FIXED: ORDER BY full_name
      query = `SELECT * FROM vw_student_details WHERE status = 'active' ORDER BY full_name ASC`;
    } else if (role === 'campus_admin' || role === 'teacher') {
      // FIXED: ORDER BY full_name
      query = `SELECT * FROM vw_student_details WHERE status = 'active' AND campus_id = $1 ORDER BY full_name ASC`;
      params.push(campus_id);
    }

    const result = await pool.query(query, params);
    res.json(result.rows);

  } catch (err) {
    console.error('Error fetching students for attendance:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── SECURE SYLLABUS ROUTE ────────────────────────────────────────────
// Teachers only see the syllabus for courses they specifically teach
app.get('/api/syllabus/my-courses', authenticateToken, async (req, res) => {
  try {
    const { id, role, campus_id } = req.user;
    let query = '';
    let params = [];

    if (role === 'super_admin' || role === 'campus_admin' || role === 'teacher') {
      // Admins and Teachers see all courses for their campus (Super Admin sees all)
      query = `
        SELECT c.id as course_id, c.name as course_name, g.name as grade_name, c.campus_id
        FROM courses c
        
        JOIN grades g ON s.grade_id = g.id
        ${(role === 'campus_admin' || role === 'teacher') ? 'WHERE c.campus_id = $1' : ''}
        ORDER BY g.display_order, s.name, c.display_order
      `;
      if (role === 'campus_admin' || role === 'teacher') params.push(campus_id);
    }

    const result = await pool.query(query, params);
    res.json(result.rows);

  } catch (err) {
    console.error('Error fetching syllabus:', err);
    res.status(500).json({ error: 'Server error' });
  }
});
// GET DASHBOARD STATS
app.get('/api/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    const { role, campus_id } = req.user;
    
    let campuses = [];
    if (role === 'super_admin') {
      const campRes = await pool.query('SELECT id, name FROM campuses WHERE status = $1', ['active']);
      campuses = campRes.rows;
    } else {
      const campRes = await pool.query('SELECT id, name FROM campuses WHERE id = $1', [campus_id]);
      campuses = campRes.rows;
    }

    const dashboardData = [];

    for (const campus of campuses) {
      // 1. Total Students & Grades Breakdown
      const studentsRes = await pool.query(`
        SELECT g.name as grade_name, COUNT(s.id) as count
        FROM students s
        JOIN grades g ON s.current_grade_id = g.id
        WHERE s.campus_id = $1 AND s.status = 'active'
        GROUP BY g.name, g.display_order
        ORDER BY g.display_order
      `, [campus.id]);
      
      let totalStudents = 0;
      const grades = studentsRes.rows.map(r => {
         totalStudents += parseInt(r.count);
         return { name: r.grade_name, count: parseInt(r.count) };
      });

      // 2. Metrics for Today and Month
      // --- Student Attendance ---
      // Today
      const stuAttTodayRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM attendance
        WHERE campus_id = $1 AND attendance_date = CURRENT_DATE
      `, [campus.id]);
      const stuTodayPresent = parseInt(stuAttTodayRes.rows[0].present_count || 0);
      const stuTodayTotal = parseInt(stuAttTodayRes.rows[0].total_count || 0);
      const studentAttendanceToday = stuTodayTotal > 0 ? Math.round((stuTodayPresent / stuTodayTotal) * 100) : 0;

      // Month
      const stuAttMonthRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM attendance
        WHERE campus_id = $1 AND TO_CHAR(attendance_date, 'YYYY-MM') = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
      `, [campus.id]);
      const stuMonthPresent = parseInt(stuAttMonthRes.rows[0].present_count || 0);
      const stuMonthTotal = parseInt(stuAttMonthRes.rows[0].total_count || 0);
      const studentAttendanceMonth = stuMonthTotal > 0 ? Math.round((stuMonthPresent / stuMonthTotal) * 100) : 0;

      // All Time
      const stuAttAllTimeRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM attendance
        WHERE campus_id = $1
      `, [campus.id]);
      const stuAllTimePresent = parseInt(stuAttAllTimeRes.rows[0].present_count || 0);
      const stuAllTimeTotal = parseInt(stuAttAllTimeRes.rows[0].total_count || 0);
      const studentAttendanceAllTime = stuAllTimeTotal > 0 ? Math.round((stuAllTimePresent / stuAllTimeTotal) * 100) : 0;

      // --- Staff Attendance ---
      // Today
      const staAttTodayRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM staff_attendance
        WHERE campus_id = $1 AND attendance_date = CURRENT_DATE
      `, [campus.id]);
      const staTodayPresent = parseInt(staAttTodayRes.rows[0].present_count || 0);
      const staTodayTotal = parseInt(staAttTodayRes.rows[0].total_count || 0);
      const staffAttendanceToday = staTodayTotal > 0 ? Math.round((staTodayPresent / staTodayTotal) * 100) : 0;

      // Month
      const staAttMonthRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM staff_attendance
        WHERE campus_id = $1 AND TO_CHAR(attendance_date, 'YYYY-MM') = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
      `, [campus.id]);
      const staMonthPresent = parseInt(staAttMonthRes.rows[0].present_count || 0);
      const staMonthTotal = parseInt(staAttMonthRes.rows[0].total_count || 0);
      const staffAttendanceMonth = staMonthTotal > 0 ? Math.round((staMonthPresent / staMonthTotal) * 100) : 0;

      // All Time
      const staAttAllTimeRes = await pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'Present' THEN 1 END) as present_count,
          COUNT(*) as total_count
        FROM staff_attendance
        WHERE campus_id = $1
      `, [campus.id]);
      const staAllTimePresent = parseInt(staAttAllTimeRes.rows[0].present_count || 0);
      const staAllTimeTotal = parseInt(staAttAllTimeRes.rows[0].total_count || 0);
      const staffAttendanceAllTime = staAllTimeTotal > 0 ? Math.round((staAllTimePresent / staAllTimeTotal) * 100) : 0;

      // --- Syllabus Completion ---
      const sylRes = await pool.query(`
        SELECT 
          COUNT(t.id) as total_topics,
          COUNT(sp.id) as completed_topics
        FROM topics t
        JOIN chapters ch ON t.chapter_id = ch.id
        JOIN courses c ON ch.course_id = c.id
        LEFT JOIN syllabus_progress sp ON t.id = sp.topic_id AND sp.status = 'completed'
        WHERE c.campus_id = $1
      `, [campus.id]);
      const totalTopics = parseInt(sylRes.rows[0].total_topics || 0);
      const completedTopics = parseInt(sylRes.rows[0].completed_topics || 0);
      const syllabusCompletion = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

      dashboardData.push({
        name: campus.name,
        totalStudents,
        grades,
        metrics: {
          Today: { 
            studentAttendance: studentAttendanceToday, 
            staffAttendance: staffAttendanceToday, 
            syllabusCompletion 
          },
          Month: { 
            studentAttendance: studentAttendanceMonth, 
            staffAttendance: staffAttendanceMonth, 
            syllabusCompletion 
          },
          AllTime: {
            studentAttendance: studentAttendanceAllTime,
            staffAttendance: staffAttendanceAllTime,
            syllabusCompletion
          }
        }
      });
    }

    res.json(dashboardData);

  } catch (err) {
    console.error('Error fetching stats:', err);
    res.status(500).json({ error: 'Server error while fetching stats' });
  }
});



// ==========================================
// SYLLABUS PROGRESS ROUTES
// ==========================================

app.put('/api/syllabus/topic/:id/toggle', authenticateToken, async (req, res) => {
  const { completed, courseId } = req.body;
  const topicId = req.params.id;
  try {
    const courseRes = await pool.query('SELECT grade_id FROM courses WHERE id = $1', [courseId]);
    const sectionId = courseRes.rows[0]?.grade_id;

    const topicRes = await pool.query('SELECT chapter_id FROM topics WHERE id = $1', [topicId]);
    const chapterId = topicRes.rows[0]?.chapter_id;

    if (!chapterId) {
       return res.status(404).json({ error: 'Invalid course or topic' });
    }

    if (completed) {
      await pool.query(`
        INSERT INTO syllabus_progress (id, topic_id, course_id, chapter_id, status, completion_date, taught_by, created_at, updated_at)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, 'completed', CURRENT_DATE, $5, NOW(), NOW())
        ON CONFLICT (course_id, topic_id) 
        DO UPDATE SET status = 'completed', updated_at = NOW(), taught_by = EXCLUDED.taught_by, completion_date = CURRENT_DATE
      `, [topicId, courseId, chapterId, req.user.id]);
    } else {
      await pool.query(`
        DELETE FROM syllabus_progress WHERE topic_id = $1 AND course_id = $2
      `, [topicId, courseId]);
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Topic toggle error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// FULL SYLLABUS ROUTE
// ==========================================
app.get('/api/syllabus', authenticateToken, async (req, res) => {
  try {
    const { campus } = req.query;
    let queryParams = [];
    let campusFilter = '';

    if (campus && campus !== 'Both' && campus !== 'All Campuses') {
      const campRes = await pool.query('SELECT id FROM campuses WHERE name = $1', [campus]);
      if (campRes.rows.length > 0) {
        campusFilter = 'WHERE g.campus_id = $1';
        queryParams.push(campRes.rows[0].id);
      }
    }

    // Fetch all sections with their parent grades
    const gradesRes = await pool.query(`
      SELECT g.id, '' as section_name, g.name as grade_name
      FROM grades g
      ${campusFilter}
      ORDER BY g.display_order ASC
    `, queryParams);

    const coursesRes = await pool.query('SELECT * FROM courses ORDER BY display_order ASC');
    const chaptersRes = await pool.query('SELECT * FROM chapters ORDER BY display_order ASC');
    const topicsRes = await pool.query(`
      SELECT t.*, 
             CASE WHEN sp.status = 'completed' THEN true ELSE false END as completed
      FROM topics t
      LEFT JOIN syllabus_progress sp ON t.id = sp.topic_id
      ORDER BY t.display_order ASC
    `);

    const topicsByChapter = {};
    topicsRes.rows.forEach(t => {
      if (!topicsByChapter[t.chapter_id]) topicsByChapter[t.chapter_id] = [];
      topicsByChapter[t.chapter_id].push({ id: t.id, name: t.name, completed: t.completed });
    });

    const chaptersByCourse = {};
    chaptersRes.rows.forEach(c => {
      if (!chaptersByCourse[c.course_id]) chaptersByCourse[c.course_id] = [];
      chaptersByCourse[c.course_id].push({
        id: c.id,
        name: c.name,
        topics: topicsByChapter[c.id] || []
      });
    });

    const coursesByGrade = {};
    coursesRes.rows.forEach(c => {
      if (!coursesByGrade[c.grade_id]) coursesByGrade[c.grade_id] = [];
      coursesByGrade[c.grade_id].push({
        id: c.id,
        name: c.name,
        maxMarks: c.max_marks,
        chapters: chaptersByCourse[c.id] || []
      });
    });

    const finalSyllabus = gradesRes.rows.map(s => {
      return {
        id: s.id,
        name: s.grade_name,
        courses: coursesByGrade[s.id] || []
      };
    });

    res.json(finalSyllabus);
  } catch (err) {
    console.error('Error fetching full syllabus:', err);
    res.status(500).json({ error: 'Server error fetching syllabus' });
  }
});

// ==========================================

// ==========================================
// CHAPTER SETUP ROUTES
// ==========================================

app.post('/api/setup/chapter', authenticateToken, async (req, res) => {
  const { courseId, name, description, estimatedHours } = req.body;
  try {
    // Get next display_order
    const orderRes = await pool.query('SELECT COALESCE(MAX(display_order), 0) + 1 as next_order FROM chapters WHERE course_id = $1', [courseId]);
    const nextOrder = orderRes.rows[0].next_order;

    const result = await pool.query(`
      INSERT INTO chapters (course_id, name, description, estimated_hours, display_order)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `, [courseId, name, description || null, estimatedHours || null, nextOrder]);
    
    await logAudit(pool, req.user.id, req.user.campus_id, 'Created Chapter', 'Chapter', result.rows[0].id, { courseId, name });
    res.json({ id: result.rows[0].id });
  } catch (err) { 
    console.error('Chapter insert error:', err);
    res.status(500).json({ error: err.message }); 
  }
});

app.put('/api/setup/chapter/:id', authenticateToken, async (req, res) => {
  const { name } = req.body;
  try {
    await pool.query('UPDATE chapters SET name=$1 WHERE id=$2', [name, req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Updated Chapter', 'Chapter', req.params.id, { name });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/setup/chapter/:id', authenticateToken, async (req, res) => {
  try {
    await pool.query('DELETE FROM chapters WHERE id=$1', [req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Deleted Chapter', 'Chapter', req.params.id, {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// TOPIC SETUP ROUTES
// ==========================================

app.post('/api/setup/topic', authenticateToken, async (req, res) => {
  const { chapterId, name, description, estimatedHours } = req.body;
  try {
    // Get next display_order
    const orderRes = await pool.query('SELECT COALESCE(MAX(display_order), 0) + 1 as next_order FROM topics WHERE chapter_id = $1', [chapterId]);
    const nextOrder = orderRes.rows[0].next_order;

    const result = await pool.query(`
      INSERT INTO topics (chapter_id, name, description, estimated_hours, display_order)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `, [chapterId, name, description || null, estimatedHours || null, nextOrder]);
    
    await logAudit(pool, req.user.id, req.user.campus_id, 'Created Topic', 'Topic', result.rows[0].id, { chapterId, name });
    res.json({ id: result.rows[0].id });
  } catch (err) { 
    console.error('Topic insert error:', err);
    res.status(500).json({ error: err.message }); 
  }
});

app.put('/api/setup/topic/:id', authenticateToken, async (req, res) => {
  const { name } = req.body;
  try {
    await pool.query('UPDATE topics SET name=$1 WHERE id=$2', [name, req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Updated Topic', 'Topic', req.params.id, { name });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/setup/topic/:id', authenticateToken, async (req, res) => {
  try {
    await pool.query('DELETE FROM topics WHERE id=$1', [req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Deleted Topic', 'Topic', req.params.id, {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// COURSES SETUP ROUTES
// ==========================================

app.post('/api/setup/course', authenticateToken, async (req, res) => {
  const { gradeId, sectionId, name, maxMarks, code } = req.body;
  // Support both depending on what frontend sends
  const idToUse = sectionId || gradeId;
  const courseCode = code || (name.substring(0, 3).toUpperCase() + '-' + Math.floor(Math.random() * 10000));
  try {
    const result = await pool.query(`
      INSERT INTO courses (id, grade_id, name, code, max_marks, campus_id, display_order)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 1)
      RETURNING id
    `, [idToUse, name, courseCode, maxMarks || 100, req.user.campus_id]);
    res.json({ id: result.rows[0].id });
  } catch (err) { 
    console.error('Course insert error:', err);
    res.status(500).json({ error: err.message }); 
  }
});

app.put('/api/setup/course/:id', authenticateToken, async (req, res) => {
  const { name } = req.body;
  try {
    await pool.query('UPDATE courses SET name=$1 WHERE id=$2', [name, req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Updated Course', 'Course', req.params.id, { name });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/setup/course/:id', authenticateToken, async (req, res) => {
  try {
    await pool.query('DELETE FROM courses WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/setup/grade/:id', authenticateToken, async (req, res) => {
  try {
    await pool.query('DELETE FROM grades WHERE id=$1', [req.params.id]);
    await logAudit(pool, req.user.id, req.user.campus_id, 'Deleted Grade', 'Grade', req.params.id, {});
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.listen(5000, () => {
  console.log('Server running on port 5000');
}); 

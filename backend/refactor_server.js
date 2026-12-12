const fs = require('fs');
const path = require('path');

const serverPath = path.join(__dirname, 'server.js');
let code = fs.readFileSync(serverPath, 'utf8');

// 1. Add Multer and path
if (!code.includes('const multer = require')) {
  code = code.replace(
    "const nodemailer = require('nodemailer');",
    "const nodemailer = require('nodemailer');\nconst multer = require('multer');\nconst path = require('path');"
  );
}

if (!code.includes('app.use(\'/uploads\'')) {
  code = code.replace(
    "app.use(express.json());",
    `app.use(express.json());\napp.use('/uploads', express.static(path.join(__dirname, 'uploads')));\n\nconst storage = multer.diskStorage({\n  destination: function (req, file, cb) {\n    cb(null, 'uploads/students/');\n  },\n  filename: function (req, file, cb) {\n    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);\n    cb(null, uniqueSuffix + path.extname(file.originalname));\n  }\n});\nconst upload = multer({ storage: storage });\n`
  );
}

// 2. Update POST /api/students
// Change signature to handle upload
code = code.replace(
  "app.post('/api/students', authenticateToken, async (req, res) => {",
  "app.post('/api/students', authenticateToken, upload.single('photo'), async (req, res) => {"
);
// Fix destructuring
code = code.replace(
  "campus, grade, section, phone, fatherName, fatherCnic, motherName, address,",
  "campus, grade, phone, fatherName, fatherCnic, motherName, address,"
);
// Remove section lookup
code = code.replace(
  "    // Translate \"Section A\" -> UUID (Scoped to the specific grade)\n    const sectionId = await getLookupId('sections', 'code', section, 'grade_id', gradeId);\n",
  ""
);
// Fix INSERT query
code = code.replace(
  "campus_id, current_grade_id, current_section_id,",
  "campus_id, current_grade_id, photo_url,"
);
code = code.replace(
  "campusId, gradeId, sectionId,",
  "campusId, gradeId, req.file ? '/uploads/students/' + req.file.filename : null,"
);

// Add email notification right after commit
const emailLogic = `
    // Commit the transaction
    await client.query('COMMIT');

    // Send Teacher Notification
    try {
      const teachersRes = await pool.query("SELECT email FROM users WHERE role='teacher' AND campus_id=$1 AND status='active'", [campusId]);
      const emails = teachersRes.rows.map(r => r.email).filter(Boolean);
      if (emails.length > 0) {
        await transporter.sendMail({
          from: process.env.EMAIL_USER || 'no-reply@tbf.edu',
          to: emails,
          subject: 'New Student Added',
          html: \`<p>A new student <strong>\${fullName}</strong> has been added to \${grade} at \${campus}.</p>\`
        });
      }
    } catch (emailErr) {
      console.error("Failed to send teacher notification:", emailErr);
    }
`;
code = code.replace("    // Commit the transaction\n    await client.query('COMMIT');", emailLogic);


// 3. Update PUT /api/students/:id
code = code.replace(
  "app.put('/api/students/:id', authenticateToken, async (req, res) => {",
  "app.put('/api/students/:id', authenticateToken, upload.single('photo'), async (req, res) => {"
);
code = code.replace(
  "campus, grade, section, phone, fatherName, fatherCnic, motherName, address,",
  "campus, grade, phone, fatherName, fatherCnic, motherName, address,"
);
code = code.replace(
  "    const sectionId = await getLookupId('sections', 'code', section, 'grade_id', gradeId);\n",
  ""
);
// Fix UPDATE query
code = code.replace(
  "campus_id = $4, current_grade_id = $5, current_section_id = $6,",
  "campus_id = $4, current_grade_id = $5," // Need to conditionally update photo later, but let's just leave it simple for now, we'll append photo_url if uploaded
);
code = code.replace(
  "      campusId, gradeId, sectionId,",
  "      campusId, gradeId,"
);

// We need to inject photo_url update into PUT manually. I'll just append it to the query execution if req.file exists
code = code.replace(
  "    const updatedStudent = await client.query(updateQuery, values);",
  "    if (req.file) {\n      await client.query('UPDATE students SET photo_url = $1 WHERE id = $2', ['/uploads/students/' + req.file.filename, id]);\n    }\n    const updatedStudent = await client.query(updateQuery, values);"
);


// 4. Update POST /api/setup/grade
// Keep it simple: remove the section creation part entirely
code = code.replace(
  /const targetSection[\s\S]*?sectionCode = targetSection[^;]+;/m,
  ""
);
code = code.replace(
  /const sectionCheck = await pool.query[^]*?targetSection, sectionCode\]\);\n    }/m,
  ""
);
code = code.replace(
  /res\.status\(201\)\.json\({ message: `\$\{gradeName\} \$\{targetSection\}[^`]*` }\);/,
  "res.status(201).json({ message: `${gradeName} successfully created for ${campusName}!` });"
);


// 5. Update GET /api/attendance
code = code.replace(
  "let section_id = null;",
  ""
);
code = code.replace(
  /const parts = sectionNameUI\.split\(' - '\);[^]*?if \(sectionName\) {[^]*?secRes[^]*?section_id = secRes\.rows\[0\]\.id;\n        }/m,
  "// No longer filtering by section"
);
code = code.replace(
  "JOIN sections s ON c.section_id = s.id",
  ""
);
code = code.replace(
  "AND section_id = $4",
  ""
);
// We need to fix the DELETE attendance query
code = code.replace(
  "await client.query(`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3 AND section_id = $4`, [date, campus_id, grade_id, section_id]);",
  "await client.query(`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3`, [date, campus_id, grade_id]);"
);
// And the INSERT query
code = code.replace(
  "INSERT INTO attendance (id, student_id, campus_id, grade_id, section_id, attendance_date, status, marked_by)",
  "INSERT INTO attendance (id, student_id, campus_id, grade_id, attendance_date, status, marked_by)"
);
code = code.replace(
  "`, [r.studentId, campus_id, grade_id, section_id, date, r.status, req.user.id]);",
  "`, [r.studentId, campus_id, grade_id, date, r.status, req.user.id]);"
);


// 6. Update GET /api/syllabus
code = code.replace(
  "SELECT c.id as course_id, c.name as course_name, s.name as section_name, g.name as grade_name, c.campus_id",
  "SELECT c.id as course_id, c.name as course_name, g.name as grade_name, c.campus_id"
);
code = code.replace(
  "JOIN sections s ON c.section_id = s.id",
  ""
);

// 7. Update POST /api/syllabus/progress
code = code.replace(
  "const courseRes = await pool.query('SELECT section_id FROM courses WHERE id = $1', [courseId]);\n    const sectionId = courseRes.rows[0]?.section_id;\n",
  ""
);
code = code.replace(
  "    if (!sectionId || !chapterId) {",
  "    if (!chapterId) {"
);
code = code.replace(
  "INSERT INTO syllabus_progress (id, topic_id, course_id, section_id, chapter_id, status, completion_date, taught_by, created_at, updated_at)",
  "INSERT INTO syllabus_progress (id, topic_id, course_id, chapter_id, status, completion_date, taught_by, created_at, updated_at)"
);
code = code.replace(
  "ON CONFLICT (course_id, section_id, topic_id)",
  "ON CONFLICT (course_id, topic_id)"
);
code = code.replace(
  "`, [topicId, courseId, sectionId, chapterId, req.user.id]);",
  "`, [topicId, courseId, chapterId, req.user.id]);"
);

// Write back
fs.writeFileSync(serverPath, code, 'utf8');
console.log("Refactored server.js to remove sections successfully!");

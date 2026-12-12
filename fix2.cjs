const fs = require('fs');
const file = 'C:/Users/LENOVO/Desktop/coding/khidmat/TBF-Management-System/backend/server.js';
let content = fs.readFileSync(file, 'utf8');

// 1. Remove sectionCheck block
content = content.replace(/const sectionCheck = await pool\.query\(`SELECT id FROM sections WHERE name = \$1 AND grade_id = \$2`, \[targetSection, gradeId\]\);\s*if \(sectionCheck\.rows\.length === 0\) \{\s*await pool\.query\(`\s*INSERT INTO sections \(id, grade_id, name, code, max_capacity, current_strength\)\s*VALUES \(gen_random_uuid\(\), \$1, \$2, \$3, 40, 0\)\s*`, \[gradeId, targetSection, sectionCode\]\);\s*\}/s, '');

// 2. Remove sectionName check in /api/attendance/bulk
content = content.replace(/if \(sectionName\) \{\s*const secRes = await client\.query\("SELECT id FROM sections WHERE name=\$1 AND grade_id=\$2", \[sectionName, grade_id\]\);\s*if \(secRes\.rows\.length > 0\) section_id = secRes\.rows\[0\]\.id;\s*\}/s, '');

// 3. Fix syllabus query
content = content.replace(/SELECT s\.id, s\.name as section_name, g\.name as grade_name, g\.syllabus_json\s*FROM sections s\s*JOIN grades g ON s\.grade_id = g\.id/s, `SELECT g.id, '' as section_name, g.name as grade_name, g.syllabus_json
      FROM grades g`);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed remaining sections!');

const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'backend', 'server.js');
let text = fs.readFileSync(file, 'utf8');

// 1. Line 349
text = text.replace('LEFT JOIN sections sec ON s.current_section_id = sec.id', '');
text = text.replace(/,\s*sec\.code as section_code/, '');

// 2. Line 840
text = text.replace(`const sectionId = await getLookupId('sections', 'code', section, 'grade_id', gradeId);`, '');

// 3. Line 924
text = text.replace(`const sectionCheck = await pool.query(\`SELECT id FROM sections WHERE name = $1 AND grade_id = $2\`, [targetSection, gradeId]);
    if (sectionCheck.rows.length === 0) {
        await pool.query(\`
          INSERT INTO sections (id, grade_id, name, code, max_capacity, current_strength)
          VALUES (gen_random_uuid(), $1, $2, $3, 40, 0)
        \`, [gradeId, targetSection, sectionCode]);
    }`, '');

// 4. Line 957
text = text.replace(`const sectionId = await getLookupId('sections', 'code', section, 'grade_id', gradeId);`, '');

// 5. Line 1022
text = text.replace(`JOIN sections s ON g.id = s.grade_id`, ``);
text = text.replace(`s.name as section_name`, `'' as section_name`);
text = text.replace(`ORDER BY c.name, g.display_order, s.name`, `ORDER BY c.name, g.display_order`);

// 6. Line 1090
text = text.replace(`if (sectionName) {
            const secRes = await client.query("SELECT id FROM sections WHERE name=$1 AND grade_id=$2", [sectionName, grade_id]);
            if (secRes.rows.length > 0) section_id = secRes.rows[0].id;
         }`, '');
text = text.replace(`const sectionName = parts[1];`, '');

// 7. Line 1104
text = text.replace(`await client.query(\`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3 \`, [date, campus_id, grade_id, section_id]);`, `await client.query(\`DELETE FROM attendance WHERE attendance_date = $1 AND campus_id = $2 AND grade_id = $3 \`, [date, campus_id, grade_id]);`);
text = text.replace(`VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)`, `VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)`);

// 8. Line 1344
text = text.replace(`SELECT section_id FROM courses WHERE id = $1`, `SELECT grade_id FROM courses WHERE id = $1`);
text = text.replace(`const sectionId = courseRes.rows[0]?.section_id;`, `const sectionId = courseRes.rows[0]?.grade_id;`);

// 9. Line 1391
text = text.replace(`SELECT s.id, s.name as section_name, g.name as grade_name, g.syllabus_json
      FROM sections s
      JOIN grades g ON s.grade_id = g.id`, `SELECT g.id, '' as section_name, g.name as grade_name, g.syllabus_json
      FROM grades g`);
text = text.replace(`ORDER BY g.display_order ASC, s.name ASC`, `ORDER BY g.display_order ASC`);

// 10. Line 1427
text = text.replace(/coursesBySection/g, 'coursesByGrade');
text = text.replace(/c\.section_id/g, 'c.grade_id');

// 11. Line 1556
text = text.replace(`INSERT INTO courses (id, section_id, name, code, max_marks, campus_id, display_order)`, `INSERT INTO courses (id, grade_id, name, code, max_marks, campus_id, display_order)`);

fs.writeFileSync(file, text, 'utf8');
console.log('Done replacing!');

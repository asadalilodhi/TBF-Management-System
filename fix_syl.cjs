const fs = require('fs');
const file = 'C:/Users/LENOVO/Desktop/coding/khidmat/TBF-Management-System/backend/server.js';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/name: `\$\{s\.grade_name\} - \$\{s\.section_name\}`,\s*courses: coursesByGrade\[s\.id\] \|\| \(s\.syllabus_json \? s\.syllabus_json : \[\]\)/s, `name: s.grade_name,\n        courses: coursesByGrade[s.id] || []`);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed syllabus rendering map!');

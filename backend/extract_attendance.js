const fs = require('fs');
let code = fs.readFileSync('server.js', 'utf8');

const startMarker = "// ==========================================\n// ATTENDANCE (STUDENT & STAFF)\n// ==========================================";
const endMarker = "// ==========================================\n// COURSES / SYLLABUS\n// ==========================================";

const startIndex = code.indexOf(startMarker);
const endIndex = code.indexOf(endMarker);

if (startIndex !== -1 && endIndex !== -1) {
  const extracted = code.substring(startIndex, endIndex);
  fs.writeFileSync('attendance_backup.js', extracted, 'utf8');
  console.log('Successfully extracted attendance block.');
} else {
  console.log('Markers not found!');
}

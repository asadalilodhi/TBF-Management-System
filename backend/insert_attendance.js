const fs = require('fs');

let serverCode = fs.readFileSync('server.js', 'utf8');
const attendanceCode = fs.readFileSync('attendance_backup.js', 'utf8');

const targetIndex = serverCode.indexOf('// COURSES / SYLLABUS');

if (targetIndex !== -1) {
    // find the previous line `// ======`
    const beforeTarget = serverCode.lastIndexOf('// =====', targetIndex);
    if (beforeTarget !== -1) {
        serverCode = serverCode.slice(0, beforeTarget) + '\n' + attendanceCode + '\n\n' + serverCode.slice(beforeTarget);
        fs.writeFileSync('server.js', serverCode, 'utf8');
        console.log('Successfully inserted attendance endpoints back into server.js');
    } else {
        console.log('Could not find ========= marker');
    }
} else {
    console.log('Could not find target marker in server.js');
}

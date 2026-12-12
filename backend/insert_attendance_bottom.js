const fs = require('fs');

let serverCode = fs.readFileSync('server.js', 'utf8');
const attendanceCode = fs.readFileSync('attendance_backup.js', 'utf8');

const targetIndex = serverCode.lastIndexOf('app.listen(');

if (targetIndex !== -1) {
    serverCode = serverCode.slice(0, targetIndex) + '\n' + attendanceCode + '\n\n' + serverCode.slice(targetIndex);
    fs.writeFileSync('server.js', serverCode, 'utf8');
    console.log('Successfully inserted attendance endpoints at the bottom of server.js');
} else {
    console.log('Could not find app.listen in server.js');
}

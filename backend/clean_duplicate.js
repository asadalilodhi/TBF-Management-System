const fs = require('fs');
let code = fs.readFileSync('server.js', 'utf8');

const lines = code.split('\n');
// We want to completely delete the corrupted block that starts with `const { campusName, gradeName, sectionName } = req.body;`
// and ends with `// ==========================================\n// REGISTRATION APPROVAL & USERS\n// ==========================================`
// wait, we can just replace everything from `const { campusName, gradeName, sectionName } = req.body;` to the end of `app.get('/api/dashboard/stats'...`

// Let's just find `const { campusName, gradeName, sectionName } = req.body;`
const corruptStart = lines.findIndex(l => l.includes('const { campusName, gradeName, sectionName } = req.body;'));
const duplicateMarker = lines.findIndex((l, i) => i > corruptStart && l.includes('// REGISTRATION APPROVAL & USERS'));

if (corruptStart !== -1 && duplicateMarker !== -1) {
    // Delete lines from corruptStart up to duplicateMarker + 2 (to include the ============= lines)
    lines.splice(corruptStart, duplicateMarker - corruptStart + 3);
    fs.writeFileSync('server.js', lines.join('\n'), 'utf8');
    console.log('Deleted corrupted block from line', corruptStart, 'to', duplicateMarker + 2);
} else {
    console.log('Could not find bounds of corrupted block', corruptStart, duplicateMarker);
}

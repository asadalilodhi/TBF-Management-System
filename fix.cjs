const fs = require('fs'); 
let lines = fs.readFileSync('backend/server.js', 'utf8').split('\n'); 
lines[90] = '        return res.status(403).json({ error: `Unauthorized. You are only assigned to ${user.campus_name}.` });\r'; 
fs.writeFileSync('backend/server.js', lines.join('\n'));

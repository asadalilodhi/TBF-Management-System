const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');

let braceCount = 0;
let parenCount = 0;
const lines = code.split('\n');

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.trim().startsWith('//')) continue;
  
  for (let j = 0; j < line.length; j++) {
    const char = line[j];
    if (char === '{') braceCount++;
    if (char === '}') braceCount--;
    if (char === '(') parenCount++;
    if (char === ')') parenCount--;
  }
  
  if (braceCount === 0 && parenCount === 0 && line.startsWith('app.')) {
     // Expected
  } else if (line.startsWith('app.')) {
     console.log('Route started with non-zero balance:', line, 'brace:', braceCount, 'paren:', parenCount, 'at line:', i + 1);
  }
}
console.log('Final brace balance:', braceCount);
console.log('Final paren balance:', parenCount);

const fs = require('fs');
const path = require('path');

const seedPath = path.join(__dirname, '../db_setup/02_seed.sql');
let content = fs.readFileSync(seedPath, 'utf8');

// 1. Remove section inserts
content = content.replace(/INSERT INTO sections.*?VALUES\s*(\(.*?\)[,;]\s*)+/gs, '');

// 2. Remove section_id from columns
content = content.replace(/current_section_id, /g, '');
content = content.replace(/section_id, /g, '');

// 3. Remove section UUIDs from values
// The section UUIDs always start with '950e8400' in the seed file (e.g., '950e8400-e29b-41d4-a716-446655440001')
content = content.replace(/'950e8400-e29b-41d4-a716-4466554400\d{2}', /g, '');

// 4. Remove any remaining references to 'Section A' or 'Section B' in comments just to be clean
// Not strictly necessary, but helpful.

fs.writeFileSync(seedPath, content, 'utf8');
console.log("02_seed.sql updated successfully");

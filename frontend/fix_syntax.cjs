const fs = require('fs');
const path = require('path');

// 1. Fix FeeTrackerModal.jsx escaped backticks
const feeTrackerPath = path.join(__dirname, 'src', 'Components', 'FeeTrackerModal.jsx');
let feeCode = fs.readFileSync(feeTrackerPath, 'utf8');
feeCode = feeCode.replace(/\\`/g, '`');
feeCode = feeCode.replace(/\\\$/g, '$');
fs.writeFileSync(feeTrackerPath, feeCode, 'utf8');
console.log('Fixed FeeTrackerModal.jsx');

// 2. Fix Syllabus.jsx commas
const syllabusPath = path.join(__dirname, 'src', 'Components', 'Syllabus.jsx');
let syllabusCode = fs.readFileSync(syllabusPath, 'utf8');
syllabusCode = syllabusCode.replace(/value: '', , marksValue/g, "value: '', marksValue");
syllabusCode = syllabusCode.replace(/value: preValue, , marksValue/g, "value: preValue, marksValue");
syllabusCode = syllabusCode.replace(/value: '', , marksValue/g, "value: '', marksValue");
fs.writeFileSync(syllabusPath, syllabusCode, 'utf8');
console.log('Fixed Syllabus.jsx');

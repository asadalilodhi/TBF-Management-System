const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, replacements) {
    let code = fs.readFileSync(filePath, 'utf8');
    for (const { search, replace } of replacements) {
        if (typeof search === 'string') {
            code = code.split(search).join(replace);
        } else {
            code = code.replace(search, replace);
        }
    }
    fs.writeFileSync(filePath, code, 'utf8');
    console.log(`Updated ${path.basename(filePath)}`);
}

const dir = path.join(__dirname, 'src', 'Components');

// 1. StudentDirectory.jsx
replaceInFile(path.join(dir, 'StudentDirectory.jsx'), [
    { search: "section: dbStudent.section_code || 'A',", replace: "" },
    { search: "`${c.grade_name} - ${c.section_name}`", replace: "c.grade_name" },
    { search: "`${s.grade} - ${s.section}` === filterClass;", replace: "s.grade === filterClass;" },
    { search: "classSelection: `${student.grade} - ${student.section}`", replace: "classSelection: student.grade" },
    { search: "const [gradePart, sectionPart] = formData.classSelection.split(' - ');\n      const sectionCode = sectionPart ? sectionPart.replace('Section ', '') : 'A';\n\n      const payload = { ...formData, grade: gradePart, section: sectionCode };", replace: "const gradePart = formData.classSelection;\n      const payload = { ...formData, grade: gradePart };" },
    { search: "await axios.post('http://localhost:5000/api/students', payload, { headers: { Authorization: `Bearer ${token}` } });", replace: "const data = new FormData();\n      Object.keys(payload).forEach(k => { if(payload[k] !== undefined) data.append(k, payload[k]) });\n      if(formData.photoFile) data.append('photo', formData.photoFile);\n      await axios.post('http://localhost:5000/api/students', data, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } });" },
    { search: "await axios.put(`http://localhost:5000/api/students/${selectedStudent.id}`, payload, { headers: { Authorization: `Bearer ${token}` } });", replace: "const data = new FormData();\n      Object.keys(payload).forEach(k => { if(payload[k] !== undefined) data.append(k, payload[k]) });\n      if(formData.photoFile) data.append('photo', formData.photoFile);\n      await axios.put(`http://localhost:5000/api/students/${selectedStudent.id}`, data, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } });" },
    { search: "{student.grade} – Section {student.section}", replace: "{student.grade}" },
    { search: "['Grade & Section', `${selectedStudent?.grade} – ${selectedStudent?.section}`]", replace: "['Grade', selectedStudent?.grade]" },
    // Add photo upload to modal
    { search: "<label className=\"block text-sm text-gray-700 mb-1\">Admission Number</label>", replace: "<label className=\"block text-sm text-gray-700 mb-1\">Student Photo</label>\n                <input type=\"file\" accept=\"image/*\" onChange={e => setFormData({...formData, photoFile: e.target.files[0]})} className=\"w-full px-3 py-2 border border-gray-300 rounded-lg text-sm\" />\n              </div>\n              <div>\n                <label className=\"block text-sm text-gray-700 mb-1\">Admission Number</label>" }
]);

// 2. RegistrationScreen.jsx
replaceInFile(path.join(dir, 'RegistrationScreen.jsx'), [
    { search: "section: dbStudent.section_code || '',", replace: "" },
    { search: "`${c.grade_name} - ${c.section_name}`", replace: "c.grade_name" },
    { search: "section: student.section,", replace: "" },
    { search: "const sectionPart = formData.classSelection ? formData.classSelection.split(' - ')[1] : 'A';\n      const sectionCode = sectionPart ? sectionPart.replace('Section ', '') : 'A';", replace: "" },
    { search: "section: sectionPart,", replace: "" },
    { search: "await axios.post('http://localhost:5000/api/students', payload, { headers: { Authorization: `Bearer ${token}` } });", replace: "const data = new FormData();\n      Object.keys(payload).forEach(k => { if(payload[k] !== undefined) data.append(k, payload[k]) });\n      if(formData.photoFile) data.append('photo', formData.photoFile);\n      await axios.post('http://localhost:5000/api/students', data, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } });" },
    { search: "await axios.put(`http://localhost:5000/api/students/${studentId}`, payload, { headers: { Authorization: `Bearer ${token}` } });", replace: "const data = new FormData();\n      Object.keys(payload).forEach(k => { if(payload[k] !== undefined) data.append(k, payload[k]) });\n      if(formData.photoFile) data.append('photo', formData.photoFile);\n      await axios.put(`http://localhost:5000/api/students/${studentId}`, data, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } });" },
    { search: "<label className=\"block text-sm text-gray-700 font-medium mb-1\">Class/Grade*</label>", replace: "<label className=\"block text-sm text-gray-700 font-medium mb-1\">Student Photo</label>\n              <input type=\"file\" accept=\"image/*\" onChange={e => setFormData({...formData, photoFile: e.target.files[0]})} className=\"w-full px-3 py-2 border-2 border-gray-300 rounded-lg\" />\n            </div>\n            <div>\n              <label className=\"block text-sm text-gray-700 font-medium mb-1\">Class/Grade*</label>" }
]);

// 3. DailyAttendance.jsx
replaceInFile(path.join(dir, 'DailyAttendance.jsx'), [
    { search: "className: `${dbStudent.grade_name} - ${dbStudent.section_name}`,", replace: "className: dbStudent.grade_name," },
    { search: "`${c.grade_name} - ${c.section_name}`", replace: "c.grade_name" }
]);

// 4. ExamResults.jsx
replaceInFile(path.join(dir, 'ExamResults.jsx'), [
    { search: "`${c.grade_name} - ${c.section_name}`", replace: "c.grade_name" },
    { search: "const studentClass = `${s.grade_name} - ${s.section_code || s.section_name || 'A'}`;", replace: "const studentClass = s.grade_name;" }
]);

// 5. Syllabus.jsx (Remove the section inputs entirely)
replaceInFile(path.join(dir, 'Syllabus.jsx'), [
    { search: "sectionValue, onSectionChange,", replace: "" },
    { search: "{showSectionInput && (\n            <div className=\"mb-4\">\n              <label className=\"block text-sm text-gray-700 mb-2\">Section Name (Optional)</label>\n              <input type=\"text\" placeholder=\"e.g. Section B\" value={sectionValue} onChange={(e) => onSectionChange(e.target.value)} className=\"w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-red-600 focus:outline-none text-sm\" />\n              <p className=\"text-xs text-gray-500 mt-1\">Leave blank to default to Section A.</p>\n            </div>\n          )}", replace: "" },
    { search: "sectionValue: ''", replace: "" },
    { search: "sectionValue: v", replace: "" },
    { search: "showSectionInput={dialog.type === 'addGrade'}", replace: "" },
    { search: "sectionName: sectionValue", replace: "" }
]);

console.log("All frontend refactors finished.");

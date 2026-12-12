const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src', 'Components', 'ExamResults.jsx');
let code = fs.readFileSync(targetPath, 'utf8');

// 1. Add fetching of photos to handleViewResults
const handleViewResultsCode = `
  const handleViewResults = async (exam) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      // Fetch students to get photo_url and attendance if needed
      const studentRes = await axios.get('http://localhost:5000/api/students', {
        headers: { Authorization: \`Bearer \${token}\` }
      }).catch(() => ({ data: [] }));
      
      const studentsMap = {};
      studentRes.data.forEach(s => {
        studentsMap[s.id || s.studentId] = s;
      });

      // Augment results with photo
      exam.results.forEach(r => {
        if (studentsMap[r.studentId]) {
          r.photoUrl = studentsMap[r.studentId].photo_url;
        }
      });
      
      // Compute positions
      const resultsWithTotals = exam.results.map(r => ({ ...r, calc: calcGrade(r) }));
      resultsWithTotals.sort((a, b) => {
        if (a.calc.total === '-' && b.calc.total !== '-') return 1;
        if (b.calc.total === '-' && a.calc.total !== '-') return -1;
        return b.calc.total - a.calc.total;
      });
      
      let currentRank = 1;
      for (let i = 0; i < resultsWithTotals.length; i++) {
        if (i > 0 && resultsWithTotals[i].calc.total < resultsWithTotals[i-1].calc.total) {
          currentRank = i + 1;
        }
        resultsWithTotals[i].position = resultsWithTotals[i].calc.total === '-' ? '-' : currentRank;
      }

      setExamName(exam.name);
      setSelectedClass(exam.grade);
      
      // Set the augmented and sorted results
      setStudentResults(resultsWithTotals);
      setLastSavedResults(JSON.parse(JSON.stringify(resultsWithTotals)));
      
      setIsNewExam(false);
      setViewMode('entry');
      setSelectedStudents(new Set());
    } finally {
      setIsLoading(false);
    }
  };
`;

// Replace handleViewResults
code = code.replace(/const handleViewResults = \(exam\) => {[^}]*setStudentResults\([^}]*\n    setSelectedStudents\(new Set\(\)\);\n  };/, handleViewResultsCode.trim());

// 2. Also augment results when creating new exam
code = code.replace(
  "const newResults = rosterData.map((s) => ({",
  "const newResults = rosterData.map((s) => ({\n        photoUrl: s.photo_url,"
);

// 3. Update renderReportCardContent
const newReportCard = `
  const renderReportCardContent = (student) => {
    const { total, percentage, grade } = calcGrade(student);
    const absoluteMax = currentSubjects.reduce((acc, sub) => acc + sub.maxMarks, 0);

    const getPositionSuffix = (pos) => {
      if (pos === '-') return '';
      if (pos === 1) return '1st';
      if (pos === 2) return '2nd';
      if (pos === 3) return '3rd';
      return pos + 'th';
    };

    return (
      <div className="space-y-6 py-4 px-2 print:text-black bg-white">
        {/* Header with Logo and Photo */}
        <div className="flex justify-between items-start border-b-4 border-red-700 pb-6">
          <div className="flex items-center gap-4">
            <div className="size-20 bg-red-700 text-white flex items-center justify-center font-bold text-2xl rounded-lg shadow-sm">
              TBH
            </div>
            <div>
              <h2 className="text-3xl font-extrabold text-black uppercase tracking-wide">The Basees House</h2>
              <p className="text-sm text-gray-500 uppercase tracking-widest font-semibold mt-1">Official Report Card</p>
            </div>
          </div>
          
          {/* Student Image */}
          <div className="size-28 border-4 border-gray-200 rounded-md overflow-hidden bg-gray-50 flex items-center justify-center shrink-0">
            {student.photoUrl ? (
              <img src={\`http://localhost:5000\${student.photoUrl}\`} alt="Student" className="w-full h-full object-cover" />
            ) : (
              <span className="text-gray-400 text-sm">No Photo</span>
            )}
          </div>
        </div>

        {/* Student Info */}
        <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
          <div><p className="text-sm text-gray-500 uppercase text-xs font-bold">Student Name</p><p className="text-lg font-bold text-black">{student.studentName}</p></div>
          <div><p className="text-sm text-gray-500 uppercase text-xs font-bold">Class & Section</p><p className="text-lg font-bold text-black">{selectedClass}</p></div>
          <div><p className="text-sm text-gray-500 uppercase text-xs font-bold">GR Number</p><p className="text-md font-medium text-black">{student.grNumber}</p></div>
          <div><p className="text-sm text-gray-500 uppercase text-xs font-bold">Examination</p><p className="text-md font-medium text-black">{examName}</p></div>
        </div>

        {/* Grades Table */}
        <div className="border-2 border-gray-800 rounded-lg overflow-hidden mt-6">
          <table className="w-full">
            <thead className="bg-gray-800 text-white">
              <tr>
                {['Subject', 'Max Marks', 'Marks Obtained', 'Percentage'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-sm font-semibold uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {Object.entries(student.subjects).map(([name, marks]) => (
                <tr key={name}>
                  <td className="px-4 py-3 text-sm font-semibold text-black">{name}</td>
                  <td className="px-4 py-3 text-center text-sm text-gray-600">{marks.total}</td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-black">{marks.obtained ?? '-'}</td>
                  <td className="px-4 py-3 text-center text-sm text-gray-600">
                    {marks.obtained !== null ? \`\${((marks.obtained / marks.total) * 100).toFixed(1)}%\` : '-'}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-100 font-bold border-t-4 border-gray-800">
                <td className="px-4 py-4 text-sm text-black uppercase">Grand Total</td>
                <td className="px-4 py-4 text-center text-sm text-black">{absoluteMax}</td>
                <td className="px-4 py-4 text-center text-sm text-black text-lg">{total}</td>
                <td className="px-4 py-4 text-center text-sm text-black">
                  {percentage !== '-' ? \`\${percentage}%\` : '-'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Results Summary & Position */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className="p-4 bg-gray-50 border-2 border-gray-200 rounded-lg text-center">
            <p className="text-xs text-gray-500 uppercase font-bold mb-1">Percentage</p>
            <p className="text-2xl font-black text-black">{percentage !== '-' ? \`\${percentage}%\` : '-'}</p>
          </div>
          <div className="p-4 bg-gray-50 border-2 border-gray-200 rounded-lg text-center">
            <p className="text-xs text-gray-500 uppercase font-bold mb-1">Overall Grade</p>
            <p className="text-2xl font-black text-black">{grade}</p>
          </div>
          <div className="p-4 bg-red-50 border-2 border-red-200 rounded-lg text-center">
            <p className="text-xs text-red-700 uppercase font-bold mb-1">Class Position</p>
            <p className="text-2xl font-black text-red-700">{getPositionSuffix(student.position || '-')}</p>
          </div>
        </div>

        {/* Remarks & Signatures */}
        <div className="mt-8 pt-6 border-t-2 border-gray-200">
          <div className="flex justify-between items-end h-32">
            <div className="w-1/3 text-center">
              <div className="border-b-2 border-black w-3/4 mx-auto mb-2"></div>
              <p className="text-sm font-bold text-gray-700 uppercase">Class Teacher</p>
            </div>
            <div className="w-1/3 text-center">
              <div className="border-b-2 border-black w-3/4 mx-auto mb-2"></div>
              <p className="text-sm font-bold text-gray-700 uppercase">Principal</p>
            </div>
          </div>
        </div>
      </div>
    );
  };
`;

code = code.replace(/const renderReportCardContent = \(student\) => {[\s\S]*?    \);\n  };/, newReportCard.trim());


// 4. Also display position in the main table list (replace one of the columns or add it)
code = code.replace(
  '<th className="px-4 py-3 text-center text-sm bg-gray-800">Total</th>',
  '<th className="px-4 py-3 text-center text-sm bg-gray-800">Total</th>\n                  <th className="px-4 py-3 text-center text-sm bg-gray-800">Position</th>'
);

code = code.replace(
  '<td className="px-4 py-3 text-center text-sm text-black bg-gray-50">{total}</td>',
  '<td className="px-4 py-3 text-center text-sm text-black bg-gray-50">{total}</td>\n                        <td className="px-4 py-3 text-center text-sm font-bold text-red-700 bg-red-50">{result.position ? (result.position + (result.position===1?"st":result.position===2?"nd":result.position===3?"rd":"th")) : "-"}</td>'
);

fs.writeFileSync(targetPath, code, 'utf8');
console.log("Report Card updated successfully!");

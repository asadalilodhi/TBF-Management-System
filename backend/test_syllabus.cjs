const { Pool } = require('pg');
const pool = new Pool({
  user: 'admin',
  host: 'localhost',
  database: 'tbf_system',
  password: 'adminpass1234',
  port: 5432,
});

async function run() {
  const gradesRes = await pool.query(`SELECT g.id, '' as section_name, g.name as grade_name FROM grades g ORDER BY g.display_order ASC`);
  const coursesRes = await pool.query('SELECT * FROM courses ORDER BY display_order ASC');
  const chaptersRes = await pool.query('SELECT * FROM chapters ORDER BY display_order ASC');
  
  const chaptersByCourse = {};
  chaptersRes.rows.forEach(c => {
    if (!chaptersByCourse[c.course_id]) chaptersByCourse[c.course_id] = [];
    chaptersByCourse[c.course_id].push({
      id: c.id,
      name: c.name,
      topics: []
    });
  });

  const coursesByGrade = {};
  coursesRes.rows.forEach(c => {
    if (!coursesByGrade[c.grade_id]) coursesByGrade[c.grade_id] = [];
    coursesByGrade[c.grade_id].push({
      id: c.id,
      name: c.name,
      maxMarks: c.max_marks,
      chapters: chaptersByCourse[c.id] || []
    });
  });

  const finalSyllabus = gradesRes.rows.map(s => {
    return {
      id: s.id,
      name: s.grade_name,
      courses: coursesByGrade[s.id] || []
    };
  });

  console.log(JSON.stringify(finalSyllabus, null, 2));
  process.exit(0);
}
run().catch(console.error);

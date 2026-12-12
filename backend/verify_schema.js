const pool = require('./db');

async function checkSchema() {
  try {
    const result = await pool.query(`
      SELECT table_name, column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name IN ('students', 'attendance', 'report_cards', 'syllabus_progress', 'student_enrollment_history', 'attendance_summary')
      AND column_name LIKE '%section%';
    `);
    
    console.log("=== COLUMNS RELATED TO SECTIONS ===");
    console.table(result.rows);

    const fkResult = await pool.query(`
      SELECT
          tc.table_name, 
          kcu.column_name, 
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name,
          tc.constraint_name
      FROM 
          information_schema.table_constraints AS tc 
          JOIN information_schema.key_column_usage AS kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
          JOIN information_schema.constraint_column_usage AS ccu
            ON ccu.constraint_name = tc.constraint_name
            AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' 
        AND ccu.table_name = 'sections';
    `);

    console.log("\n=== FOREIGN KEYS POINTING TO SECTIONS TABLE ===");
    console.table(fkResult.rows);

  } catch (err) {
    console.error("Error querying schema:", err);
  } finally {
    pool.end();
  }
}

checkSchema();

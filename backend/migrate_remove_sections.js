const pool = require('./db');

async function migrate() {
  console.log("Starting safe migration to remove sections...");
  try {
    await pool.query(`
      BEGIN;

      -- Drop dependent views first
      DROP VIEW IF EXISTS vw_student_details CASCADE;
      DROP VIEW IF EXISTS vw_current_attendance_stats CASCADE;

      -- Drop foreign keys
      ALTER TABLE students DROP CONSTRAINT IF EXISTS students_current_section_id_fkey;
      ALTER TABLE student_enrollment_history DROP CONSTRAINT IF EXISTS student_enrollment_history_section_id_fkey;
      ALTER TABLE syllabus_progress DROP CONSTRAINT IF EXISTS syllabus_progress_section_id_fkey;
      ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_section_id_fkey;
      ALTER TABLE attendance_summary DROP CONSTRAINT IF EXISTS attendance_summary_section_id_fkey;
      ALTER TABLE report_cards DROP CONSTRAINT IF EXISTS report_cards_section_id_fkey;
      ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_section_id_fkey;

      -- Drop columns
      ALTER TABLE students DROP COLUMN IF EXISTS current_section_id;
      ALTER TABLE student_enrollment_history DROP COLUMN IF EXISTS section_id;
      ALTER TABLE syllabus_progress DROP COLUMN IF EXISTS section_id;
      ALTER TABLE attendance DROP COLUMN IF EXISTS section_id;
      ALTER TABLE attendance_summary DROP COLUMN IF EXISTS section_id;
      ALTER TABLE report_cards DROP COLUMN IF EXISTS section_id;
      ALTER TABLE courses DROP COLUMN IF EXISTS section_id;

      -- Drop the table
      DROP TABLE IF EXISTS sections CASCADE;

      -- Recreate Views without sections
      CREATE OR REPLACE VIEW vw_student_details AS
      SELECT 
          s.*,
          g.name as grade_name,
          g.code as grade_code,
          c.name as campus_name,
          c.code as campus_code,
          EXTRACT(YEAR FROM AGE(s.date_of_birth)) as age
      FROM students s
      LEFT JOIN grades g ON s.current_grade_id = g.id
      LEFT JOIN campuses c ON s.campus_id = c.id;

      CREATE OR REPLACE VIEW vw_current_attendance_stats AS
      SELECT 
          s.campus_id,
          s.current_grade_id,
          a.attendance_date,
          COUNT(*) as total_students,
          SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
          SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
          SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
          ROUND(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END)::DECIMAL / COUNT(*) * 100, 2) as attendance_percentage
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      GROUP BY s.campus_id, s.current_grade_id, a.attendance_date;

      COMMIT;
    `);
    
    console.log("Migration completed successfully! Sections have been surgically removed.");

  } catch (err) {
    await pool.query('ROLLBACK;');
    console.error("Migration failed, rolling back. Error:", err);
  } finally {
    pool.end();
  }
}

migrate();

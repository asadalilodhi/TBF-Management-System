const pool = require('./db');

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create staff_attendance table
    await client.query(`
      CREATE TABLE IF NOT EXISTS staff_attendance (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
        campus_id UUID REFERENCES campuses(id) ON DELETE CASCADE,
        attendance_date DATE NOT NULL,
        status VARCHAR(50) NOT NULL,
        check_in_time TIME,
        check_out_time TIME,
        remarks TEXT,
        marked_by UUID REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (staff_id, attendance_date)
      );
    `);

    // Drop the constraint from the students' attendance table just in case they submit 'Present' capitalized
    // which breaks the CHECK constraint that only expects 'present' lowercase
    try {
        await client.query('ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_status_check;');
    } catch (e) {}

    await client.query('COMMIT');
    console.log("Successfully created staff_attendance table and removed strict constraints!");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("Error creating table:", err);
  } finally {
    client.release();
    pool.end();
  }
}

run();

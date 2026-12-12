const pool = require('./db');

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    console.log("Dropping staff_attendance_status_check constraint...");
    await client.query('ALTER TABLE staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_status_check;');
    
    // Let's also make sure we drop the one on attendance just in case
    console.log("Dropping attendance_status_check constraint...");
    await client.query('ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_status_check;');

    await client.query('COMMIT');
    console.log("Successfully dropped check constraints!");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("Error dropping constraints:", err);
  } finally {
    client.release();
    pool.end();
  }
}

run();

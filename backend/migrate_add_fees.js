const pool = require('./db');

async function migrate() {
  console.log("Starting safe migration to add fees and photo_url...");
  try {
    await pool.query(`
      BEGIN;

      -- Add photo_url to students if it doesn't exist
      ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;

      -- Create student_fees table
      CREATE TABLE IF NOT EXISTS student_fees (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          student_id UUID REFERENCES students(id) ON DELETE CASCADE,
          fee_month DATE NOT NULL,
          status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('paid', 'unpaid', 'late')),
          payment_date TIMESTAMP,
          marked_by UUID REFERENCES users(id),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(student_id, fee_month)
      );

      COMMIT;
    `);
    
    console.log("Migration completed successfully! Fees table and photo_url added.");

  } catch (err) {
    await pool.query('ROLLBACK;');
    console.error("Migration failed, rolling back. Error:", err);
  } finally {
    pool.end();
  }
}

migrate();

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function resetPassword() {
  try {
    const email = 'asadalilodhi09@gmail.com';
    const newPassword = 'password123';
    const passwordHash = await bcrypt.hash(newPassword, 10);
    
    const result = await pool.query(
      'UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id, full_name, email',
      [passwordHash, email]
    );

    if (result.rows.length > 0) {
      console.log('Password reset successfully!');
      console.log('User:', result.rows[0]);
      console.log('New Password:', newPassword);
    } else {
      console.log('User not found.');
    }
  } catch (err) {
    console.error('Error resetting password:', err);
  } finally {
    await pool.end();
  }
}

resetPassword();

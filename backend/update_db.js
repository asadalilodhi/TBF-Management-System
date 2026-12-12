const { Client } = require('pg');

const connectionString = 'postgresql://postgres.fjtnecrxovqlrqsynyns:tbfmiskhidmat@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';

const client = new Client({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function updateDb() {
  try {
    await client.connect();
    console.log('Connected to DB');

    // 1. Add class and results_json to exams
    console.log('Altering exams table...');
    await client.query(`ALTER TABLE exams ADD COLUMN IF NOT EXISTS class VARCHAR(100);`);
    await client.query(`ALTER TABLE exams ADD COLUMN IF NOT EXISTS results_json JSONB DEFAULT '[]'::jsonb;`);
    
    console.log('Database schema updated successfully!');
  } catch (err) {
    console.error('Error updating DB:', err);
  } finally {
    await client.end();
  }
}

updateDb();

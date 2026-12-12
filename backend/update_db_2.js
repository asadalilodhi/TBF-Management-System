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

    // Add syllabus_json to grades
    console.log('Altering grades table...');
    await client.query(`ALTER TABLE grades ADD COLUMN IF NOT EXISTS syllabus_json JSONB DEFAULT '[]'::jsonb;`);
    
    console.log('Database schema updated successfully!');
  } catch (err) {
    console.error('Error updating DB:', err);
  } finally {
    await client.end();
  }
}

updateDb();

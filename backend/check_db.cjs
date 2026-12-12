const { Client } = require('pg');

const client = new Client({
  user: 'admin',
  host: 'localhost',
  database: 'tbf_system',
  password: 'adminpass1234',
  port: 5432,
});

async function checkData() {
  try {
    await client.connect();
    
    // Check users
    const users = await client.query('SELECT role, COUNT(*) FROM users GROUP BY role');
    console.log('USERS:', users.rows);

    // Check students
    const students = await client.query('SELECT COUNT(*) FROM students');
    console.log('STUDENTS:', students.rows[0].count);

    // Check campuses
    const campuses = await client.query('SELECT COUNT(*) FROM campuses');
    console.log('CAMPUSES:', campuses.rows[0].count);

  } catch (err) {
    console.error('Error connecting or querying', err);
  } finally {
    await client.end();
  }
}

checkData();

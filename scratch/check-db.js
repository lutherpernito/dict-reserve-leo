const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function check() {
  const connection = await mysql.createConnection({
    host: process.env.DATABASE_HOST,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });

  try {
    console.log('--- STAFF TABLE COLUMNS ---');
    const [staffCols] = await connection.query('DESCRIBE staff');
    console.log(staffCols);

    console.log('--- ACCOUNTS TABLE COLUMNS ---');
    const [accountsCols] = await connection.query('DESCRIBE accounts');
    console.log(accountsCols);
  } catch (err) {
    console.error('Error querying DB:', err.message);
  } finally {
    await connection.end();
  }
}

check();

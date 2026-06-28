const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function testConn() {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DATABASE_HOST || 'localhost',
      user: process.env.DATABASE_USER || 'root',
      password: process.env.DATABASE_PASSWORD || '',
      database: process.env.DATABASE_NAME || 'dict_starlink_db',
    });
    console.log('Successfully connected!');
    const [rows] = await conn.query('SHOW TABLES');
    console.log('Tables:', rows);
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

testConn();

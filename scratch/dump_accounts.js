const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function dump() {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DATABASE_HOST || 'localhost',
      user: process.env.DATABASE_USER || 'root',
      password: process.env.DATABASE_PASSWORD || '',
      database: process.env.DATABASE_NAME || 'dict_starlink_db',
    });
    const [rows] = await conn.query('SELECT * FROM accounts');
    console.log('Accounts:', rows);
    await conn.end();
  } catch (err) {
    console.error(err);
  }
}

dump();

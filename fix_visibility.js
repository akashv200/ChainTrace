const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });

const pool = new Pool({ connectionString: process.env.PG_URL });

async function run() {
  try {
    const res = await pool.query("UPDATE products SET visibility = 'b2b' WHERE visibility IS NULL OR visibility = 'private'");
    console.log('Updated rows:', res.rowCount);
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

run();

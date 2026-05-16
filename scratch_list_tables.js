import pg from 'pg';

const pool = new pg.Pool({
  connectionString: "postgresql://postgres:AkAkAk007@127.0.0.1:5432/chaintrace"
});

async function run() {
  const result = await pool.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
  `);
  console.log("Tables:");
  result.rows.forEach(r => console.log(r.table_name));
  process.exit(0);
}
run();

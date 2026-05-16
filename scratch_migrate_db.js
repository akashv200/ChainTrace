import pg from 'pg';

const pool = new pg.Pool({
  connectionString: "postgresql://postgres:AkAkAk007@127.0.0.1:5432/chaintrace"
});

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    console.log("Dropping tables...");
    await client.query('DROP TABLE IF EXISTS negotiation_logs CASCADE');
    await client.query('DROP TABLE IF EXISTS partnership_requests CASCADE');
    await client.query('DROP TABLE IF EXISTS supply_chain_networks CASCADE');
    await client.query('DROP TABLE IF EXISTS po_line_items CASCADE');
    await client.query('DROP TABLE IF EXISTS so_line_items CASCADE');
    await client.query('DROP TABLE IF EXISTS shipment_legs CASCADE');
    
    console.log("Adding JSONB columns...");
    await client.query("ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS line_items JSONB NOT NULL DEFAULT '[]'::jsonb");
    await client.query("ALTER TABLE sales_orders ADD COLUMN IF NOT EXISTS line_items JSONB NOT NULL DEFAULT '[]'::jsonb");
    await client.query("ALTER TABLE shipments ADD COLUMN IF NOT EXISTS route_legs JSONB NOT NULL DEFAULT '[]'::jsonb");
    
    await client.query('COMMIT');
    console.log("Migration successful!");
  } catch (e) {
    await client.query('ROLLBACK');
    console.error("Migration failed:", e);
  } finally {
    client.release();
    pool.end();
  }
}

migrate();

import fs from 'fs';

let content = fs.readFileSync('server/src/config/postgres.ts', 'utf8');

// 1. Replace po_line_items
content = content.replace(
  /      created_by TEXT NOT NULL REFERENCES users\(id\),[\s\S]*?\/\/ 13\. sales_orders — Customer sales orders/m,
  "      line_items JSONB NOT NULL DEFAULT '[]'::jsonb,\n      created_by TEXT NOT NULL REFERENCES users(id),\n      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      CONSTRAINT po_status_check CHECK (\n        status IN ('draft', 'submitted', 'accepted', 'shipped', 'delivered', 'cancelled', 'returned')\n      )\n    );\n  `);\n\n  // 12. sales_orders — Customer sales orders"
);

// 2. Replace so_line_items
content = content.replace(
  /      created_by TEXT REFERENCES users\(id\),[\s\S]*?\/\/ 15\. shipments — Shipment tracking/m,
  "      line_items JSONB NOT NULL DEFAULT '[]'::jsonb,\n      created_by TEXT REFERENCES users(id),\n      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      CONSTRAINT so_status_check CHECK (\n        status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded')\n      )\n    );\n  `);\n\n  // 13. shipments — Shipment tracking"
);

// 3. Replace shipment_legs
content = content.replace(
  /      route_summary TEXT,[\s\S]*?\/\/ ============================================================\n  \/\/ TIER 3: PRODUCTION & INVENTORY/m,
  "      route_summary TEXT,\n      route_legs JSONB NOT NULL DEFAULT '[]'::jsonb,\n      cold_chain_enabled BOOLEAN NOT NULL DEFAULT FALSE,\n      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,\n      created_by TEXT REFERENCES users(id),\n      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n      CONSTRAINT shipments_order_type_check CHECK (\n        order_type IN ('purchase_order', 'sales_order', 'transfer', 'return')\n      ),\n      CONSTRAINT shipments_status_check CHECK (\n        current_status IN ('planned', 'packed', 'in_transit', 'delivered', 'delayed', 'cancelled')\n      )\n    );\n  `);\n\n  // ============================================================\n  // TIER 3: PRODUCTION & INVENTORY"
);

// Write back
fs.writeFileSync('server/src/config/postgres.ts', content);
console.log("Replaced table definitions.");

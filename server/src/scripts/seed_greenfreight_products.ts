import bcrypt from "bcryptjs";
import { ensurePostgresSchema, pgPool } from "../config/postgres.js";

const companies = {
  producer: {
    id: "agro-prod",
    companyCode: "AGRO-PROD",
    companyName: "OrganicFarms Ltd",
    domain: "agriculture"
  },
  distributor: {
    id: "agro-dist",
    companyCode: "AGRO-DIST",
    companyName: "GreenFreight Logistics",
    domain: "agriculture"
  },
  retailer: {
    id: "agro-retail",
    companyCode: "AGRO-RETAIL",
    companyName: "FreshMarket Grocers",
    domain: "agriculture"
  }
} as const;

async function upsertCompany(company: { id: string; companyCode: string; companyName: string; domain: string }) {
  await pgPool.query(
    `
      INSERT INTO companies (id, company_code, company_name, domain, status)
      VALUES ($1, $2, $3, $4, 'active')
      ON CONFLICT (id) DO UPDATE SET
        company_code = EXCLUDED.company_code,
        company_name = EXCLUDED.company_name,
        domain = EXCLUDED.domain,
        status = 'active'
    `,
    [company.id, company.companyCode, company.companyName, company.domain]
  );
}

async function upsertUser(user: { id: string; name: string; email: string; role: string; org: string | null }) {
  const passwordHash = await bcrypt.hash("Password123!", 10);
  const { rows } = await pgPool.query<{ id: string }>(
    `
      INSERT INTO users (id, organization_id, name, email, password_hash, role, is_active, is_email_verified)
      VALUES ($1, $2, $3, $4, $5, $6, true, true)
      ON CONFLICT (email) DO UPDATE SET
        organization_id = EXCLUDED.organization_id,
        name = EXCLUDED.name,
        role = EXCLUDED.role
      RETURNING id
    `,
    [user.id, user.org, user.name, user.email, passwordHash, user.role]
  );

  return rows[0]?.id ?? user.id;
}

async function upsertProduct(input: {
  id: string;
  productId: string;
  companyId: string;
  registeredBy: string;
  domain: "agriculture" | "pharmaceutical" | "food" | "ecommerce" | "warehouse";
  productName: string;
  category: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  originLocation: string;
  visibility: "private" | "b2b" | "public";
  status: "active" | "warning" | "critical" | "recalled" | "expired" | "verified" | "flagged";
  domainMetadata: Record<string, unknown>;
  certifications: string[];
}) {
  await pgPool.query(
    `
      INSERT INTO products (
        id, product_id, company_id, registered_by, organization_id, recorded_by, on_chain_id,
        domain, product_name, category, batch_number, quantity, unit, origin_location,
        visibility, status, domain_metadata, certifications, metadata
      )
      VALUES (
        $1, $2, $3, $4, $3, $4, $5,
        $6, $7, $8, $9, $10, $11, $12,
        $13, $14, $15::jsonb, $16::text[], $17::jsonb
      )
      ON CONFLICT (product_id) DO UPDATE SET
        company_id = EXCLUDED.company_id,
        registered_by = EXCLUDED.registered_by,
        organization_id = EXCLUDED.organization_id,
        recorded_by = EXCLUDED.recorded_by,
        on_chain_id = EXCLUDED.on_chain_id,
        domain = EXCLUDED.domain,
        product_name = EXCLUDED.product_name,
        category = EXCLUDED.category,
        batch_number = EXCLUDED.batch_number,
        quantity = EXCLUDED.quantity,
        unit = EXCLUDED.unit,
        origin_location = EXCLUDED.origin_location,
        visibility = EXCLUDED.visibility,
        status = EXCLUDED.status,
        domain_metadata = EXCLUDED.domain_metadata,
        certifications = EXCLUDED.certifications,
        metadata = EXCLUDED.metadata,
        updated_at = NOW()
    `,
    [
      input.id,
      input.productId,
      input.companyId,
      input.registeredBy,
      `0x${input.productId.replace(/[^a-zA-Z0-9]/g, "").slice(-18)}`,
      input.domain,
      input.productName,
      input.category,
      input.batchNumber,
      input.quantity,
      input.unit,
      input.originLocation,
      input.visibility,
      input.status,
      JSON.stringify(input.domainMetadata),
      input.certifications,
      JSON.stringify({
        source: "seed_greenfreight_products",
        assigned_distributor: "dist@greenfreight.io"
      })
    ]
  );
}

async function upsertShipment(input: {
  id: string;
  shipmentCode: string;
  sourceCompanyId: string;
  destinationCompanyId: string;
  distributorCompanyId: string;
  productId: string;
  productName: string;
  productQuantity: number;
  pickupLocation: string;
  deliveryLocation: string;
  routeSummary: string;
  carrierName: string;
  trackingNumber: string;
  createdBy: string;
}) {
  await pgPool.query(
    `
      INSERT INTO shipments (
        id, shipment_code, order_type, source_company_id, destination_company_id, distributor_company_id,
        product_id, product_name, product_quantity, current_status, carrier_name, tracking_number,
        pickup_location, delivery_location, route_summary, metadata, created_by
      )
      VALUES (
        $1, $2, 'transfer', $3, $4, $5,
        $6, $7, $8, 'planned', $9, $10,
        $11, $12, $13, $14::jsonb, $15
      )
      ON CONFLICT (shipment_code) DO UPDATE SET
        source_company_id = EXCLUDED.source_company_id,
        destination_company_id = EXCLUDED.destination_company_id,
        distributor_company_id = EXCLUDED.distributor_company_id,
        product_id = EXCLUDED.product_id,
        product_name = EXCLUDED.product_name,
        product_quantity = EXCLUDED.product_quantity,
        current_status = 'planned',
        carrier_name = EXCLUDED.carrier_name,
        tracking_number = EXCLUDED.tracking_number,
        pickup_location = EXCLUDED.pickup_location,
        delivery_location = EXCLUDED.delivery_location,
        route_summary = EXCLUDED.route_summary,
        metadata = EXCLUDED.metadata,
        created_by = EXCLUDED.created_by,
        updated_at = NOW()
    `,
    [
      input.id,
      input.shipmentCode,
      input.sourceCompanyId,
      input.destinationCompanyId,
      input.distributorCompanyId,
      input.productId,
      input.productName,
      input.productQuantity,
      input.carrierName,
      input.trackingNumber,
      input.pickupLocation,
      input.deliveryLocation,
      input.routeSummary,
      JSON.stringify({
        source: "seed_greenfreight_products",
        distributor_email: "dist@greenfreight.io"
      }),
      input.createdBy
    ]
  );
}

async function main() {
  console.log("[seed-greenfreight] Starting product assignment seed...");
  await ensurePostgresSchema();

  await Promise.all([
    upsertCompany(companies.producer),
    upsertCompany(companies.distributor),
    upsertCompany(companies.retailer)
  ]);

  const producerAdminId = await upsertUser({
    id: "seed-greenfreight-admin",
    name: "Farm Manager",
    email: "admin@organicfarms.io",
    role: "org_admin",
    org: companies.producer.id
  });

  const producerId = await upsertUser({
    id: "seed-greenfreight-producer",
    name: "Field Producer",
    email: "producer@organicfarms.io",
    role: "producer",
    org: companies.producer.id
  });

  const distributorId = await upsertUser({
    id: "seed-greenfreight-distributor",
    name: "Agro Transporter",
    email: "dist@greenfreight.io",
    role: "distributor",
    org: companies.distributor.id
  });

  const retailerId = await upsertUser({
    id: "seed-greenfreight-retailer",
    name: "Market Vendor",
    email: "retail@freshmarket.io",
    role: "retailer",
    org: companies.retailer.id
  });

  const products = [
    {
      id: "seed-gf-product-1",
      productId: "CT-AG-GF-101",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Organic Turmeric Powder",
      category: "Spice",
      batchNumber: "GF-AG-101",
      quantity: 1800,
      unit: "kg",
      originLocation: "OrganicFarms Cluster A",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { cultivar: "Lakadong", harvestWindow: "2026-Q2" },
      certifications: ["Organic", "ChainTrace Verified"]
    },
    {
      id: "seed-gf-product-2",
      productId: "CT-AG-GF-102",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Fresh Ginger Root",
      category: "Root Crop",
      batchNumber: "GF-AG-102",
      quantity: 2400,
      unit: "kg",
      originLocation: "OrganicFarms Cluster B",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { cultivar: "Local White", harvestWindow: "2026-Q2" },
      certifications: ["Good Agricultural Practice"]
    },
    {
      id: "seed-gf-product-3",
      productId: "CT-AG-GF-103",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Herbal Curry Leaf Pack",
      category: "Herb",
      batchNumber: "GF-AG-103",
      quantity: 950,
      unit: "bundles",
      originLocation: "OrganicFarms Cluster C",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { shelfLifeDays: 12, packaging: "moisture-sealed" },
      certifications: ["Farm Fresh"]
    },
    {
      id: "seed-gf-product-4",
      productId: "CT-AG-GF-104",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Cold-Pressed Coconut Oil",
      category: "Edible Oil",
      batchNumber: "GF-AG-104",
      quantity: 1100,
      unit: "liters",
      originLocation: "OrganicFarms Cluster D",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { extractionMethod: "cold-pressed", packSize: "1L" },
      certifications: ["Organic", "Non-GMO"]
    },
    {
      id: "seed-gf-product-5",
      productId: "CT-AG-GF-105",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Dehydrated Mango Slices",
      category: "Processed Fruit",
      batchNumber: "GF-AG-105",
      quantity: 650,
      unit: "boxes",
      originLocation: "OrganicFarms Cluster E",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { sugarAdded: false, packSize: "250g" },
      certifications: ["Sun-Dried", "ChainTrace Verified"]
    },
    {
      id: "seed-gf-product-6",
      productId: "CT-AG-GF-106",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Quinoa Grain Bulk Pack",
      category: "Cereal",
      batchNumber: "GF-AG-106",
      quantity: 2100,
      unit: "kg",
      originLocation: "OrganicFarms Cluster F",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { grainType: "white quinoa", moisture: "low" },
      certifications: ["Organic", "Gluten-Free"]
    },
    {
      id: "seed-gf-product-7",
      productId: "CT-AG-GF-107",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Botanical Tulsi Tea",
      category: "Herbal Beverage",
      batchNumber: "GF-AG-107",
      quantity: 780,
      unit: "cartons",
      originLocation: "OrganicFarms Cluster G",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { leafGrade: "premium", packSize: "20 bags" },
      certifications: ["Ayurvedic", "Farm Fresh"]
    },
    {
      id: "seed-gf-product-8",
      productId: "CT-AG-GF-108",
      companyId: companies.producer.id,
      registeredBy: producerId,
      domain: "agriculture" as const,
      productName: "Aged Jaggery Blocks",
      category: "Sweetener",
      batchNumber: "GF-AG-108",
      quantity: 1250,
      unit: "kg",
      originLocation: "OrganicFarms Cluster H",
      visibility: "b2b" as const,
      status: "active" as const,
      domainMetadata: { caneSource: "single-origin", packFormat: "blocks" },
      certifications: ["Organic", "Unrefined"]
    }
  ];

  for (const product of products) {
    await upsertProduct(product);
  }

  const shipments = [
    {
      id: "seed-gf-shipment-1",
      shipmentCode: "SHIP-GF-101",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-101",
      productName: "Organic Turmeric Powder",
      productQuantity: 1200,
      pickupLocation: "OrganicFarms Cluster A",
      deliveryLocation: "FreshMarket Central Depot",
      routeSummary: "OrganicFarms Cluster A -> GreenFreight Hub -> FreshMarket Central Depot",
      carrierName: "GreenFreight Express",
      trackingNumber: "GF-TRK-101",
      createdBy: producerAdminId
    },
    {
      id: "seed-gf-shipment-2",
      shipmentCode: "SHIP-GF-102",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-102",
      productName: "Fresh Ginger Root",
      productQuantity: 1600,
      pickupLocation: "OrganicFarms Cluster B",
      deliveryLocation: "FreshMarket North Dock",
      routeSummary: "OrganicFarms Cluster B -> GreenFreight Hub -> FreshMarket North Dock",
      carrierName: "GreenFreight Cold Van",
      trackingNumber: "GF-TRK-102",
      createdBy: producerAdminId
    },
    {
      id: "seed-gf-shipment-3",
      shipmentCode: "SHIP-GF-103",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-103",
      productName: "Herbal Curry Leaf Pack",
      productQuantity: 700,
      pickupLocation: "OrganicFarms Cluster C",
      deliveryLocation: "FreshMarket South Dock",
      routeSummary: "OrganicFarms Cluster C -> GreenFreight Hub -> FreshMarket South Dock",
      carrierName: "GreenFreight Rapid Line",
      trackingNumber: "GF-TRK-103",
      createdBy: distributorId
    },
    {
      id: "seed-gf-shipment-4",
      shipmentCode: "SHIP-GF-104",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-104",
      productName: "Cold-Pressed Coconut Oil",
      productQuantity: 800,
      pickupLocation: "OrganicFarms Cluster D",
      deliveryLocation: "FreshMarket Central Depot",
      routeSummary: "OrganicFarms Cluster D -> GreenFreight Hub -> FreshMarket Central Depot",
      carrierName: "GreenFreight Liquid Line",
      trackingNumber: "GF-TRK-104",
      createdBy: producerAdminId
    },
    {
      id: "seed-gf-shipment-5",
      shipmentCode: "SHIP-GF-105",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-105",
      productName: "Dehydrated Mango Slices",
      productQuantity: 420,
      pickupLocation: "OrganicFarms Cluster E",
      deliveryLocation: "FreshMarket North Dock",
      routeSummary: "OrganicFarms Cluster E -> GreenFreight Hub -> FreshMarket North Dock",
      carrierName: "GreenFreight Dry Cargo",
      trackingNumber: "GF-TRK-105",
      createdBy: producerAdminId
    },
    {
      id: "seed-gf-shipment-6",
      shipmentCode: "SHIP-GF-106",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-106",
      productName: "Quinoa Grain Bulk Pack",
      productQuantity: 1500,
      pickupLocation: "OrganicFarms Cluster F",
      deliveryLocation: "FreshMarket South Dock",
      routeSummary: "OrganicFarms Cluster F -> GreenFreight Hub -> FreshMarket South Dock",
      carrierName: "GreenFreight Bulk Carrier",
      trackingNumber: "GF-TRK-106",
      createdBy: producerAdminId
    },
    {
      id: "seed-gf-shipment-7",
      shipmentCode: "SHIP-GF-107",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-107",
      productName: "Botanical Tulsi Tea",
      productQuantity: 500,
      pickupLocation: "OrganicFarms Cluster G",
      deliveryLocation: "FreshMarket East Dock",
      routeSummary: "OrganicFarms Cluster G -> GreenFreight Hub -> FreshMarket East Dock",
      carrierName: "GreenFreight Express",
      trackingNumber: "GF-TRK-107",
      createdBy: distributorId
    },
    {
      id: "seed-gf-shipment-8",
      shipmentCode: "SHIP-GF-108",
      sourceCompanyId: companies.producer.id,
      destinationCompanyId: companies.retailer.id,
      distributorCompanyId: companies.distributor.id,
      productId: "CT-AG-GF-108",
      productName: "Aged Jaggery Blocks",
      productQuantity: 900,
      pickupLocation: "OrganicFarms Cluster H",
      deliveryLocation: "FreshMarket Central Depot",
      routeSummary: "OrganicFarms Cluster H -> GreenFreight Hub -> FreshMarket Central Depot",
      carrierName: "GreenFreight Rapid Line",
      trackingNumber: "GF-TRK-108",
      createdBy: producerAdminId
    }
  ];

  for (const shipment of shipments) {
    await upsertShipment(shipment);
  }

  console.log("[seed-greenfreight] Seeded products and assignments for dist@greenfreight.io:");
  for (const product of products) {
    console.log(`- ${product.productId} -> ${companies.distributor.companyName}`);
  }

  await pgPool.end();
}

main().catch(async (error) => {
  console.error("[seed-greenfreight] Failed", error);
  await pgPool.end().catch(() => undefined);
  process.exit(1);
});

import { pgPool } from "../config/postgres.js";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import logger from "../utils/logger.js";

async function seed() {
  logger.info("[seed] Starting Role-Based Account Seeding...");
  const passwordHash = await bcrypt.hash("Password123!", 10);

  const companies = [
    // Pharma Cluster
    { id: "pharma-prod", name: "PharmaTrace Labs", domain: "pharmaceutical", status: "active" },
    { id: "pharma-dist", name: "BioLogistics Express", domain: "pharmaceutical", status: "active" },
    { id: "pharma-retail", name: "City Pharmacy Corp", domain: "pharmaceutical", status: "active" },
    // Agro Cluster
    { id: "agro-prod", name: "OrganicFarms Ltd", domain: "agriculture", status: "active" },
    { id: "agro-dist", name: "GreenFreight Logistics", domain: "agriculture", status: "active" },
    { id: "agro-retail", name: "FreshMarket Grocers", domain: "agriculture", status: "active" },
    // Admin & Misc
    { id: "org-pending", name: "NewAge Logistics", domain: "warehouse", status: "pending_approval" }
  ];

  const users = [
    { id: randomUUID(), name: "Super Admin", email: "admin@chaintrace.io", role: "super_admin", org: null },
    
    // Pharma Cluster Users
    { id: randomUUID(), name: "Pharma Director", email: "admin@pharmatrace.io", role: "org_admin", org: "pharma-prod" },
    { id: randomUUID(), name: "Pharma Manufacturer", email: "producer@pharmatrace.io", role: "producer", org: "pharma-prod" },
    { id: randomUUID(), name: "Pharma Carrier", email: "dist@biologistics.io", role: "distributor", org: "pharma-dist" },
    { id: randomUUID(), name: "Pharma Pharmacist", email: "retail@citypharmacy.io", role: "retailer", org: "pharma-retail" },

    // Agro Cluster Users
    { id: randomUUID(), name: "Farm Manager", email: "admin@organicfarms.io", role: "org_admin", org: "agro-prod" },
    { id: randomUUID(), name: "Field Producer", email: "producer@organicfarms.io", role: "producer", org: "agro-prod" },
    { id: randomUUID(), name: "Agro Transporter", email: "dist@greenfreight.io", role: "distributor", org: "agro-dist" },
    { id: randomUUID(), name: "Market Vendor", email: "retail@freshmarket.io", role: "retailer", org: "agro-retail" },

    { id: randomUUID(), name: "Verified Consumer", email: "consumer@gmail.com", role: "consumer", org: null }
  ];

  try {
    // 1. Seed Companies
    for (const company of companies) {
      await pgPool.query(
        `INSERT INTO companies (id, company_code, company_name, domain, status)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status`,
        [company.id, company.id.toUpperCase(), company.name, company.domain, company.status]
      );
      logger.info(`[seed] Company seeded: ${company.name}`);
    }

    // 2. Seed Users
    for (const user of users) {
      await pgPool.query(
        `INSERT INTO users (id, name, email, password_hash, role, organization_id, is_active, is_email_verified)
         VALUES ($1, $2, $3, $4, $5, $6, true, true)
         ON CONFLICT (email) DO UPDATE SET 
            name = EXCLUDED.name,
            role = EXCLUDED.role, 
            organization_id = EXCLUDED.organization_id`,
        [user.id, user.name, user.email, passwordHash, user.role, user.org]
      );
      logger.info(`[seed] User seeded: ${user.name} (${user.role})`);
    }

    logger.info("[seed] Successfully seeded all roles.");
    process.exit(0);
  } catch (error) {
    logger.error("[seed] Seeding failed", error);
    process.exit(1);
  }
}

seed();

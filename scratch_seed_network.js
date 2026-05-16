const { pgPool } = require('./server/dist/config/postgres.js');
const { v4: uuidv4 } = require('uuid');

async function seedNetwork() {
    try {
        console.log("Seeding default supply chain network...");
        
        const networkId = "seed-network-blueriver";
        const ownerCompanyId = "org-demo"; // BlueRiver Foods
        const adminUserId = "seed-user-demo-admin";

        const contractTerms = {
            name: "BlueRiver Global Supply Chain",
            domain: "food",
            description: "End-to-end traceability for premium dairy and food products.",
            notes: "Initial ecosystem blueprint.",
            stage_order: 0,
            is_network_root: true,
            created_via: "seed_script"
        };

        const governanceApprovals = [
            {
                userId: adminUserId,
                role: "org_admin",
                action: "created",
                timestamp: new Date().toISOString()
            }
        ];

        // 1. Create the Network Root
        await pgPool.query(`
            INSERT INTO supplier_relationships (
                id, buyer_company_id, supplier_company_id, relationship_type, category, 
                contract_status, risk_level, created_by, contract_terms, governance_approvals
            )
            VALUES ($1, $2, $2, 'ecosystem_partner', 'food', 'pending_approval', 'low', $3, $4::jsonb, $5::jsonb)
            ON CONFLICT (id) DO NOTHING
        `, [networkId, ownerCompanyId, adminUserId, JSON.stringify(contractTerms), JSON.stringify(governanceApprovals)]);

        // 2. Attach some partners
        const partners = [
            { id: "seed-rel-farm", companyId: "seed-company-agri", role: "raw_material_manufacturer", order: 1 },
            { id: "seed-rel-logistics", companyId: "seed-company-logistics", role: "distributor", order: 2 },
            { id: "seed-rel-retail", companyId: "seed-company-retail", role: "retailer", order: 3 }
        ];

        for (const p of partners) {
            const pTerms = {
                stage_order: p.order,
                notes: `Seeded ${p.role}`,
                network_root_id: networkId,
                partner_role: p.role
            };

            await pgPool.query(`
                INSERT INTO supplier_relationships (
                    id, buyer_company_id, supplier_company_id, relationship_type, category, 
                    contract_status, risk_level, created_by, contract_terms
                )
                VALUES ($1, $2, $3, $4, $5, 'pending_approval', 'low', $6, $7::jsonb)
                ON CONFLICT (id) DO NOTHING
            `, [p.id, ownerCompanyId, p.companyId, p.role === 'distributor' ? 'distributor' : 'supplier', p.role, adminUserId, JSON.stringify(pTerms)]);
        }

        console.log("Successfully seeded BlueRiver network!");
    } catch (err) {
        console.error("Seed error:", err);
    } finally {
        process.exit();
    }
}

seedNetwork();

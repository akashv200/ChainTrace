import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { pgPool } from "../config/postgres.js";
import { registerNetworkPartnerOnChain } from "../blockchain/traceabilityClient.js";
import { blockchainEngine } from "../blockchain/blockchainEngine.js";
import { env } from "../config/env.js";

function getBusinessContext(req: Request) {
  const companyId = (req.user as any)?.orgId;
  const isSuperAdmin = (req.user as any)?.role === "super_admin";

  return {
    companyId: companyId ?? (isSuperAdmin ? "org-demo" : null),
    userId: req.user?.id ?? req.user?.sub ?? null,
    userRole: (req.user as any)?.role ?? null,
    isSuperAdmin
  };
}

function mapPartnerRoleToRelationshipType(partnerRole: string) {
  if (["manufacturer", "final_product_manufacturer"].includes(partnerRole)) return "manufacturer";
  if (partnerRole === "distributor") return "distributor";
  if (["logistics", "logistics_partner"].includes(partnerRole)) return "logistics_partner";
  if (["warehouse", "warehouse_partner"].includes(partnerRole)) return "warehouse_partner";
  if (partnerRole === "retailer") return "retailer";
  if (["consumer", "service_provider"].includes(partnerRole)) return "service_provider";
  return "supplier";
}

async function getRootNetworkRow(networkId: string, buyerCompanyId: string) {
  const result = await pgPool.query(
    `
      SELECT *
      FROM supplier_relationships
      WHERE id = $1
        AND buyer_company_id = $2
        AND relationship_type = 'ecosystem_partner'
        AND COALESCE(contract_terms->>'is_network_root', 'false') = 'true'
      LIMIT 1
    `,
    [networkId, buyerCompanyId]
  );
  return result.rows[0] ?? null;
}

// Get all active companies for the directory (Authenticated only)
export const getActiveCompanies = async (req: Request, res: Response) => {
  try {
    const { domain, search } = req.query;
    const { companyId } = getBusinessContext(req);
    const viewerCompanyId = companyId ?? "__viewer__";

    let query = `
      SELECT
        c.id,
        c.company_code,
        c.domain,
        c.company_name,
        c.website,
        c.country,
        c.city,
        c.status,
        c.created_at,
        c.metadata->>'logo_url' AS logo_url,
        c.metadata->'photo_urls' AS photo_urls,
        EXISTS (
          SELECT 1
          FROM supplier_relationships sr
          WHERE sr.buyer_company_id = $1
            AND sr.supplier_company_id = c.id
            AND sr.contract_status IN ('active', 'pending_approval', 'prospect')
        ) AS already_linked,
        COALESCE(
          (
            SELECT JSON_AGG(
              JSON_BUILD_OBJECT(
                'productId', p.product_id,
                'productName', p.product_name,
                'category', p.category
              )
            )
            FROM products p
            WHERE p.company_id = c.id
              AND p.visibility = 'b2b'
            LIMIT 3
          ),
          '[]'::json
        ) AS products
      FROM companies c
      WHERE status = 'active'
        AND c.id <> $1
    `;
    const params: any[] = [viewerCompanyId];
    let paramCount = 2;

    if (domain) {
      query += ` AND c.domain = $${paramCount}`;
      params.push(domain);
      paramCount++;
    }

    if (search) {
      query += ` AND (c.company_name ILIKE $${paramCount} OR c.country ILIKE $${paramCount} OR c.city ILIKE $${paramCount})`;
      params.push(`%${search}%`);
      paramCount++;
    }

    query += ` ORDER BY c.company_name ASC`;

    const result = await pgPool.query(query, params);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching companies:", error);
    res.status(500).json({ error: "Failed to fetch directory" });
  }
};

export const listSupplyChainNetworks = async (req: Request, res: Response) => {
  try {
    const { companyId } = getBusinessContext(req);
    if (!companyId) return res.status(403).json({ error: "Organization access is required." });

    const result = await pgPool.query(
      `
        SELECT
          root.id,
          root.buyer_company_id AS owner_company_id,
          COALESCE(root.contract_terms->>'name', owner.company_name || ' Network') AS name,
          NULLIF(COALESCE(root.contract_terms->>'description', root.contract_terms->>'notes', root.category), '') AS description,
          COALESCE(root.contract_terms->>'domain', owner.domain) AS domain,
          root.contract_status AS status,
          root.blockchain_address,
          root.governance_approvals,
          root.created_at,
          root.updated_at,
          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'id', partner_rel.id,
                'company_id', partner_company.id,
                'company_name', partner_company.company_name,
                'company_domain', partner_company.domain,
                'partner_role', COALESCE(partner_rel.contract_terms->>'partner_role', partner_rel.relationship_type),
                'stage_order', COALESCE((partner_rel.contract_terms->>'stage_order')::INTEGER, 1),
                'relationship_id', partner_rel.id,
                'notes', partner_rel.contract_terms->>'notes'
              )
              ORDER BY COALESCE((partner_rel.contract_terms->>'stage_order')::INTEGER, 1)
            ) FILTER (WHERE partner_rel.id IS NOT NULL),
            '[]'::json
          ) AS partners
        FROM supplier_relationships root
        JOIN companies owner ON owner.id = root.buyer_company_id
        LEFT JOIN supplier_relationships partner_rel
          ON partner_rel.buyer_company_id = root.buyer_company_id
         AND partner_rel.id <> root.id
         AND partner_rel.contract_status IN ('active', 'pending_approval', 'prospect')
         AND partner_rel.contract_terms->>'network_root_id' = root.id
        LEFT JOIN companies partner_company ON partner_company.id = partner_rel.supplier_company_id
        WHERE root.buyer_company_id = $1
          AND root.relationship_type = 'ecosystem_partner'
          AND COALESCE(root.contract_terms->>'is_network_root', 'false') = 'true'
        GROUP BY root.id, owner.id
        ORDER BY root.updated_at DESC
      `,
      [companyId]
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error listing supply chain networks:", error);
    res.status(500).json({ error: "Failed to load supply chain networks" });
  }
};

export const createSupplyChainNetwork = async (req: Request, res: Response) => {
  const client = await pgPool.connect();
  let transactionStarted = false;
  try {
    const { companyId, userId, userRole } = getBusinessContext(req);
    const { name, description, domain, metadata } = req.body;

    if (!companyId) return res.status(403).json({ error: "Organization access is required." });
    if (!name || !domain) {
      return res.status(400).json({ error: "Missing name or domain" });
    }

    const networkId = uuidv4();
    await client.query("BEGIN");
    transactionStarted = true;
    const deployment = await blockchainEngine.deployNewInstance();
    const contractTerms = {
      name: String(name).trim(),
      domain,
      description: description?.trim?.() || null,
      notes: description?.trim?.() || "",
      stage_order: 0,
      is_network_root: true,
      created_via: "forge_supply_chain",
      chain_name: env.CHAIN_NAME
    };
    const networkMetadata = {
      ...(metadata ?? {}),
      blockchain: {
        chainName: env.CHAIN_NAME,
        rpcUrl: env.EVM_RPC_URL,
        contractAddress: deployment.address,
        provisionedAt: new Date().toISOString()
      }
    };

    await client.query(
      `
        INSERT INTO supplier_relationships (
          id,
          buyer_company_id,
          supplier_company_id,
          relationship_type,
          category,
          contract_status,
          blockchain_address,
          risk_level,
          created_by,
          metadata,
          contract_terms,
          governance_approvals
        )
        VALUES ($1, $2, $2, 'ecosystem_partner', $3, 'pending_approval', $4, 'low', $5, $6::jsonb, $7::jsonb, $8::jsonb)
      `,
      [
        networkId,
        companyId,
        domain,
        deployment.address,
        userId ?? null,
        JSON.stringify(networkMetadata),
        JSON.stringify(contractTerms),
        JSON.stringify([
          {
            userId,
            role: userRole,
            action: "created",
            timestamp: new Date().toISOString()
          }
        ])
      ]
    );
    await client.query("COMMIT");

    res.status(201).json({
      message: `Supply chain network forged successfully on ${env.CHAIN_NAME}.`,
      id: networkId,
      blockchainAddress: deployment.address,
      chainName: env.CHAIN_NAME
    });
  } catch (error: any) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    console.error("Error creating supply chain network:", error);
    if (error?.code === "23505") {
      return res.status(409).json({ error: "This network could not be forged because a matching root already exists." });
    }
    res.status(500).json({ error: `Failed to create supply chain network on ${env.CHAIN_NAME}` });
  } finally {
    client.release();
  }
};

export const addSupplyChainPartner = async (req: Request, res: Response) => {
  const client = await pgPool.connect();
  try {
    const { companyId, userId } = getBusinessContext(req);
    const { id: networkId } = req.params;
    const { partnerCompanyId, partnerRole, stageOrder, notes, metadata } = req.body;

    if (!companyId) return res.status(403).json({ error: "Organization access is required." });
    if (!partnerCompanyId || !partnerRole) {
      return res.status(400).json({ error: "Missing partnerCompanyId or partnerRole" });
    }

    await client.query("BEGIN");

    const rootNetwork = await getRootNetworkRow(networkId, companyId);
    if (!rootNetwork) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Supply chain network not found." });
    }

    const partnerCompany = await client.query(
      `SELECT id FROM companies WHERE id = $1 AND status = 'active' LIMIT 1`,
      [partnerCompanyId]
    );
    if (partnerCompany.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Partner company not found or not active." });
    }

    const relationshipId = uuidv4();
    await client.query(
      `
        INSERT INTO supplier_relationships (
          id,
          buyer_company_id,
          supplier_company_id,
          relationship_type,
          category,
          contract_status,
          risk_level,
          created_by,
          metadata,
          contract_terms
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'medium', $7, $8::jsonb, $9::jsonb)
      `,
      [
        relationshipId,
        companyId,
        partnerCompanyId,
        mapPartnerRoleToRelationshipType(partnerRole),
        partnerRole,
        rootNetwork.contract_status === "active" ? "active" : "pending_approval",
        userId ?? null,
        JSON.stringify(metadata ?? {}),
        JSON.stringify({
          stage_order: stageOrder ?? 1,
          notes: notes ?? "",
          source: "ecosystem_builder",
          network_root_id: networkId,
          partner_role: partnerRole
        })
      ]
    );

    await client.query("COMMIT");
    res.status(201).json({
      message: "Partner added to supply chain network",
      id: relationshipId,
      relationshipId
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Error adding supply chain partner:", error);
    if (error?.code === "23505") {
      return res.status(409).json({ error: "This partner is already attached to the selected supply chain." });
    }
    res.status(500).json({ error: "Failed to add supply chain partner" });
  } finally {
    client.release();
  }
};

export const approveNetworkHandler = async (req: Request, res: Response) => {
  try {
    const { id: networkId } = req.params;
    const { companyId, userId, userRole, isSuperAdmin } = getBusinessContext(req);

    if (!isSuperAdmin && userRole !== "org_admin") {
      return res.status(403).json({ error: "Only administrators can approve networks." });
    }

    const network = await getRootNetworkRow(networkId, companyId ?? "__missing__");
    if (!network) return res.status(404).json({ error: "Network not found." });

    if (network.contract_status === "active") {
      return res.status(400).json({ error: "Network is already active." });
    }

    const approvals = network.governance_approvals || [];
    const hasAlreadyApproved = approvals.some((approval: any) => approval.userId === userId);
    if (hasAlreadyApproved) {
      return res.status(400).json({ error: "You have already approved this network." });
    }

    const newApprovals = [
      ...approvals,
      { userId, role: userRole, action: "approved", timestamp: new Date().toISOString() }
    ];

    let finalStatus = "pending_approval";
    let blockchainAddress = network.blockchain_address ?? null;

    if (newApprovals.length >= 2) {
      console.log(`[GOVERNANCE] Double approval reached for network ${networkId}. Activating Ganache-backed network...`);
      if (!blockchainAddress) {
        const deployment = await blockchainEngine.deployNewInstance();
        blockchainAddress = deployment.address;
      }
      finalStatus = "active";
    }

    await pgPool.query(
      `
        UPDATE supplier_relationships
        SET governance_approvals = $1::jsonb, contract_status = $2, blockchain_address = $3, updated_at = NOW()
        WHERE id = $4
      `,
      [JSON.stringify(newApprovals), finalStatus, blockchainAddress, networkId]
    );

    if (finalStatus === "active") {
      await pgPool.query(
        `
          UPDATE supplier_relationships
          SET contract_status = 'active', updated_at = NOW()
          WHERE buyer_company_id = $1
            AND contract_terms->>'network_root_id' = $2
            AND contract_status IN ('pending_approval', 'prospect')
        `,
        [network.buyer_company_id, networkId]
      );
    }

    res.status(200).json({
      message: finalStatus === "active" ? "Network activated on Ganache blockchain." : "Approval recorded.",
      approvals: newApprovals.length,
      status: finalStatus,
      blockchainAddress
    });
  } catch (error) {
    console.error("Error approving network:", error);
    res.status(500).json({ error: "Failed to process approval." });
  }
};

export const deployNetworkHandler = async (req: Request, res: Response) => {
  try {
    const { id: networkId } = req.params;
    const { nodes, edges } = req.body;
    const { companyId } = getBusinessContext(req);

    if (!companyId) return res.status(403).json({ error: "Organization access is required." });

    const network = await getRootNetworkRow(networkId, companyId);
    if (!network) return res.status(404).json({ error: "Network not found." });

    if (network.contract_status !== "active" || !network.blockchain_address) {
      return res.status(400).json({ error: "Network is not active or missing blockchain ledger. Governance approval required." });
    }

    console.log(`[BLOCKCHAIN] Deploying visual network ${networkId} to contract ${network.blockchain_address}`);

    const results = [];

    for (const edge of edges) {
      const sourceNode = nodes.find((node: any) => node.id === edge.source);
      const targetNode = nodes.find((node: any) => node.id === edge.target);

      if (sourceNode && targetNode) {
        const payload = {
          networkId,
          buyerId: targetNode.data.companyId || targetNode.id,
          supplierId: sourceNode.data.companyId || sourceNode.id,
          role: targetNode.data.role || "partner",
          contractAddress: network.blockchain_address
        };

        const onChainResult = await registerNetworkPartnerOnChain(payload);
        results.push({
          source: sourceNode.data.label,
          target: targetNode.data.label,
          txHash: onChainResult.txHash
        });
      }
    }

    res.status(200).json({
      message: "Network relationships anchored to blockchain successfully",
      deployments: results
    });
  } catch (error) {
    console.error("Network deployment handler failed:", error);
    res.status(500).json({ error: "Failed to deploy network on-chain" });
  }
};

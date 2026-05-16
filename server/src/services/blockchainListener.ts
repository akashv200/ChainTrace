import { blockchainEngine } from "../blockchain/blockchainEngine.js";
import { pgPool } from "../config/postgres.js";
import logger from "../utils/logger.js";

export async function startBlockchainListener() {
  const contract = blockchainEngine.contract;
  if (!contract) {
    logger.warn("[blockchain] Listener skipped: Master contract not available.");
    return;
  }

  logger.info("[blockchain] Starting event listener...");

  // 1. Listen for Product Registration
  contract.on("ProductRegistered", async (onChainId, domain, registeredBy, event) => {
    logger.info("[blockchain] Event: ProductRegistered", { onChainId: Number(onChainId), domain });
    
    // We try to match by product_id if we have it in metadata, but usually we need to 
    // link the onChainId back to our DB record.
    // In our current flow, registerProductOnChain returns the onChainId immediately,
    // but this listener ensures we catch any async/external registrations.
  });

  // 2. Listen for Checkpoints
  contract.on("CheckpointAdded", async (onChainId, checkpointType, timestamp, event) => {
    logger.info("[blockchain] Event: CheckpointAdded", { onChainId: Number(onChainId), checkpointType });
    
    try {
      await pgPool.query(
        `UPDATE checkpoints SET verified_at = NOW() 
         WHERE blockchain_tx_hash = $1`,
        [event.log.transactionHash]
      );
    } catch (err) {
      logger.error("[blockchain] Failed to update checkpoint verification status", { error: err });
    }
  });
}

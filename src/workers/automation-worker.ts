import {
  expireOverdueInvoices,
  processPendingJobs,
  reconcileTripayPayments,
} from "../services/automation";

const TICK_INTERVAL_MS = 10_000;
const RECONCILE_INTERVAL_MS = 60_000;
let lastReconcileAt = 0;
let running = true;

async function tick() {
  try {
    const jobRes = await processPendingJobs(20, `worker-${process.pid}`);
    if (jobRes.picked > 0) {
      console.log(`[Worker] Jobs: picked=${jobRes.picked} processed=${jobRes.processed} failed=${jobRes.failed}`);
    }

    const now = Date.now();
    if (now - lastReconcileAt >= RECONCILE_INTERVAL_MS) {
      lastReconcileAt = now;
      const exp = await expireOverdueInvoices();
      if (exp.expiredCount > 0) {
        console.log(`[Worker] Expired overdue invoices: ${exp.expiredCount}`);
      }
      const rec = await reconcileTripayPayments();
      if (rec.checked > 0) {
        console.log(`[Worker] Reconciled Tripay: checked=${rec.checked} paid=${rec.paid}`);
      }
    }
  } catch (err) {
    console.error("[Worker] Error during tick:", err);
  }
}

async function main() {
  console.log("🚀 Automation worker started (PostgreSQL job queue + expiry + reconciliation).");
  while (running) {
    await tick();
    await new Promise((resolve) => setTimeout(resolve, TICK_INTERVAL_MS));
  }
}

process.on("SIGINT", () => {
  console.log("Shutting down worker gracefully...");
  running = false;
});
process.on("SIGTERM", () => {
  console.log("Shutting down worker gracefully...");
  running = false;
});

main().catch((err) => {
  console.error("Worker fatal error:", err);
  process.exit(1);
});

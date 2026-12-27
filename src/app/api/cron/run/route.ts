import { NextResponse } from "next/server";
import { timingSafeEqualStr } from "@/lib/crypto";
import {
  expireOverdueInvoices,
  processPendingJobs,
  reconcileTripayPayments,
} from "@/services/automation";

export async function POST(request: Request) {
  const expected = process.env.CRON_SECRET?.trim();
  const provided = request.headers.get("x-cron-secret")?.trim() ?? "";

  if (!expected || !provided || !timingSafeEqualStr(provided, expected)) {
    return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
  }

  const jobs = await processPendingJobs(25, "cron-http");
  const expired = await expireOverdueInvoices();
  const reconciled = await reconcileTripayPayments();

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    jobs,
    expired,
    reconciled,
  });
}

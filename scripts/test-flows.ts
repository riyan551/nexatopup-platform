import assert from "node:assert/strict";
import { decryptJson, encryptJson, hmacSha1Hex, hmacSha256Hex, md5Hex } from "../src/lib/crypto";
import { calculatePaymentFee, calculateSellPrice, roundUpPrice } from "../src/lib/pricing";
import { verifyDigiflazzWebhookSignature } from "../src/lib/integrations/digiflazz";
import { verifyTripayCallbackSignature } from "../src/lib/integrations/tripay";
import { prisma } from "../src/lib/prisma";

async function runTests() {
  console.log("Running Automated Game Top-Up Platform verification tests...\n");

  // 1. AES-256-GCM encryption roundtrip
  process.env.CONFIG_ENCRYPTION_KEY = "a".repeat(64);
  const secretObj = { username: "digi-user", apiKey: "secret-key-12345", webhookSecret: "wh-sec" };
  const encrypted = encryptJson(secretObj);
  assert.ok(!encrypted.includes("secret-key-12345"), "Encrypted payload must not leak plaintext");
  const decrypted = decryptJson<typeof secretObj>(encrypted);
  assert.deepEqual(decrypted, secretObj, "Decrypted payload must match original");
  console.log("PASS  AES-256-GCM credential encryption roundtrip");

  // 2. Digiflazz signature & webhook verification
  const digiSign = md5Hex("myuser" + "mykey" + "pricelist");
  assert.equal(digiSign.length, 32);
  const rawBody = JSON.stringify({ data: { ref_id: "INV-1", status: "Sukses" } });
  const validDigiHeader = `sha1=${hmacSha1Hex(rawBody, "wh-secret")}`;
  assert.equal(verifyDigiflazzWebhookSignature(rawBody, validDigiHeader, "wh-secret"), true);
  assert.equal(verifyDigiflazzWebhookSignature(rawBody, "sha1=tampered", "wh-secret"), false);
  assert.equal(verifyDigiflazzWebhookSignature(rawBody, validDigiHeader, undefined), false);
  console.log("PASS  Digiflazz MD5 sign & HMAC-SHA1 webhook verification");

  // 3. Tripay callback signature verification
  const validTripaySig = hmacSha256Hex(rawBody, "tripay-priv-key");
  assert.equal(verifyTripayCallbackSignature(rawBody, validTripaySig, "tripay-priv-key"), true);
  assert.equal(verifyTripayCallbackSignature(rawBody + " ", validTripaySig, "tripay-priv-key"), false);
  console.log("PASS  Tripay HMAC-SHA256 callback verification");

  // 4. Pricing & rounding engine
  assert.equal(roundUpPrice(19420, "UP_100"), 19500);
  assert.equal(roundUpPrice(19420, "UP_500"), 19500);
  assert.equal(roundUpPrice(19420, "UP_1000"), 20000);
  const computed = calculateSellPrice({
    costPrice: 10000,
    globalMarginType: "PERCENT",
    globalMarginValue: 5,
    globalRoundingMode: "UP_100",
  });
  assert.equal(computed, 10500);
  const overrideComputed = calculateSellPrice({
    costPrice: 10000,
    globalMarginType: "PERCENT",
    globalMarginValue: 5,
    globalRoundingMode: "UP_500",
    categoryMarginType: "FIXED",
    categoryMarginValue: 2200,
  });
  assert.equal(overrideComputed, 12500);
  console.log("PASS  Pricing engine (global margin, category override, rounding)");

  // 5. Tripay fee rules (OVO min Rp 1.000)
  const ovoFee = calculatePaymentFee(10000, {
    code: "OVO",
    feeFlat: 0,
    feePercent: 3,
    feePaidBy: "CUSTOMER",
  });
  assert.equal(ovoFee.feeCustomer, 1000);
  const merchantFee = calculatePaymentFee(50000, {
    code: "BRIVA",
    feeFlat: 4250,
    feePercent: 0,
    feePaidBy: "MERCHANT",
  });
  assert.equal(merchantFee.feeCustomer, 0);
  assert.equal(merchantFee.feeMerchant, 4250);
  console.log("PASS  Tripay payment fee calculation & merchant/customer split");

  // 6. Database hygiene & initial security invariants
  const [adminCount, trxCount, apiSettings, catCount, prodCount] = await Promise.all([
    prisma.admin.count(),
    prisma.transaction.count(),
    prisma.apiSetting.findMany(),
    prisma.category.count(),
    prisma.product.count(),
  ]);
  assert.equal(adminCount, 0, "Expected 0 hardcoded admins before /setup");
  assert.equal(trxCount, 0, "Expected 0 fake transactions");
  assert.ok(catCount >= 7, "Expected >= 7 seeded game categories");
  assert.ok(prodCount >= 20, "Expected seeded starter catalog products");
  for (const s of apiSettings) {
    assert.equal(s.encryptedConfig, null, `${s.provider} must start empty`);
    assert.equal(s.lastTestStatus, "UNCONFIGURED", `${s.provider} must start UNCONFIGURED`);
  }
  console.log(`PASS  Database hygiene (${catCount} categories, ${prodCount} starter products, 0 fake trx, 0 hardcoded admins, empty APIs)`);

  console.log("\nAll verification checks passed!");
}

runTests()
  .catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { Prisma, TransactionStatus } from "@prisma/client";
import { prisma } from "./prisma";

export async function logAudit(params: {
  adminId?: string | null;
  adminEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId: params.adminId ?? null,
        adminEmail: params.adminEmail ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
        beforeData: params.beforeData ? (params.beforeData as Prisma.InputJsonValue) : Prisma.JsonNull,
        afterData: params.afterData ? (params.afterData as Prisma.InputJsonValue) : Prisma.JsonNull,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    });
  } catch (err) {
    console.error("[AuditLog] gagal menyimpan audit log:", err);
  }
}

export async function logTransactionEvent(params: {
  transactionId: string;
  actorType: "SYSTEM" | "CUSTOMER" | "ADMIN" | "TRIPAY" | "DIGIFLAZZ" | "WORKER";
  actorId?: string | null;
  event: string;
  fromStatus?: TransactionStatus | null;
  toStatus?: TransactionStatus | null;
  message: string;
  payload?: unknown;
}) {
  try {
    await prisma.transactionLog.create({
      data: {
        transactionId: params.transactionId,
        actorType: params.actorType,
        actorId: params.actorId ?? null,
        event: params.event,
        fromStatus: params.fromStatus ?? null,
        toStatus: params.toStatus ?? null,
        message: params.message,
        payload: params.payload ? (params.payload as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  } catch (err) {
    console.error("[TransactionLog] gagal menyimpan log transaksi:", err);
  }
}

import * as auditRepository from "./audit.repository.js";

export async function recordAudit(input: {
  actorId: number | null;
  action: string;
  entityType: string;
  entityId: number | string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  await auditRepository.insertAuditLog({
    ...input,
    details: input.details ?? {},
    ipAddress: input.ipAddress ?? null,
  });
}

export async function getRecentAuditLogs(page: number, limit: number) {
  return auditRepository.listRecentAuditLogs(page, limit);
}

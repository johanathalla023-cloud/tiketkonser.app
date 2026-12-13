import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as paymentSettingsRepository from "./payment-settings.repository.js";

export async function getConfig() {
  const config = await paymentSettingsRepository.getGatewaySettings();
  if (!config)
    throw new AppError("Konfigurasi payment gateway tidak tersedia.", 503, "PAYMENT_CONFIG_MISSING");
  return {
    config: {
      ...config,
      environment: process.env.MIDTRANS_IS_PRODUCTION === "true" ? "production" : "sandbox",
      server_key_configured: Boolean(process.env.MIDTRANS_SERVER_KEY),
      client_key_configured: Boolean(process.env.MIDTRANS_CLIENT_KEY),
    },
  };
}

export async function setEnabled(userId: number, ipAddress: string | null, isEnabled: boolean) {
  if (!(await paymentSettingsRepository.setGatewayEnabled(isEnabled, userId))) {
    throw new AppError("Konfigurasi payment gateway tidak tersedia.", 503, "PAYMENT_CONFIG_MISSING");
  }
  await recordAudit({
    actorId: userId,
    action: "payment_gateway.enabled.updated",
    entityType: "payment_gateway",
    entityId: 1,
    details: { is_enabled: isEnabled },
    ipAddress,
  });
  return { success: true };
}

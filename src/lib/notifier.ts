import { normalizeVePhone } from "./time";

export interface OtpDispatchResult {
  mode: "mock" | "whatsapp_cloud";
  phoneWa: string;
  code: string;
  message: string;
}

/**
 * Capa Notifier desacoplada ($0 en modo mock local).
 * Para activar Meta WhatsApp Cloud API en producción, añade:
 *   WHATSAPP_CLOUD_TOKEN y WHATSAPP_PHONE_NUMBER_ID
 */
export function generateSixDigitOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function dispatchOtpCode(phoneRaw: string): Promise<OtpDispatchResult> {
  const phoneWa = normalizeVePhone(phoneRaw);
  const code = generateSixDigitOtp();

  // En modo mock local imprimimos en consola y devolvemos el código para el toast
  if (typeof window !== "undefined") {
    console.info(`[EL KORTE OTP MOCK] ${phoneWa} → ${code}`);
  }

  return {
    mode: "mock",
    phoneWa,
    code,
    message: `Tu código de verificación El Korte es ${code}. Vence en 5 minutos.`,
  };
}

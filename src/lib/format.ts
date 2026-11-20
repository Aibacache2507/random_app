/**
 * Formatea un número en Pesos Chilenos (CLP), ej: 15000 -> "$15.000"
 */
export function formatCLP(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return "$0";
  }
  const rounded = Math.round(amount);
  return "$" + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Limpia un string de input monetario y devuelve el entero en CLP, ej: "$15.000" -> 15000
 */
export function parseCLPInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  return parseInt(digits, 10);
}

/**
 * Formatea una fecha YYYY-MM-DD al español de Chile (ej: "Sábado 24 de diciembre de 2026")
 */
export function formatDateCL(dateStr: string | null): string {
  if (!dateStr) return "Por definir";
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    if (!year || !month || !day) return dateStr;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat("es-CL", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return dateStr;
  }
}

/**
 * Normaliza un teléfono chileno o internacional para usar en wa.me/
 * Ej: "+56 9 8765 4321" -> "56987654321"
 * Ej: "9 8765 4321" -> "56987654321"
 */
export function normalizePhoneForWhatsApp(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;

  // Si en Chile ingresan 9 dígitos empezando con 9 (ej. 912345678)
  if (digits.length === 9 && digits.startsWith("9")) {
    return `56${digits}`;
  }
  // Si ingresan 8 dígitos de celular chileno sin el 9 adelante
  if (digits.length === 8) {
    return `569${digits}`;
  }
  // Si ya incluye código de país (ej. 56912345678)
  if (digits.length >= 10) {
    return digits;
  }
  return null;
}

/**
 * Construye el mensaje exacto de WhatsApp y el link wa.me
 */
export function buildWhatsAppLink(params: {
  participantName: string;
  groupName: string;
  personalUrl: string;
  phone?: string | null;
}): string {
  const message = `🎁 ¡Hola ${params.participantName}! Ya se hizo el sorteo del amigo secreto de ${params.groupName}. Entra a este link para ver a quién le regalas (es solo para ti, no lo compartas): ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone);

  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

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

  if (digits.length === 9 && digits.startsWith("9")) {
    return `56${digits}`;
  }
  if (digits.length === 8) {
    return `569${digits}`;
  }
  if (digits.length >= 10) {
    return digits;
  }
  return null;
}

/**
 * Construye el mensaje exacto de WhatsApp y el link wa.me para después del sorteo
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

/**
 * Construye el mensaje de WhatsApp para pedir a un integrante individual que complete sus datos y lista de deseos (antes del sorteo)
 */
export function buildPreDrawParticipantWhatsAppLink(params: {
  participantName: string;
  groupName: string;
  personalUrl: string;
  phone?: string | null;
}): string {
  const message = `🎄 ¡Hola ${params.participantName}! Te agregué al amigo secreto de ${params.groupName}. Entra a tu link personal para confirmar tus datos y anotar tu lista de deseos antes del sorteo (guarda este link, aquí mismo verás quién te tocó): ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone);

  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

/**
 * Construye el mensaje de WhatsApp para compartir el Link General de Invitación al grupo
 */
export function buildGroupInviteWhatsAppLink(params: {
  groupName: string;
  inviteUrl: string;
}): string {
  const message = `🎄🎁 ¡Hola! Estamos organizando el Amigo Secreto de "${params.groupName}". Entra a este link para inscribirte con tu nombre y anotar tu lista de deseos antes del sorteo: ${params.inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Construye el link de WhatsApp para que el propio participante se auto-envíe o guarde su link personal
 */
export function buildSelfSaveWhatsAppLink(params: {
  participantName: string;
  groupName: string;
  personalUrl: string;
  phone?: string | null;
}): string {
  const message = `📌 Mi link secreto de "${params.groupName}" (${params.participantName}). Aquí puedo editar mi lista de deseos y ver quién me tocó cuando se haga el sorteo: ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone);

  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export const SUPPORT_WHATSAPP_NUMBER = "56932781669";

/**
 * Construye el link de WhatsApp a Soporte (+56932781669) para solicitar autorización de "Ver resultados"
 */
export function buildSupportViewResultsWhatsAppLink(params: {
  groupName: string;
  groupId: string;
}): string {
  const shortRef = params.groupId.slice(0, 8).toUpperCase();
  const message = `🔐 ¡Hola Soporte! Solicito autorización para habilitar "Ver resultados" en mi grupo de Amigo Secreto "${params.groupName}" (Ref: ${shortRef}).`;
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

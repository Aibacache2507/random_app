export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
  flag: string;
  thousandSep: "." | ",";
  symbolPosition: "prefix" | "suffix";
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  {
    code: "USD",
    symbol: "$",
    name: "Dólar (USD)",
    flag: "🌎",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "EUR",
    symbol: "€",
    name: "Euro (EUR)",
    flag: "🇪🇺",
    thousandSep: ".",
    symbolPosition: "suffix",
  },
  {
    code: "CLP",
    symbol: "$",
    name: "Peso chileno (CLP)",
    flag: "🇨🇱",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "MXN",
    symbol: "$",
    name: "Peso mexicano (MXN)",
    flag: "🇲🇽",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "ARS",
    symbol: "$",
    name: "Peso argentino (ARS)",
    flag: "🇦🇷",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "COP",
    symbol: "$",
    name: "Peso colombiano (COP)",
    flag: "🇨🇴",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "PEN",
    symbol: "S/",
    name: "Sol peruano (PEN)",
    flag: "🇵🇪",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "UYU",
    symbol: "$U",
    name: "Peso uruguayo (UYU)",
    flag: "🇺🇾",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "BRL",
    symbol: "R$",
    name: "Real brasileño (BRL)",
    flag: "🇧🇷",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "BOB",
    symbol: "Bs",
    name: "Boliviano (BOB)",
    flag: "🇧🇴",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "PYG",
    symbol: "₲",
    name: "Guaraní paraguayo (PYG)",
    flag: "🇵🇾",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "CRC",
    symbol: "₡",
    name: "Colón costarricense (CRC)",
    flag: "🇨🇷",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
  {
    code: "DOP",
    symbol: "RD$",
    name: "Peso dominicano (DOP)",
    flag: "🇩🇴",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "GTQ",
    symbol: "Q",
    name: "Quetzal guatemalteco (GTQ)",
    flag: "🇬🇹",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "PAB",
    symbol: "B/.",
    name: "Balboa panameño (PAB)",
    flag: "🇵🇦",
    thousandSep: ",",
    symbolPosition: "prefix",
  },
  {
    code: "VES",
    symbol: "Bs.",
    name: "Bolívar venezolano (VES)",
    flag: "🇻🇪",
    thousandSep: ".",
    symbolPosition: "prefix",
  },
];

export interface CountryOption {
  name: string;
  defaultCurrency: string;
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  { name: "Chile", defaultCurrency: "CLP" },
  { name: "México", defaultCurrency: "MXN" },
  { name: "Argentina", defaultCurrency: "ARS" },
  { name: "Colombia", defaultCurrency: "COP" },
  { name: "Perú", defaultCurrency: "PEN" },
  { name: "España", defaultCurrency: "EUR" },
  { name: "Estados Unidos", defaultCurrency: "USD" },
  { name: "Uruguay", defaultCurrency: "UYU" },
  { name: "Ecuador", defaultCurrency: "USD" },
  { name: "Venezuela", defaultCurrency: "VES" },
  { name: "Brasil", defaultCurrency: "BRL" },
  { name: "Bolivia", defaultCurrency: "BOB" },
  { name: "Paraguay", defaultCurrency: "PYG" },
  { name: "Costa Rica", defaultCurrency: "CRC" },
  { name: "República Dominicana", defaultCurrency: "DOP" },
  { name: "Guatemala", defaultCurrency: "GTQ" },
  { name: "Panamá", defaultCurrency: "PAB" },
  { name: "El Salvador", defaultCurrency: "USD" },
  { name: "Honduras", defaultCurrency: "USD" },
  { name: "Nicaragua", defaultCurrency: "USD" },
  { name: "Puerto Rico", defaultCurrency: "USD" },
  { name: "Canadá", defaultCurrency: "USD" },
  { name: "Otro país (Europa)", defaultCurrency: "EUR" },
  { name: "Otro país", defaultCurrency: "USD" },
];

export function getDefaultCurrencyForCountry(countryName: string): string {
  const found = SUPPORTED_COUNTRIES.find(
    (c) => c.name.toLowerCase() === countryName.trim().toLowerCase()
  );
  return found ? found.defaultCurrency : "USD";
}

/**
 * Detecta el país sugerido según la zona horaria e idioma del navegador.
 */
export function detectDefaultCountry(): string {
  if (typeof window === "undefined") return "";

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (
      tz === "America/Santiago" ||
      tz === "America/Punta_Arenas" ||
      tz === "Pacific/Easter"
    ) {
      return "Chile";
    }
    if (
      tz.startsWith("America/Mexico") ||
      tz === "America/Monterrey" ||
      tz === "America/Cancun" ||
      tz === "America/Tijuana" ||
      tz === "America/Chihuahua" ||
      tz === "America/Hermosillo" ||
      tz === "America/Merida" ||
      tz === "America/Mazatlan"
    ) {
      return "México";
    }
    if (
      tz.startsWith("America/Argentina") ||
      tz === "America/Buenos_Aires" ||
      tz === "America/Cordoba" ||
      tz === "America/Mendoza"
    ) {
      return "Argentina";
    }
    if (tz === "America/Bogota") return "Colombia";
    if (tz === "America/Lima") return "Perú";
    if (tz === "Europe/Madrid" || tz === "Atlantic/Canary") return "España";
    if (tz === "America/Montevideo") return "Uruguay";
    if (tz === "America/Guayaquil" || tz === "Pacific/Galapagos") return "Ecuador";
    if (tz === "America/Caracas") return "Venezuela";
    if (
      tz === "America/Sao_Paulo" ||
      tz === "America/Fortaleza" ||
      tz === "America/Recife" ||
      tz === "America/Manaus" ||
      tz === "America/Belem" ||
      tz === "America/Cuiaba"
    ) {
      return "Brasil";
    }
    if (tz === "America/La_Paz") return "Bolivia";
    if (tz === "America/Asuncion") return "Paraguay";
    if (tz === "America/Costa_Rica") return "Costa Rica";
    if (tz === "America/Santo_Domingo") return "República Dominicana";
    if (tz === "America/Guatemala") return "Guatemala";
    if (tz === "America/Panama") return "Panamá";
    if (tz === "America/El_Salvador") return "El Salvador";
    if (tz === "America/Tegucigalpa") return "Honduras";
    if (tz === "America/Managua") return "Nicaragua";
    if (tz === "America/Puerto_Rico") return "Puerto Rico";
    if (
      tz === "America/Toronto" ||
      tz === "America/Vancouver" ||
      tz === "America/Montreal"
    ) {
      return "Canadá";
    }
    if (tz.startsWith("America/New_York") || tz.startsWith("America/Chicago") || tz.startsWith("America/Denver") || tz.startsWith("America/Los_Angeles")) {
      return "Estados Unidos";
    }
    if (tz.startsWith("Europe/")) return "Otro país (Europa)";
  } catch {
    // ignore
  }

  try {
    const langs = navigator.languages?.length
      ? navigator.languages
      : [navigator.language || ""];

    const regionCountryMap: Record<string, string> = {
      CL: "Chile",
      MX: "México",
      AR: "Argentina",
      CO: "Colombia",
      PE: "Perú",
      ES: "España",
      US: "Estados Unidos",
      UY: "Uruguay",
      EC: "Ecuador",
      VE: "Venezuela",
      BR: "Brasil",
      BO: "Bolivia",
      PY: "Paraguay",
      CR: "Costa Rica",
      DO: "República Dominicana",
      GT: "Guatemala",
      PA: "Panamá",
      SV: "El Salvador",
      HN: "Honduras",
      NI: "Nicaragua",
      PR: "Puerto Rico",
      CA: "Canadá",
    };

    for (const lang of langs) {
      const parts = lang.replace("_", "-").split("-");
      if (parts.length >= 2) {
        const region = parts[1].toUpperCase();
        if (regionCountryMap[region]) {
          return regionCountryMap[region];
        }
      }
    }
  } catch {
    // ignore
  }

  return "";
}

export function getCurrencyConfig(code?: string | null): CurrencyOption {
  const normalized = (code || "USD").trim().toUpperCase();
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === normalized) || {
      code: normalized || "USD",
      symbol: "$",
      name: normalized || "USD",
      flag: "🌎",
      thousandSep: ".",
      symbolPosition: "prefix",
    }
  );
}

export function isValidCurrencyCode(code?: string | null): boolean {
  if (!code) return false;
  const upper = code.trim().toUpperCase();
  return SUPPORTED_CURRENCIES.some((c) => c.code === upper);
}

/**
 * Detecta la divisa sugerida según la zona horaria e idioma del navegador.
 */
export function detectDefaultCurrency(): string {
  if (typeof window === "undefined") return "USD";

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (
      tz === "America/Santiago" ||
      tz === "America/Punta_Arenas" ||
      tz === "Pacific/Easter"
    ) {
      return "CLP";
    }
    if (
      tz.startsWith("America/Mexico") ||
      tz === "America/Monterrey" ||
      tz === "America/Cancun" ||
      tz === "America/Tijuana" ||
      tz === "America/Chihuahua" ||
      tz === "America/Hermosillo" ||
      tz === "America/Merida" ||
      tz === "America/Mazatlan"
    ) {
      return "MXN";
    }
    if (
      tz.startsWith("America/Argentina") ||
      tz === "America/Buenos_Aires" ||
      tz === "America/Cordoba" ||
      tz === "America/Mendoza"
    ) {
      return "ARS";
    }
    if (tz === "America/Bogota") return "COP";
    if (tz === "America/Lima") return "PEN";
    if (tz === "America/Montevideo") return "UYU";
    if (
      tz === "America/Sao_Paulo" ||
      tz === "America/Fortaleza" ||
      tz === "America/Recife" ||
      tz === "America/Manaus" ||
      tz === "America/Belem" ||
      tz === "America/Cuiaba"
    ) {
      return "BRL";
    }
    if (tz === "America/La_Paz") return "BOB";
    if (tz === "America/Asuncion") return "PYG";
    if (tz === "America/Costa_Rica") return "CRC";
    if (tz === "America/Santo_Domingo") return "DOP";
    if (tz === "America/Guatemala") return "GTQ";
    if (tz === "America/Panama") return "PAB";
    if (tz === "America/Caracas") return "VES";
    if (tz.startsWith("Europe/") || tz === "Atlantic/Canary") return "EUR";
  } catch {
    // ignore timezone errors
  }

  try {
    const langs = navigator.languages?.length
      ? navigator.languages
      : [navigator.language || ""];

    const regionMap: Record<string, string> = {
      CL: "CLP",
      MX: "MXN",
      AR: "ARS",
      CO: "COP",
      PE: "PEN",
      UY: "UYU",
      BR: "BRL",
      BO: "BOB",
      PY: "PYG",
      CR: "CRC",
      DO: "DOP",
      GT: "GTQ",
      PA: "PAB",
      VE: "VES",
      ES: "EUR",
      FR: "EUR",
      DE: "EUR",
      IT: "EUR",
      PT: "EUR",
      US: "USD",
      EC: "USD",
      SV: "USD",
      PR: "USD",
    };

    for (const lang of langs) {
      const parts = lang.replace("_", "-").split("-");
      if (parts.length >= 2) {
        const region = parts[1].toUpperCase();
        if (regionMap[region]) {
          return regionMap[region];
        }
      }
    }
  } catch {
    // ignore navigator errors
  }

  return "USD";
}

/**
 * Formatea solo los dígitos enteros con separador de miles según la divisa (ideal para inputs).
 * Si es null o vacío, devuelve "".
 */
export function formatIntegerDigits(
  amount: number | null | undefined,
  currencyCode = "USD"
): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "";
  const cfg = getCurrencyConfig(currencyCode);
  const rounded = Math.round(amount);
  return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, cfg.thousandSep);
}

/**
 * Formatea un presupuesto completo con su símbolo y código de moneda.
 * Ej: formatMoney(15000, "CLP") -> "$15.000 CLP"
 * Ej: formatMoney(25, "EUR") -> "25 € EUR"
 * Ej: formatMoney(50, "PEN") -> "S/ 50 PEN"
 */
export function formatMoney(
  amount: number,
  currencyCode = "CLP",
  includeCode = true
): string {
  const safeAmount =
    isNaN(amount) || amount === null || amount === undefined
      ? 0
      : Math.round(amount);
  const cfg = getCurrencyConfig(currencyCode);
  const formattedDigits = safeAmount
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, cfg.thousandSep);

  const spaceAfterPrefix = cfg.symbol.length > 1 ? " " : "";
  const withSymbol =
    cfg.symbolPosition === "suffix"
      ? `${formattedDigits} ${cfg.symbol}`
      : `${cfg.symbol}${spaceAfterPrefix}${formattedDigits}`;

  return includeCode ? `${withSymbol} ${cfg.code}` : withSymbol;
}

/**
 * Compatibilidad para llamadas existentes: formatea sin duplicar código
 */
export function formatCLP(amount: number): string {
  return formatMoney(amount, "CLP", false);
}

/**
 * Limpia un string de input monetario y devuelve el entero, o null si está vacío.
 */
export function parseAmountInput(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  return parseInt(digits, 10);
}

export function parseCLPInput(raw: string): number {
  return parseAmountInput(raw) ?? 0;
}

/**
 * Formatea una fecha YYYY-MM-DD en español (ej: "sábado, 24 de diciembre de 2026")
 */
export function formatDateCL(dateStr: string | null): string {
  if (!dateStr) return "Por definir";
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    if (!year || !month || !day) return dateStr;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat("es", {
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
 * Normaliza un teléfono internacional para usar en wa.me/
 * Soporta cualquier país cuando incluye código de país (ej. +52..., +34..., +56..., +57...).
 * Si no se incluye código de país y no es inequívoco, devuelve null para abrir el selector de contactos de WhatsApp.
 */
export function normalizePhoneForWhatsApp(
  phone: string | null | undefined,
  groupCurrency?: string | null
): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  // Prefijo internacional con 00 (ej: 0034..., 0052...)
  if (trimmed.startsWith("00") && digits.startsWith("00") && digits.length >= 10) {
    digits = digits.slice(2);
    return digits;
  }

  // Prefijo internacional explícito con + (ej: +52..., +34..., +56..., +1...)
  if (trimmed.startsWith("+") && digits.length >= 8) {
    return digits;
  }

  // Números de 11+ dígitos ya suelen incluir código de país (ej: 569..., 521..., 549..., 5511...)
  if (digits.length >= 11) {
    return digits;
  }

  const curr = (groupCurrency || "").toUpperCase();

  // Compatibilidad local según moneda del grupo cuando olvidaron poner el +código
  if (curr === "CLP") {
    if (digits.length === 9 && digits.startsWith("9")) return `56${digits}`;
    if (digits.length === 8) return `569${digits}`;
  } else if (curr === "MXN" && digits.length === 10) {
    return `52${digits}`;
  } else if (curr === "COP" && digits.length === 10) {
    return `57${digits}`;
  } else if (curr === "PEN" && digits.length === 9 && digits.startsWith("9")) {
    return `51${digits}`;
  } else if (curr === "USD" && digits.length === 10) {
    return `1${digits}`;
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
  currency?: string | null;
}): string {
  const message = `🎁 ¡Hola ${params.participantName}! Ya se hizo el sorteo del amigo secreto de ${params.groupName}. Entra a este link para ver a quién le regalas (es solo para ti, no lo compartas): ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone, params.currency);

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
  currency?: string | null;
}): string {
  const message = `🎄 ¡Hola ${params.participantName}! Te agregué al amigo secreto de ${params.groupName}. Entra a tu link personal para confirmar tus datos y anotar tu lista de deseos antes del sorteo (guarda este link, aquí mismo verás quién te tocó): ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone, params.currency);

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
  currency?: string | null;
}): string {
  const message = `📌 Mi link secreto de "${params.groupName}" (${params.participantName}). Aquí puedo editar mi lista de deseos y ver quién me tocó cuando se haga el sorteo: ${params.personalUrl}`;
  const encodedText = encodeURIComponent(message);
  const cleanPhone = normalizePhoneForWhatsApp(params.phone, params.currency);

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

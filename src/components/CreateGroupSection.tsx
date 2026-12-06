"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Calendar,
  MapPin,
  FileText,
  DollarSign,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  UserPlus,
  Globe,
} from "lucide-react";
import { createGroupAction } from "@/app/actions";
import {
  SUPPORTED_COUNTRIES,
  SUPPORTED_CURRENCIES,
  detectDefaultCountry,
  detectDefaultCurrency,
  formatIntegerDigits,
  getCurrencyConfig,
  getDefaultCurrencyForCountry,
  parseAmountInput,
} from "@/lib/format";

export function CreateGroupSection() {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [country, setCountry] = useState<string>("");
  const [currency, setCurrency] = useState<string>("USD");
  const [budgetAmount, setBudgetAmount] = useState<number | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [eventPlace, setEventPlace] = useState("");
  const [notes, setNotes] = useState("");
  const [includeOrganizer, setIncludeOrganizer] = useState(true);
  const [organizerName, setOrganizerName] = useState("");
  const [organizerPhone, setOrganizerPhone] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estado tras crear el grupo
  const [createdAdminToken, setCreatedAdminToken] = useState<string | null>(
    null
  );
  const [createdGroupName, setCreatedGroupName] = useState<string>("");
  const [copied, setCopied] = useState(false);

  // Detectar país y divisa automáticamente según zona horaria/idioma del navegador
  useEffect(() => {
    const detectedCountry = detectDefaultCountry();
    if (detectedCountry) {
      setCountry(detectedCountry);
      setCurrency(getDefaultCurrencyForCountry(detectedCountry));
    } else {
      setCurrency(detectDefaultCurrency());
    }
  }, []);

  const currentCurrencyCfg = getCurrencyConfig(currency);

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value;
    setCountry(selected);
    if (selected) {
      setCurrency(getDefaultCurrencyForCountry(selected));
    }
  };

  const handleBudgetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseAmountInput(e.target.value);
    setBudgetAmount(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Ingresa un nombre para el grupo (ej. Navidad Familia 2026).");
      return;
    }

    if (!country.trim()) {
      setErrorMsg("Por favor selecciona tu país.");
      return;
    }

    if (budgetAmount === null || budgetAmount <= 0) {
      setErrorMsg("Por favor ingresa el presupuesto máximo para los regalos.");
      return;
    }

    if (includeOrganizer && !organizerName.trim()) {
      setErrorMsg(
        "Ingresa tu nombre para incluirte como participante o desmarca la casilla."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createGroupAction({
        name,
        country,
        budgetAmount,
        currency,
        eventDate: eventDate || null,
        eventPlace: eventPlace || null,
        notes: notes || null,
        organizerName: includeOrganizer ? organizerName : null,
        organizerPhone: includeOrganizer ? organizerPhone : null,
      });

      if (!res.ok || !res.data) {
        setErrorMsg(res.error || "No se pudo crear el grupo.");
        setIsSubmitting(false);
        return;
      }

      setCreatedAdminToken(res.data.adminToken);
      setCreatedGroupName(res.data.groupName);
    } catch {
      setErrorMsg("Error de conexión al crear el grupo.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAdminFullUrl = () => {
    if (typeof window !== "undefined" && createdAdminToken) {
      return `${window.location.origin}/admin/${createdAdminToken}`;
    }
    return `/admin/${createdAdminToken}`;
  };

  const handleCopyAdminLink = async () => {
    const url = getAdminFullUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback
    }
  };

  // Paso 3: Mostrar de forma muy visible el link de administrador al crear
  if (createdAdminToken) {
    const adminUrl = getAdminFullUrl();
    return (
      <div className="animate-popIn rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-emerald-950/95 to-red-950/95 p-6 shadow-2xl backdrop-blur-md">
        <div className="mb-4 flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400 text-red-950 shadow-lg">
            <Sparkles className="h-9 w-9" />
          </div>
          <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            ¡Grupo Creado con Éxito!
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            {createdGroupName}
          </h2>
        </div>

        <div className="my-5 rounded-2xl border-2 border-amber-400/80 bg-amber-500/15 p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
            <p className="text-sm font-bold leading-snug text-amber-100">
              Guarda este link, es la única forma de administrar tu grupo
            </p>
          </div>
          <p className="mt-1.5 text-xs text-amber-200/85">
            Como no pedimos cuenta ni contraseña, este link secreto es tu llave
            de organizador para agregar participantes, hacer el sorteo y enviar
            los links por WhatsApp.
          </p>
        </div>

        <div className="mb-5">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-amber-200/90">
            Tu Link Secreto de Administrador:
          </label>
          <div className="break-all rounded-xl border border-white/20 bg-black/40 p-3.5 font-mono text-xs text-amber-200 select-all">
            {adminUrl}
          </div>

          <button
            type="button"
            onClick={handleCopyAdminLink}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-4 text-base font-extrabold text-red-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.99]"
          >
            {copied ? (
              <>
                <Check className="h-5 w-5" />
                ¡Link de administrador copiado!
              </>
            ) : (
              <>
                <Copy className="h-5 w-5" />
                Copiar link de administrador
              </>
            )}
          </button>
        </div>

        <Link
          href={`/admin/${createdAdminToken}`}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-400/60 bg-emerald-700 px-5 py-4 text-base font-extrabold text-white shadow-lg transition hover:bg-emerald-600 active:scale-[0.99]"
        >
          Ir al panel para agregar participantes
          <ArrowRight className="h-5 w-5" />
        </Link>
      </div>
    );
  }

  // Paso 1: Landing con botón grande "Crear amigo secreto"
  if (!showForm) {
    return (
      <div className="space-y-6">
        <div className="rounded-3xl border-2 border-amber-400/40 bg-gradient-to-b from-red-900/80 via-red-950/90 to-emerald-950/90 p-6 text-center shadow-2xl backdrop-blur-sm sm:p-8">
          <div className="mx-auto mb-4 flex h-20 w-20 animate-float items-center justify-center rounded-3xl bg-gradient-to-br from-amber-300 to-amber-500 text-4xl shadow-xl shadow-amber-500/20">
            🎁
          </div>

          <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-200">
            🎄 Gratis • Sin Registro
          </span>

          <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
            Organiza tu{" "}
            <span className="text-amber-300">Amigo Secreto</span> por WhatsApp
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-amber-100/90 sm:text-base">
            Crea tu grupo en segundos sin crear cuentas. Realiza el sorteo y
            manda a cada amigo su link secreto por WhatsApp con su lista de
            deseos.
          </p>

          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 px-6 py-4 text-lg font-extrabold text-red-950 shadow-xl shadow-amber-500/20 transition hover:brightness-105 active:scale-[0.98]"
          >
            <Gift className="h-6 w-6" />
            Crear amigo secreto
          </button>

          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 text-left text-xs text-amber-100/80">
            <div className="rounded-xl bg-black/20 p-2.5">
              <p className="font-bold text-amber-300">1. Crea el grupo</p>
              <p className="mt-0.5 text-[11px]">
                Elige tu moneda, presupuesto, fecha y lugar.
              </p>
            </div>
            <div className="rounded-xl bg-black/20 p-2.5">
              <p className="font-bold text-amber-300">2. Sortea</p>
              <p className="mt-0.5 text-[11px]">
                Nadie se repite ni se regala a sí mismo.
              </p>
            </div>
            <div className="rounded-xl bg-black/20 p-2.5">
              <p className="font-bold text-amber-300">3. WhatsApp</p>
              <p className="mt-0.5 text-[11px]">
                Comparte el link personal a cada uno.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Paso 2: Formulario del grupo
  return (
    <div className="animate-popIn rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-red-950/95 to-emerald-950/95 p-5 shadow-2xl backdrop-blur-md sm:p-7">
      <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-red-950">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Nuevo Amigo Secreto
            </h2>
            <p className="text-xs text-amber-200/80">
              Completa los datos del evento
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(false)}
          className="rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-200/80 hover:bg-white/10"
        >
          Volver
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-2xl border border-red-400 bg-red-900/70 p-3.5 text-sm font-semibold text-red-100">
          ⚠️ {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nombre del grupo y País */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label className="mb-1.5 block text-sm font-bold text-amber-100">
              Nombre del grupo <span className="text-amber-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Navidad Familia 🎄 o Amigo Secreto Oficina"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl border border-white/20 bg-black/35 px-4 py-3.5 text-base text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-amber-100">
              <Globe className="h-4 w-4 text-amber-400" />
              País <span className="text-amber-400">*</span>
            </label>
            <select
              required
              aria-label="Seleccionar país"
              value={country}
              onChange={handleCountryChange}
              className="w-full rounded-2xl border border-white/20 bg-black/45 px-3.5 py-3.5 text-sm font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="" disabled className="bg-emerald-950 text-white/60">
                Selecciona tu país...
              </option>
              {SUPPORTED_COUNTRIES.map((c) => (
                <option
                  key={c.name}
                  value={c.name}
                  className="bg-emerald-950 text-white"
                >
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Divisa y Presupuesto máximo (sin valores prellenados) */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-amber-100">
            <DollarSign className="h-4 w-4 text-amber-400" />
            Presupuesto máximo <span className="text-amber-400">*</span>
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <select
              aria-label="Seleccionar divisa"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-2xl border border-white/20 bg-black/45 px-3.5 py-3.5 text-sm font-bold text-amber-200 focus:border-amber-400 focus:outline-none sm:col-span-5"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option
                  key={c.code}
                  value={c.code}
                  className="bg-emerald-950 text-white"
                >
                  {c.flag} {c.name}
                </option>
              ))}
            </select>

            <div className="relative flex items-center sm:col-span-7">
              <span className="pointer-events-none absolute left-4 text-base font-extrabold text-amber-400">
                {currentCurrencyCfg.symbol}
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="Ingresa el monto"
                value={formatIntegerDigits(budgetAmount, currency)}
                onChange={handleBudgetChange}
                className="w-full rounded-2xl border border-white/20 bg-black/35 py-3.5 pl-12 pr-14 text-lg font-extrabold text-amber-300 placeholder:text-sm placeholder:font-normal placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
              <span className="pointer-events-none absolute right-4 text-xs font-extrabold text-amber-200/70">
                {currency}
              </span>
            </div>
          </div>
        </div>

        {/* Fecha y Lugar */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-amber-100">
              <Calendar className="h-4 w-4 text-amber-400" />
              Fecha del evento
            </label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-2xl border border-white/20 bg-black/35 px-4 py-3.5 text-base text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-amber-100">
              <MapPin className="h-4 w-4 text-amber-400" />
              Lugar del intercambio
            </label>
            <input
              type="text"
              placeholder="Ej: Casa de la Abuela / Oficina"
              value={eventPlace}
              onChange={(e) => setEventPlace(e.target.value)}
              className="w-full rounded-2xl border border-white/20 bg-black/35 px-4 py-3.5 text-base text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Notas opcionales */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-amber-100">
            <FileText className="h-4 w-4 text-amber-400" />
            Notas o reglas opcionales
          </label>
          <textarea
            rows={2}
            placeholder="Ej: No se valen gift cards, llevar el regalo envuelto con nombre..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-2xl border border-white/20 bg-black/35 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
          />
        </div>

        {/* Opción para que el organizador se incluya de inmediato */}
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/50 p-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={includeOrganizer}
              onChange={(e) => setIncludeOrganizer(e.target.checked)}
              className="h-5 w-5 rounded border-white/30 accent-amber-400"
            />
            <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-100">
              <UserPlus className="h-4 w-4 text-amber-300" />
              Yo también participo en el sorteo
            </span>
          </label>

          {includeOrganizer && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Tu nombre (ej: Camila)"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
              <input
                type="tel"
                placeholder="WhatsApp opcional (ej: +52..., +34..., +56...)"
                value={organizerPhone}
                onChange={(e) => setOrganizerPhone(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-4 text-lg font-extrabold text-red-950 shadow-xl transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
        >
          {isSubmitting ? (
            "Creando grupo..."
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              Crear grupo y obtener link de admin
            </>
          )}
        </button>
      </form>
    </div>
  );
}

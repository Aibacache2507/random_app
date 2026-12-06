"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Gift,
  Calendar,
  MapPin,
  DollarSign,
  Plus,
  Trash2,
  Link as LinkIcon,
  UserCheck,
  Copy,
  Check,
  MessageCircle,
  ArrowRight,
  Lock,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import { joinGroupViaInviteAction } from "@/app/actions";
import {
  buildSelfSaveWhatsAppLink,
  formatDateCL,
  formatMoney,
} from "@/lib/format";
import { GroupJoinPayload, WishlistItem } from "@/lib/types";

export function JoinGroupClient({ data }: { data: GroupJoinPayload }) {
  const { group, inviteToken } = data;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [wishlist, setWishlist] = useState<WishlistItem[]>([
    { id: "wish-1", title: "", url: "" },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estado tras inscribirse con éxito
  const [registeredToken, setRegisteredToken] = useState<string | null>(null);
  const [registeredName, setRegisteredName] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  const handleAddWish = () => {
    if (wishlist.length >= 5) return;
    setWishlist([
      ...wishlist,
      { id: `wish-${Date.now()}`, title: "", url: "" },
    ]);
  };

  const handleRemoveWish = (id: string) => {
    const next = wishlist.filter((w) => w.id !== id);
    setWishlist(
      next.length > 0 ? next : [{ id: `wish-${Date.now()}`, title: "", url: "" }]
    );
  };

  const handleWishChange = (
    id: string,
    field: "title" | "url",
    value: string
  ) => {
    setWishlist(
      wishlist.map((w) => (w.id === id ? { ...w, [field]: value } : w))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || name.trim().length < 2) {
      setErrorMsg("Por favor escribe tu nombre o apodo.");
      return;
    }

    const filledWishes = wishlist.filter((w) => w.title.trim().length > 0);
    if (filledWishes.length === 0) {
      setErrorMsg(
        "Agrega al menos 1 deseo en tu lista para que tu amigo secreto sepa qué regalarte."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await joinGroupViaInviteAction(inviteToken, {
        name,
        phone: phone || null,
        items: wishlist,
      });

      if (!res.ok || !res.data) {
        setErrorMsg(res.error || "No se pudo completar tu inscripción.");
        setIsSubmitting(false);
        return;
      }

      setRegisteredToken(res.data.participantToken);
      setRegisteredName(res.data.participantName);
    } catch {
      setErrorMsg("Error de conexión al inscribirte.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPersonalFullUrl = () => {
    if (typeof window !== "undefined" && registeredToken) {
      return `${window.location.origin}/p/${registeredToken}`;
    }
    return `/p/${registeredToken}`;
  };

  const handleCopyPersonalLink = async () => {
    try {
      await navigator.clipboard.writeText(getPersonalFullUrl());
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      // ignore
    }
  };

  // Si el organizador cerró las inscripciones
  if (!group.invite_enabled) {
    return (
      <div className="rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-red-950/95 to-emerald-950/95 p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
          <Lock className="h-8 w-8" />
        </div>
        <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-300">
          Inscripciones Cerradas
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold text-white">
          {group.name}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-amber-100/85">
          El sorteo de este grupo ya se realizó o el organizador cerró el link
          de inscripción. Si ya te habías inscrito, abre tu{" "}
          <strong>link personal</strong> o pídeselo al organizador por WhatsApp.
        </p>
      </div>
    );
  }

  // Pantalla post-inscripción con link único (/p/[token]) y botón de auto-envío a WhatsApp
  if (registeredToken) {
    const personalUrl = getPersonalFullUrl();
    const selfWhatsAppUrl = buildSelfSaveWhatsAppLink({
      participantName: registeredName,
      groupName: group.name,
      personalUrl,
      phone,
      currency: group.currency,
    });

    return (
      <div className="animate-popIn space-y-5 rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-emerald-950/95 to-red-950/95 p-6 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-emerald-950 shadow-lg">
            <UserCheck className="h-9 w-9" />
          </div>
          <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            ¡Inscripción y Lista de Deseos Guardadas!
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            ¡Bienvenido/a, {registeredName}!
          </h2>
          <p className="mt-1 text-xs text-amber-100/85">
            Ya eres parte del Amigo Secreto de{" "}
            <strong className="text-amber-300">{group.name}</strong>.
          </p>
        </div>

        <div className="rounded-2xl border-2 border-amber-400/80 bg-amber-500/15 p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
            <div>
              <p className="text-sm font-extrabold text-amber-100">
                Guarda tu link personal único
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/85">
                Con este link podrás volver a entrar cuando el organizador haga
                el sorteo para{" "}
                <strong>descubrir a quién te tocó regalar</strong> o editar tu
                lista de deseos.
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-amber-200">
            Tu Link Personal Secreto:
          </label>
          <div className="break-all rounded-xl border border-white/20 bg-black/40 p-3 font-mono text-xs text-amber-200 select-all">
            {personalUrl}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={selfWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3.5 text-xs font-extrabold text-emerald-950 shadow-lg transition hover:brightness-105"
            >
              <MessageCircle className="h-4 w-4 fill-emerald-950" />
              Enviármelo a mi WhatsApp
            </a>

            <button
              type="button"
              onClick={handleCopyPersonalLink}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-3.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" />
                  ¡Link copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar mi link personal
                </>
              )}
            </button>
          </div>
        </div>

        <Link
          href={`/p/${registeredToken}`}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-4 text-base font-extrabold text-red-950 shadow-xl transition hover:bg-amber-300"
        >
          Ir a mi página personal de Amigo Secreto
          <ArrowRight className="h-5 w-5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/95 via-red-950/90 to-emerald-950/95 p-6 shadow-2xl backdrop-blur-md">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-3xl text-red-950 shadow-lg">
            🎄
          </div>
          <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-200">
            Invitación al Grupo
          </span>
          <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            {group.name}
          </h1>
          <p className="mt-1 text-xs text-amber-100/80">
            Completa tus datos y tu lista de deseos para participar en el sorteo
          </p>
        </div>

        {/* Datos del evento */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-2xl bg-black/30 p-3.5 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-amber-200/70">Presupuesto máx.</p>
              <p className="text-sm font-extrabold text-amber-300">
                {formatMoney(group.budget_amount, group.currency)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-amber-200/70">Fecha</p>
              <p className="font-bold text-white capitalize">
                {formatDateCL(group.event_date)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-amber-200/70">Lugar</p>
              <p className="font-bold text-white">
                {group.event_place || "Por definir"}
              </p>
            </div>
          </div>
          {group.notes && (
            <div className="col-span-full border-t border-white/10 pt-2 text-amber-100/90">
              <span className="font-bold text-amber-300">Notas:</span>{" "}
              {group.notes}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-2xl border border-red-400 bg-red-950/80 p-3.5 text-xs font-bold text-red-100">
            ⚠️ {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Paso 1: Datos personales */}
          <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
              1. Tus datos
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Tu nombre o apodo <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Javiera Rojas"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Tu WhatsApp (opcional)
                </label>
                <input
                  type="tel"
                  placeholder="Ej: +52..., +34..., +56..., +57..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Paso 2: Lista de deseos (mínimo 1 obligatorio) */}
          <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  <Gift className="h-4 w-4" />
                  2. Tu lista de deseos{" "}
                  <span className="text-amber-400">*</span>
                </h2>
                <p className="text-[11px] text-amber-100/75">
                  Escribe al menos 1 idea de regalo (puedes agregar hasta 5 con
                  link opcional).
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                {wishlist.length}/5
              </span>
            </div>

            <div className="space-y-2.5">
              {wishlist.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/15 bg-black/35 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">
                      Deseo #{idx + 1} {idx === 0 && "(obligatorio)"}
                    </span>
                    {wishlist.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveWish(item.id)}
                        className="inline-flex items-center gap-1 text-xs text-red-300 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      type="text"
                      required={idx === 0}
                      placeholder="Ej: Polera negra talla L, libro, perfume, audífonos..."
                      value={item.title}
                      onChange={(e) =>
                        handleWishChange(item.id, "title", e.target.value)
                      }
                      maxLength={180}
                      className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                    />
                    <div className="relative">
                      <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-300/60" />
                      <input
                        type="text"
                        placeholder="Link opcional de referencia (https://...)"
                        value={item.url || ""}
                        onChange={(e) =>
                          handleWishChange(item.id, "url", e.target.value)
                        }
                        className="w-full rounded-xl border border-white/15 bg-black/30 py-2 pl-9 pr-3 text-xs text-amber-200 placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {wishlist.length < 5 && (
              <button
                type="button"
                onClick={handleAddWish}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-400/50 bg-amber-400/10 px-4 py-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/20"
              >
                <Plus className="h-4 w-4" />
                Agregar otro deseo ({wishlist.length}/5)
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 px-6 py-4 text-base font-extrabold text-red-950 shadow-xl transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
          >
            <Sparkles className="h-5 w-5" />
            {isSubmitting
              ? "Inscribiéndote..."
              : "Inscribirme y guardar mi lista de deseos"}
          </button>
        </form>
      </div>
    </div>
  );
}

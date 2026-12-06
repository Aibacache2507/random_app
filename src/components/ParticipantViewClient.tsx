"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import {
  Gift,
  Sparkles,
  Calendar,
  MapPin,
  DollarSign,
  Plus,
  Trash2,
  ExternalLink,
  Save,
  Check,
  Clock,
  Heart,
  Link as LinkIcon,
  User,
  Phone,
  MessageCircle,
  Copy,
} from "lucide-react";
import { updateParticipantProfileAndWishlistAction } from "@/app/actions";
import {
  buildSelfSaveWhatsAppLink,
  formatDateCL,
  formatMoney,
} from "@/lib/format";
import { ParticipantPagePayload, WishlistItem } from "@/lib/types";

export function ParticipantViewClient({
  data,
}: {
  data: ParticipantPagePayload;
}) {
  const { participant, group, assignedTo } = data;

  // Control de animación de revelación
  const [stage, setStage] = useState<"welcome" | "opening" | "revealed">(
    "welcome"
  );

  // Estado de Datos Personales y Lista de Deseos
  const [myName, setMyName] = useState(participant.name);
  const [myPhone, setMyPhone] = useState(participant.phone || "");
  const [myWishlist, setMyWishlist] = useState<WishlistItem[]>(
    participant.wishlist.length > 0
      ? participant.wishlist
      : [{ id: "wish-1", title: "", url: "" }]
  );
  const [profileCompletedAt, setProfileCompletedAt] = useState<string | null>(
    participant.profile_completed_at
  );
  const [savingWishlist, setSavingWishlist] = useState(false);
  const [wishlistSaved, setWishlistSaved] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [copiedSelfLink, setCopiedSelfLink] = useState(false);

  const isDrawn = group.status === "drawn" && assignedTo !== null;

  const getPersonalFullUrl = () => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/p/${participant.token}`;
    }
    return `/p/${participant.token}`;
  };

  const handleCopySelfLink = async () => {
    try {
      await navigator.clipboard.writeText(getPersonalFullUrl());
      setCopiedSelfLink(true);
      setTimeout(() => setCopiedSelfLink(false), 3000);
    } catch {
      // ignore
    }
  };

  const triggerCelebrationConfetti = () => {
    try {
      const colors = ["#F59E0B", "#EF4444", "#10B981", "#FDE68A", "#FFFFFF"];
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.6 },
        colors,
      });
      setTimeout(() => {
        confetti({
          particleCount: 55,
          angle: 60,
          spread: 60,
          origin: { x: 0.1, y: 0.65 },
          colors,
        });
        confetti({
          particleCount: 55,
          angle: 120,
          spread: 60,
          origin: { x: 0.9, y: 0.65 },
          colors,
        });
      }, 280);
    } catch {
      // Fallback
    }
  };

  const handleRevealClick = () => {
    setStage("opening");
    setTimeout(() => {
      setStage("revealed");
      triggerCelebrationConfetti();
    }, 1150);
  };

  const handleAddWishItem = () => {
    if (myWishlist.length >= 5) return;
    setMyWishlist([
      ...myWishlist,
      { id: `wish-${Date.now()}`, title: "", url: "" },
    ]);
    setWishlistSaved(false);
  };

  const handleRemoveWishItem = (id: string) => {
    const next = myWishlist.filter((item) => item.id !== id);
    setMyWishlist(
      next.length > 0 ? next : [{ id: `wish-${Date.now()}`, title: "", url: "" }]
    );
    setWishlistSaved(false);
  };

  const handleWishChange = (
    id: string,
    field: "title" | "url",
    value: string
  ) => {
    setMyWishlist(
      myWishlist.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
    setWishlistSaved(false);
  };

  const handleSaveProfileAndWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWishlist(true);
    setWishlistError(null);
    setWishlistSaved(false);

    try {
      const res = await updateParticipantProfileAndWishlistAction(
        participant.token,
        {
          name: myName,
          phone: myPhone || null,
          items: myWishlist,
        }
      );
      if (!res.ok) {
        setWishlistError(res.error || "No se pudieron guardar tus datos.");
      } else {
        if (res.data) {
          setMyName(res.data.name);
          setMyPhone(res.data.phone || "");
          setMyWishlist(res.data.wishlist);
          setProfileCompletedAt(res.data.profile_completed_at);
        }
        setWishlistSaved(true);
        setTimeout(() => setWishlistSaved(false), 4000);
      }
    } finally {
      setSavingWishlist(false);
    }
  };

  const selfWhatsAppUrl = buildSelfSaveWhatsAppLink({
    participantName: myName || participant.name,
    groupName: group.name,
    personalUrl: getPersonalFullUrl(),
    phone: myPhone,
    currency: group.currency,
  });

  return (
    <div className="space-y-6 pb-10">
      {/* Tarjeta Principal: Bienvenida, Sorteo Pendiente o Revelación */}
      <div className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/95 via-red-950/90 to-emerald-950/95 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-300">
          🎄 Amigo Secreto
        </span>

        {/* Caso A: El sorteo aún no se realiza */}
        {!isDrawn && (
          <div className="mt-4 space-y-4">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/20 text-4xl">
              ⏳
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Hola <span className="text-amber-300">{myName}</span>, estás en{" "}
              <span className="text-amber-300">{group.name}</span>
            </h1>
            <div className="mx-auto max-w-md rounded-2xl border border-amber-400/40 bg-amber-500/15 p-4">
              <p className="flex items-center justify-center gap-2 text-base font-extrabold text-amber-200">
                <Clock className="h-5 w-5 text-amber-300" />
                El sorteo todavía no se realiza
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
                Completa abajo{" "}
                <strong>tus datos y tu lista de deseos</strong> para que el
                organizador vea que ya estás listo/a para el sorteo.
              </p>
            </div>
          </div>
        )}

        {/* Caso B: Sorteo realizado - Etapa 1: Pantalla de Bienvenida */}
        {isDrawn && stage === "welcome" && (
          <div className="mt-4 space-y-5">
            <h1 className="font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
              Hola <span className="text-amber-300">{myName}</span>, tienes un
              amigo secreto en{" "}
              <span className="text-amber-300">{group.name}</span>
            </h1>

            <p className="mx-auto max-w-sm text-sm text-amber-100/85">
              Toca la caja de regalo o el botón de abajo para abrir tu sobre
              navideño y descubrir a quién le regalas.
            </p>

            {/* Caja de regalo interactiva */}
            <div className="py-3">
              <button
                type="button"
                onClick={handleRevealClick}
                aria-label="Abrir caja de regalo"
                className="group relative mx-auto flex h-36 w-36 animate-float items-center justify-center rounded-3xl border-4 border-amber-300 bg-gradient-to-br from-red-600 to-red-800 shadow-2xl shadow-amber-500/30 transition hover:scale-105 active:scale-95"
              >
                <span className="pointer-events-none absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-amber-400/90" />
                <span className="pointer-events-none absolute inset-x-0 top-1/2 h-6 -translate-y-1/2 bg-amber-400/90" />
                <span className="relative z-10 text-6xl drop-shadow-lg transition-transform group-hover:scale-110">
                  🎁
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRevealClick}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 px-6 py-4 text-lg font-extrabold text-red-950 shadow-xl shadow-amber-500/25 transition hover:brightness-105 active:scale-[0.98]"
            >
              <Sparkles className="h-6 w-6" />
              Descubrir a quién le regalo
            </button>
          </div>
        )}

        {/* Caso B: Etapa 2: Animación de apertura de la caja de regalo */}
        {isDrawn && stage === "opening" && (
          <div className="my-8 flex flex-col items-center justify-center space-y-5 py-6">
            <div className="relative flex h-40 w-40 animate-shake items-center justify-center rounded-3xl border-4 border-amber-300 bg-gradient-to-br from-amber-400 to-red-600 shadow-2xl shadow-amber-400/50">
              <span className="text-7xl">🎁</span>
            </div>
            <p className="animate-pulse font-display text-xl font-bold text-amber-300">
              Abriendo tu regalo secreto... ✨❄️
            </p>
          </div>
        )}

        {/* Caso B: Etapa 3: Amigo Secreto Revelado */}
        {isDrawn && stage === "revealed" && assignedTo && (
          <div className="animate-popIn mt-5 space-y-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-amber-200/80">
                ¡Sorpresa, {myName}! Te tocó regalarle a:
              </p>

              <div className="my-3 rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-400/20 via-amber-300/25 to-amber-400/20 px-5 py-6 shadow-inner">
                <div className="mb-1 text-3xl">🎉🎁🎉</div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-amber-300 sm:text-4xl">
                  {assignedTo.name}
                </h2>
              </div>
            </div>

            {/* Lista de deseos de la persona asignada */}
            <div className="rounded-2xl border border-white/15 bg-black/35 p-4 text-left">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                <Heart className="h-4 w-4 fill-amber-400 text-amber-400" />
                Lista de deseos de {assignedTo.name}:
              </h3>

              {assignedTo.wishlist.length === 0 ? (
                <p className="mt-2.5 rounded-xl border border-dashed border-white/15 bg-white/5 p-3.5 text-center text-xs italic text-amber-100/75">
                  Aún no ha escrito su lista
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {assignedTo.wishlist.map((item, idx) => (
                    <li
                      key={item.id || idx}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-sm sm:flex-row sm:items-center"
                    >
                      <span className="font-bold text-white">
                        🎁 {item.title}
                      </span>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs font-extrabold text-amber-300 transition hover:bg-amber-400/30"
                        >
                          Ver link
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Datos del evento (Presupuesto máximo, fecha y lugar) */}
        <div className="mt-6 border-t border-white/15 pt-5 text-left">
          <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
            📌 Datos del evento ({group.name})
          </p>
          <div className="grid grid-cols-1 gap-2.5 rounded-2xl bg-black/30 p-3.5 text-xs sm:grid-cols-3">
            <div className="flex items-center gap-2.5">
              <DollarSign className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="text-amber-200/70">Presupuesto máximo</p>
                <p className="text-sm font-extrabold text-amber-300">
                  {formatMoney(group.budget_amount, group.currency)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Calendar className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="text-amber-200/70">Fecha</p>
                <p className="font-bold text-white capitalize">
                  {formatDateCL(group.event_date)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5 shrink-0 text-amber-400" />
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
        </div>
      </div>

      {/* Sección 4: "Mis datos y mi lista de deseos" */}
      <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-emerald-950/95 to-red-950/95 p-5 shadow-2xl backdrop-blur-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                <Gift className="h-5 w-5 text-amber-400" />
                Mis datos y mi lista de deseos
              </h2>
              {profileCompletedAt ? (
                <span className="rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
                  ✓ Completado
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                  Pendiente de guardar
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-amber-200/80">
              Confirma tu nombre, tu WhatsApp opcional y escribe al menos 1 idea
              de regalo (hasta 5 ítems con link opcional).
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-300">
            {myWishlist.length}/5 deseos
          </span>
        </div>

        {wishlistError && (
          <div className="mt-4 rounded-xl border border-red-400 bg-red-950/80 p-3 text-xs font-bold text-red-100">
            ⚠️ {wishlistError}
          </div>
        )}

        {wishlistSaved && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400 bg-emerald-950/80 p-3 text-xs font-bold text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            ¡Tus datos y tu lista de deseos se guardaron! El organizador y tu
            amigo secreto ya verán tu lista actualizada.
          </div>
        )}

        <form onSubmit={handleSaveProfileAndWishlist} className="mt-4 space-y-4">
          {/* Sub-bloque: Nombre y Teléfono */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/15 bg-black/25 p-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                <User className="h-3.5 w-3.5 text-amber-400" />
                Mi nombre o apodo <span className="text-amber-400">*</span>
              </label>
              <input
                type="text"
                required
                value={myName}
                onChange={(e) => {
                  setMyName(e.target.value);
                  setWishlistSaved(false);
                }}
                placeholder="Tu nombre o apodo"
                className="w-full rounded-xl border border-white/20 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                <Phone className="h-3.5 w-3.5 text-amber-400" />
                Mi teléfono WhatsApp (opcional)
              </label>
              <input
                type="tel"
                value={myPhone}
                onChange={(e) => {
                  setMyPhone(e.target.value);
                  setWishlistSaved(false);
                }}
                placeholder="Ej: +52..., +34..., +56..., +57..."
                className="w-full rounded-xl border border-white/20 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Sub-bloque: Ítems de Lista de Deseos */}
          <div className="space-y-2.5">
            {myWishlist.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/15 bg-black/30 p-3.5"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-amber-300">
                    Deseo #{idx + 1} {idx === 0 && "(obligatorio)"}
                  </span>
                  {myWishlist.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveWishItem(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-300 hover:bg-red-500/20"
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
                    placeholder="Ej: Libro de ciencia ficción, audífonos, polera talla M..."
                    value={item.title}
                    onChange={(e) =>
                      handleWishChange(item.id, "title", e.target.value)
                    }
                    maxLength={180}
                    className="w-full rounded-xl border border-white/20 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                  />

                  <div className="relative">
                    <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-300/60" />
                    <input
                      type="text"
                      placeholder="Link de referencia opcional (https://...)"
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

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            {myWishlist.length < 5 && (
              <button
                type="button"
                onClick={handleAddWishItem}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-amber-400/50 bg-amber-400/10 px-4 py-3.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/20 sm:w-1/2"
              >
                <Plus className="h-4 w-4" />
                Agregar otro deseo ({myWishlist.length}/5)
              </button>
            )}

            <button
              type="submit"
              disabled={savingWishlist}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-red-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.99] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingWishlist
                ? "Guardando..."
                : "Guardar mis datos y lista de deseos"}
            </button>
          </div>
        </form>

        {/* Bloque para que el integrante guarde o se auto-envíe su link personal */}
        <div className="mt-5 border-t border-white/10 pt-4">
          <p className="mb-2 text-xs font-bold text-amber-200/80">
            📌 Guarda tu link personal para volver a entrar cuando quieras:
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a
              href={selfWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366]/20 border border-[#25D366]/50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-200 transition hover:bg-[#25D366]/30"
            >
              <MessageCircle className="h-4 w-4" />
              Guardar link en mi WhatsApp
            </a>
            <button
              type="button"
              onClick={handleCopySelfLink}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              {copiedSelfLink ? (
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
      </div>
    </div>
  );
}

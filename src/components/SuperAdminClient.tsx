"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Users,
  FolderKanban,
  CheckCircle2,
  Clock,
  Gift,
  Search,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  LogOut,
  Eye,
  Calendar,
  DollarSign,
} from "lucide-react";
import {
  deleteGroupBySuperAdminAction,
  getSuperAdminDashboardAction,
} from "@/app/actions";
import { formatCLP, formatDateCL } from "@/lib/format";
import { SuperAdminDashboardPayload, SuperAdminGroupItem } from "@/lib/types";

export function SuperAdminClient() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dashboard, setDashboard] =
    useState<SuperAdminDashboardPayload | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);

  const getOrigin = () => {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return process.env.NEXT_PUBLIC_SITE_URL || "https://randomapp-neon.vercel.app";
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // ignore
    }
  };

  const loadDashboard = async (pwd: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getSuperAdminDashboardAction(pwd);
      if (!res.ok || !res.data) {
        setErrorMsg(res.error || "Contraseña incorrecta.");
        return false;
      }
      setDashboard(res.data);
      setIsAuthenticated(true);
      return true;
    } catch {
      setErrorMsg("Error de conexión al cargar el Super Admin.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    await loadDashboard(password.trim());
  };

  const handleRefresh = async () => {
    if (!password) return;
    await loadDashboard(password);
  };

  const handleDeleteGroup = async (group: SuperAdminGroupItem) => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de eliminar permanentemente el grupo "${group.name}" y sus ${group.participant_count} participante(s)? Esta acción no se puede deshacer.`
    );
    if (!confirmDelete) return;

    setDeletingGroupId(group.id);
    setErrorMsg(null);
    try {
      const res = await deleteGroupBySuperAdminAction(password, group.id);
      if (!res.ok) {
        setErrorMsg(res.error || "No se pudo eliminar el grupo.");
      } else {
        await loadDashboard(password);
      }
    } finally {
      setDeletingGroupId(null);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPassword("");
    setDashboard(null);
    setErrorMsg(null);
  };

  // Pantalla de acceso con Contraseña Maestra
  if (!isAuthenticated || !dashboard) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-4">
        <div className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/95 to-emerald-950/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-red-950 shadow-lg">
              <ShieldCheck className="h-9 w-9" />
            </div>
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Acceso Restringido
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold text-white">
              Panel de Super Admin
            </h1>
            <p className="mt-1 text-xs text-amber-100/80">
              Ingresa la contraseña maestra para ver estadísticas globales,
              grupos creados y recuperar links.
            </p>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-400 bg-red-950/80 p-3 text-center text-xs font-bold text-red-100">
              ⚠️ {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                Contraseña de Super Admin
              </label>
              <input
                type="password"
                required
                placeholder="Ingresa tu clave maestra..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-white/20 bg-black/40 px-4 py-3.5 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-4 text-sm font-extrabold text-red-950 shadow-xl transition hover:brightness-105 disabled:opacity-50"
            >
              <ShieldCheck className="h-5 w-5" />
              {loading ? "Verificando..." : "Entrar al Super Admin"}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href="/"
              className="text-xs font-bold text-amber-200/70 hover:text-amber-200 hover:underline"
            >
              ← Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { kpis, groups } = dashboard;
  const origin = getOrigin();

  const filteredGroups = groups.filter((g) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchGroup =
      g.name.toLowerCase().includes(q) ||
      (g.event_place && g.event_place.toLowerCase().includes(q));
    const matchParticipant = g.participants.some(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.phone && p.phone.toLowerCase().includes(q))
    );
    return matchGroup || matchParticipant;
  });

  return (
    <div className="space-y-6 pb-10">
      {/* Cabecera Super Admin */}
      <div className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/95 to-emerald-950/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-red-950 shadow-lg">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                ⚡ Super Admin Global
              </span>
              <h1 className="font-display text-2xl font-bold text-white">
                Estadísticas y Grupos
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-extrabold text-amber-200 transition hover:bg-white/20"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs font-extrabold text-red-200 transition hover:bg-red-900/70"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* KPIs Globales */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5">
            <div className="flex items-center gap-2 text-amber-300">
              <FolderKanban className="h-4 w-4" />
              <span className="text-xs font-bold">Total Grupos</span>
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">
              {kpis.total_groups}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-200/75">
              {kpis.drawn_groups} sorteados • {kpis.draft_groups} en borrador
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5">
            <div className="flex items-center gap-2 text-emerald-300">
              <Users className="h-4 w-4" />
              <span className="text-xs font-bold">Total Usuarios</span>
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">
              {kpis.total_participants}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-200/75">
              {kpis.participants_opened_link} abrieron su link
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5">
            <div className="flex items-center gap-2 text-amber-300">
              <Gift className="h-4 w-4" />
              <span className="text-xs font-bold">Datos y Deseos</span>
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-300">
              {kpis.participants_completed_profile}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-200/75">
              {kpis.total_wishes} deseo(s) guardados
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5">
            <div className="flex items-center gap-2 text-amber-300">
              <Eye className="h-4 w-4" />
              <span className="text-xs font-bold">Vieron Sorteo</span>
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold text-amber-300">
              {kpis.participants_viewed_draw}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-200/75">
              De {kpis.total_participants} integrante(s)
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-400 bg-red-950/90 p-4 text-xs font-bold text-red-100">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Listado y Buscador de Grupos */}
      <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-emerald-950/95 to-red-950/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Todos los Grupos ({filteredGroups.length})
            </h2>
            <p className="text-xs text-amber-200/80">
              Busca por nombre de grupo o participante para recuperar links o
              eliminar grupos de prueba.
            </p>
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-300/70" />
            <input
              type="text"
              placeholder="Buscar grupo o persona..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-black/40 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 p-8 text-center text-sm text-amber-100/70">
              No se encontraron grupos registrados.
            </div>
          ) : (
            filteredGroups.map((g) => {
              const isExpanded = expandedGroupId === g.id;
              const adminLink = `${origin}/admin/${g.admin_token}`;
              const inviteLink = g.invite_token
                ? `${origin}/unirse/${g.invite_token}`
                : null;
              const createdDateStr = new Date(g.created_at).toLocaleDateString(
                "es-CL",
                {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );

              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-white/15 bg-black/35 p-4 transition hover:border-amber-400/40"
                >
                  {/* Fila principal del grupo */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-white">
                          {g.name}
                        </h3>
                        {g.status === "drawn" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Sorteado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                            <Clock className="h-3 w-3" />
                            En borrador
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-amber-200/75">
                        <span>📅 Creado: {createdDateStr}</span>
                        <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                          <DollarSign className="h-3.5 w-3.5" />
                          {formatCLP(g.budget_amount)}
                        </span>
                        {g.event_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            Evento: {formatDateCL(g.event_date)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGroupId(isExpanded ? null : g.id)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-extrabold text-amber-200 transition hover:bg-white/20"
                      >
                        {isExpanded ? "Ocultar detalle" : "Ver links y usuarios"}
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={deletingGroupId === g.id}
                        onClick={() => handleDeleteGroup(g)}
                        title="Eliminar grupo"
                        className="rounded-xl border border-red-400/30 bg-red-500/15 p-2 text-red-300 transition hover:bg-red-500/30 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Resumen de métricas del grupo */}
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                    <span className="rounded-lg bg-white/10 px-2.5 py-1 font-bold text-white">
                      👥 {g.participant_count} integrante(s)
                    </span>
                    <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                      🔗 {g.opened_count}/{g.participant_count} abrieron link
                    </span>
                    <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-bold text-amber-200">
                      🎁 {g.completed_count}/{g.participant_count} llenaron
                      datos/deseos
                    </span>
                    {g.status === "drawn" && (
                      <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 font-bold text-amber-300">
                        👀 {g.viewed_draw_count}/{g.participant_count} vieron
                        sorteo
                      </span>
                    )}
                  </div>

                  {/* Panel expandido: Recuperar Link de Admin, Link de Invitación y Links de Participantes */}
                  {isExpanded && (
                    <div className="mt-4 space-y-4 rounded-2xl border border-amber-400/30 bg-black/50 p-4">
                      {/* Links del Grupo */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                            👑 Link de Administrador del Grupo
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(`admin-${g.id}`, adminLink)
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-red-950"
                            >
                              {copiedKey === `admin-${g.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  ¡Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copiar link Admin
                                </>
                              )}
                            </button>
                            <Link
                              href={`/admin/${g.admin_token}`}
                              target="_blank"
                              className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20"
                              title="Abrir panel de admin"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </div>
                        </div>

                        {inviteLink && (
                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                              🔗 Link General de Invitación (
                              {g.invite_enabled ? "Abierto" : "Cerrado"})
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(`invite-${g.id}`, inviteLink)
                                }
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-extrabold text-emerald-200"
                              >
                                {copiedKey === `invite-${g.id}` ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    ¡Copiado!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    Copiar link Invitación
                                  </>
                                )}
                              </button>
                              <Link
                                href={`/unirse/${g.invite_token}`}
                                target="_blank"
                                className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20"
                                title="Abrir link de invitación"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Tabla de integrantes del grupo */}
                      <div>
                        <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          Integrantes del grupo ({g.participants.length}):
                        </p>
                        {g.participants.length === 0 ? (
                          <p className="text-xs italic text-white/50">
                            Este grupo aún no tiene integrantes registrados.
                          </p>
                        ) : (
                          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/40">
                            {g.participants.map((p) => {
                              const pUrl = `${origin}/p/${p.token}`;
                              return (
                                <div
                                  key={p.id}
                                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                                >
                                  <div>
                                    <p className="font-extrabold text-white">
                                      {p.name}{" "}
                                      {p.phone && (
                                        <span className="font-normal text-amber-200/75">
                                          ({p.phone})
                                        </span>
                                      )}
                                    </p>
                                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
                                      <span
                                        className={`rounded px-1.5 py-0.5 font-bold ${
                                          p.link_opened_at
                                            ? "bg-emerald-500/20 text-emerald-300"
                                            : "bg-white/10 text-white/50"
                                        }`}
                                      >
                                        {p.link_opened_at
                                          ? "✓ Abrió link"
                                          : "No abrió link"}
                                      </span>
                                      <span
                                        className={`rounded px-1.5 py-0.5 font-bold ${
                                          p.profile_completed_at
                                            ? "bg-emerald-500/25 text-emerald-200"
                                            : "bg-amber-500/20 text-amber-300"
                                        }`}
                                      >
                                        {p.profile_completed_at
                                          ? `✓ ${p.wishlist_count} deseo(s)`
                                          : "Sin deseos"}
                                      </span>
                                      {g.status === "drawn" && (
                                        <span
                                          className={`rounded px-1.5 py-0.5 font-bold ${
                                            p.viewed_at
                                              ? "bg-amber-400/25 text-amber-200"
                                              : "bg-red-500/25 text-red-200"
                                          }`}
                                        >
                                          {p.viewed_at
                                            ? "✓ Vio sorteo"
                                            : "Pendiente sorteo"}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopy(`part-${p.id}`, pUrl)
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                                    >
                                      {copiedKey === `part-${p.id}` ? (
                                        <>
                                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                                          Copiado
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3.5 w-3.5" />
                                          Copiar link
                                        </>
                                      )}
                                    </button>
                                    <Link
                                      href={`/p/${p.token}`}
                                      target="_blank"
                                      className="rounded-lg border border-white/20 bg-white/10 p-1.5 text-white hover:bg-white/20"
                                      title="Abrir link de participante"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

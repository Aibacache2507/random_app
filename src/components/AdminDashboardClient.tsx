"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  UserPlus,
  Trash2,
  Edit3,
  Shuffle,
  MessageCircle,
  Eye,
  EyeOff,
  AlertTriangle,
  Calendar,
  MapPin,
  DollarSign,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Settings,
  Save,
  X,
  Gift,
  Link2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Lock,
  ShieldCheck,
  RefreshCw,
  Globe,
} from "lucide-react";
import {
  addParticipantAction,
  deleteParticipantAction,
  getAdminAssignmentsAction,
  performDrawAction,
  requestAdminViewPermissionAction,
  toggleInviteLinkAction,
  updateGroupDetailsAction,
  updateParticipantAction,
} from "@/app/actions";
import {
  SUPPORTED_COUNTRIES,
  SUPPORTED_CURRENCIES,
  buildGroupInviteWhatsAppLink,
  buildPreDrawParticipantWhatsAppLink,
  buildSupportViewResultsWhatsAppLink,
  buildWhatsAppLink,
  formatDateCL,
  formatIntegerDigits,
  formatMoney,
  parseAmountInput,
} from "@/lib/format";
import {
  AdminDashboardPayload,
  AssignmentPairView,
  ParticipantAdminView,
} from "@/lib/types";

export function AdminDashboardClient({
  initialData,
}: {
  initialData: AdminDashboardPayload;
}) {
  const { group, adminToken, participants } = initialData;

  // Estados para copiar links
  const [copiedAdmin, setCopiedAdmin] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedParticipantId, setCopiedParticipantId] = useState<string | null>(
    null
  );

  // Estado del Link General de Invitación
  const [inviteEnabled, setInviteEnabled] = useState<boolean>(
    group.invite_enabled !== false
  );
  const [togglingInvite, setTogglingInvite] = useState(false);

  // Estado formulario agregar participante
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [addingParticipant, setAddingParticipant] = useState(false);

  // Estado edición participante
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingParticipant, setSavingParticipant] = useState(false);

  // Estado desplegable para ver datos y lista de deseos de un integrante
  const [expandedWishlistId, setExpandedWishlistId] = useState<string | null>(
    null
  );

  // Estado edición de datos del grupo
  const [editingGroup, setEditingGroup] = useState(false);
  const [groupName, setGroupName] = useState(group.name);
  const [groupCountry, setGroupCountry] = useState(group.country || "");
  const [groupCurrency, setGroupCurrency] = useState(group.currency || "USD");
  const [groupBudget, setGroupBudget] = useState<number | null>(
    group.budget_amount
  );
  const [groupDate, setGroupDate] = useState(group.event_date || "");
  const [groupPlace, setGroupPlace] = useState(group.event_place || "");
  const [groupNotes, setGroupNotes] = useState(group.notes || "");
  const [savingGroup, setSavingGroup] = useState(false);

  // Estado sorteo y modales de confirmación
  const [showDrawConfirm, setShowDrawConfirm] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [redrawNotice, setRedrawNotice] = useState<boolean>(
    Boolean(group.needs_redraw)
  );

  // Estado "Permitir ver resultados" (controlado por Super Admin / Soporte) y doble confirmación
  const allowView = group.allow_admin_view;
  const [viewRequestedAt, setViewRequestedAt] = useState<string | null>(
    group.view_results_requested_at || null
  );
  const [showSupportBox, setShowSupportBox] = useState<boolean>(
    Boolean(group.view_results_requested_at && !group.allow_admin_view)
  );
  const [requestingSupport, setRequestingSupport] = useState(false);
  const [spoilerStep, setSpoilerStep] = useState<0 | 1 | 2>(0);
  const [assignments, setAssignments] = useState<AssignmentPairView[] | null>(
    null
  );
  const [loadingAssignments, setLoadingAssignments] = useState(false);

  // Mensajes de feedback/error
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "warning";
    text: string;
  } | null>(null);

  const getOrigin = () => {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  };

  const adminUrl = `${getOrigin()}/admin/${adminToken}`;
  const inviteUrl = group.invite_token
    ? `${getOrigin()}/unirse/${group.invite_token}`
    : null;

  const getParticipantUrl = (pToken: string) => {
    return `${getOrigin()}/p/${pToken}`;
  };

  const handleCopyAdminLink = async () => {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedAdmin(true);
      setTimeout(() => setCopiedAdmin(false), 3000);
    } catch {
      // ignore
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 3000);
    } catch {
      // ignore
    }
  };

  const handleCopyParticipantLink = async (p: ParticipantAdminView) => {
    try {
      await navigator.clipboard.writeText(getParticipantUrl(p.token));
      setCopiedParticipantId(p.id);
      setTimeout(() => setCopiedParticipantId(null), 2500);
    } catch {
      // ignore
    }
  };

  const handleToggleInviteLink = async (checked: boolean) => {
    setTogglingInvite(true);
    setFeedback(null);
    try {
      const res = await toggleInviteLinkAction(adminToken, checked);
      if (res.ok) {
        setInviteEnabled(checked);
      } else {
        setFeedback({
          type: "error",
          text: res.error || "No se pudo cambiar el estado del link.",
        });
      }
    } finally {
      setTogglingInvite(false);
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!newName.trim()) return;

    setAddingParticipant(true);
    try {
      const res = await addParticipantAction(adminToken, {
        name: newName,
        phone: newPhone || null,
      });

      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error || "Error al agregar participante.",
        });
      } else {
        setNewName("");
        setNewPhone("");
        if (res.data?.addedAfterDraw) {
          setRedrawNotice(true);
          setFeedback({
            type: "warning",
            text: "Participante agregado. Como el sorteo ya se había realizado, debes volver a sortear para incluirlo.",
          });
        }
      }
    } finally {
      setAddingParticipant(false);
    }
  };

  const startEditParticipant = (p: ParticipantAdminView) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditPhone(p.phone || "");
  };

  const handleSaveParticipant = async (participantId: string) => {
    if (!editName.trim()) return;
    setSavingParticipant(true);
    setFeedback(null);
    try {
      const res = await updateParticipantAction(adminToken, participantId, {
        name: editName,
        phone: editPhone || null,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error || "No se pudo editar el participante.",
        });
      } else {
        setEditingId(null);
      }
    } finally {
      setSavingParticipant(false);
    }
  };

  const handleDeleteParticipant = async (p: ParticipantAdminView) => {
    const confirmMsg =
      group.status === "drawn"
        ? `¿Eliminar a "${p.name}"? Como el sorteo ya se hizo, tendrás que volver a sortear.`
        : `¿Eliminar a "${p.name}" del grupo?`;

    if (!window.confirm(confirmMsg)) return;

    setFeedback(null);
    const res = await deleteParticipantAction(adminToken, p.id);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo eliminar al participante.",
      });
    } else if (res.data?.deletedAfterDraw) {
      setRedrawNotice(true);
      setAssignments(null);
      setFeedback({
        type: "warning",
        text: `Se eliminó a ${p.name}. Es obligatorio volver a sortear para reasignar los amigos secretos.`,
      });
    }
  };

  const handleSaveGroupDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGroup(true);
    setFeedback(null);
    try {
      const res = await updateGroupDetailsAction(adminToken, {
        name: groupName,
        country: groupCountry || null,
        budgetAmount: groupBudget ?? 0,
        currency: groupCurrency,
        eventDate: groupDate || null,
        eventPlace: groupPlace || null,
        notes: groupNotes || null,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error || "No se pudo actualizar el grupo.",
        });
      } else {
        setEditingGroup(false);
        setFeedback({
          type: "success",
          text: "Datos del grupo actualizados correctamente.",
        });
      }
    } finally {
      setSavingGroup(false);
    }
  };

  const handleConfirmDraw = async () => {
    setIsDrawing(true);
    setFeedback(null);
    try {
      const res = await performDrawAction(adminToken);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error || "No se pudo realizar el sorteo.",
        });
      } else {
        setShowDrawConfirm(false);
        setRedrawNotice(false);
        setInviteEnabled(false); // El sorteo cierra automáticamente el link general
        setAssignments(null);
        setSpoilerStep(0);
        setFeedback({
          type: "success",
          text: "🎁 ¡Sorteo realizado con éxito! El link general de inscripción se cerró automáticamente. Ya puedes enviar a cada participante su link personal por WhatsApp.",
        });
      }
    } finally {
      setIsDrawing(false);
    }
  };

  const handleRequestAllowView = async () => {
    if (allowView) return;
    setRequestingSupport(true);
    setFeedback(null);
    try {
      const res = await requestAdminViewPermissionAction(adminToken);
      if (res.ok && res.data) {
        if (res.data.alreadyAuthorized) {
          window.location.reload();
          return;
        }
        setViewRequestedAt(res.data.requestedAt);
        setShowSupportBox(true);
      } else {
        setShowSupportBox(true);
        setFeedback({
          type: "error",
          text: res.error || "No se pudo registrar la solicitud.",
        });
      }
    } finally {
      setRequestingSupport(false);
    }
  };

  const handleLoadAssignments = async () => {
    setLoadingAssignments(true);
    setFeedback(null);
    try {
      const res = await getAdminAssignmentsAction(adminToken);
      if (!res.ok || !res.data) {
        setFeedback({
          type: "error",
          text: res.error || "No se pudieron cargar las asignaciones.",
        });
      } else {
        setAssignments(res.data);
        setSpoilerStep(0);
      }
    } finally {
      setLoadingAssignments(false);
    }
  };

  const isDrawn = group.status === "drawn";
  const canDraw = participants.length >= 3;

  // Contadores de seguimiento
  const openedLinkCount = participants.filter((p) =>
    Boolean(p.link_opened_at)
  ).length;
  const completedProfileCount = participants.filter((p) =>
    Boolean(p.profile_completed_at)
  ).length;
  const viewedDrawCount = participants.filter((p) =>
    Boolean(p.viewed_at)
  ).length;

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera y aviso de link de administrador */}
      <div className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/95 to-emerald-950/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              👑 Panel de Organizador
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {group.name}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setEditingGroup(!editingGroup)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-white/20"
          >
            <Settings className="h-4 w-4" />
            {editingGroup ? "Cerrar edición" : "Editar grupo"}
          </button>
        </div>

        {/* Resumen de datos del grupo */}
        {!editingGroup ? (
          <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl bg-black/30 p-3.5 text-xs sm:grid-cols-3">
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
                <p className="text-amber-200/70">Fecha del evento</p>
                <p className="font-bold text-white capitalize">
                  {formatDateCL(group.event_date)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="text-amber-200/70">Lugar{group.country ? ` (${group.country})` : ""}</p>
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
        ) : (
          /* Formulario Editar Datos del Grupo */
          <form
            onSubmit={handleSaveGroupDetails}
            className="mt-4 space-y-3 rounded-2xl border border-amber-400/40 bg-black/40 p-4"
          >
            <h3 className="text-sm font-bold text-amber-300">
              Editar datos del grupo
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Nombre del grupo
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-amber-100">
                  <Globe className="h-3.5 w-3.5 text-amber-400" />
                  País
                </label>
                <select
                  value={groupCountry}
                  onChange={(e) => setGroupCountry(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm font-bold text-amber-200"
                >
                  <option value="" className="bg-emerald-950 text-white/60">
                    Selecciona país...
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Divisa
                </label>
                <select
                  value={groupCurrency}
                  onChange={(e) => setGroupCurrency(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm font-bold text-amber-200"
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
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Presupuesto ({groupCurrency})
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="Ingresa el monto"
                  value={formatIntegerDigits(groupBudget, groupCurrency)}
                  onChange={(e) =>
                    setGroupBudget(parseAmountInput(e.target.value))
                  }
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm font-bold text-amber-300"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Fecha
                </label>
                <input
                  type="date"
                  value={groupDate}
                  onChange={(e) => setGroupDate(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Lugar
                </label>
                <input
                  type="text"
                  value={groupPlace}
                  onChange={(e) => setGroupPlace(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-amber-100">
                Notas opcionales
              </label>
              <textarea
                rows={2}
                value={groupNotes}
                onChange={(e) => setGroupNotes(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingGroup(false)}
                className="rounded-xl px-3 py-2 text-xs font-bold text-white/70 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingGroup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-red-950"
              >
                <Save className="h-4 w-4" />
                {savingGroup ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        )}

        {/* Caja recordatorio del link de administrador */}
        <div className="mt-4 rounded-2xl border border-amber-400/50 bg-amber-500/15 p-3.5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <p className="text-xs font-extrabold text-amber-200">
                  Guarda este link, es la única forma de administrar tu grupo
                </p>
                <p className="text-[11px] text-amber-100/80">
                  No lo compartas con los demás participantes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyAdminLink}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-red-950 shadow transition hover:bg-amber-300"
            >
              {copiedAdmin ? (
                <>
                  <Check className="h-4 w-4" />
                  ¡Link copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar link de admin
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* NUEVA SECCIÓN: Link General de Invitación para que los integrantes se inscriban solos */}
      {inviteUrl && (
        <div className="rounded-3xl border border-emerald-400/40 bg-gradient-to-b from-emerald-950/95 to-black/60 p-5 shadow-xl backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/20 text-emerald-300">
                <Link2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-white">
                    Link General de Invitación al Grupo
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      inviteEnabled
                        ? "bg-emerald-500/25 text-emerald-300"
                        : "bg-red-500/25 text-red-300"
                    }`}
                  >
                    {inviteEnabled ? "Abierto" : "Cerrado"}
                  </span>
                </div>
                <p className="text-xs text-amber-100/80">
                  Compártelo en tu grupo de WhatsApp para que cada integrante
                  ingrese su nombre, teléfono y lista de deseos por su cuenta.
                </p>
              </div>
            </div>

            {/* Interruptor para abrir/cerrar link de invitación manualmente */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-amber-200/80">
                {inviteEnabled ? "Permitir inscripciones" : "Link cerrado"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={inviteEnabled}
                disabled={togglingInvite}
                onClick={() => handleToggleInviteLink(!inviteEnabled)}
                className={`relative inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                  inviteEnabled ? "bg-emerald-400" : "bg-white/20"
                }`}
                style={{ width: "52px" }}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-emerald-950 shadow transition-transform ${
                    inviteEnabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {inviteEnabled ? (
            <div className="mt-4 space-y-3">
              <div className="break-all rounded-xl border border-white/15 bg-black/40 p-3 font-mono text-xs text-emerald-200 select-all">
                {inviteUrl}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={buildGroupInviteWhatsAppLink({
                    groupName: group.name,
                    inviteUrl,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-extrabold text-emerald-950 shadow-md transition hover:brightness-105"
                >
                  <MessageCircle className="h-4 w-4 fill-emerald-950" />
                  Compartir invitación por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-white/20"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-300" />
                      ¡Link de invitación copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copiar link de invitación
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-amber-200/75">
              🔒 El link general de invitación está cerrado (se cierra
              automáticamente al realizar el sorteo). Puedes volver a abrirlo
              con el interruptor de arriba si necesitas que alguien más se
              inscriba.
            </p>
          )}
        </div>
      )}

      {/* Aviso si se agregó o eliminó participante después del sorteo */}
      {(redrawNotice || group.needs_redraw) && (
        <div className="animate-popIn rounded-2xl border-2 border-amber-400 bg-amber-950/90 p-4 shadow-xl">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
            <div className="flex-1">
              <p className="text-sm font-extrabold text-amber-200">
                ¡Atención! Cambiaste la lista de participantes después del
                sorteo
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                Para que todos tengan amigo secreto asignado correctamente y
                nadie quede fuera, debes presionar{" "}
                <strong>&ldquo;Volver a sortear&rdquo;</strong>. Los links
                personales siguen siendo los mismos, pero las asignaciones
                cambiarán.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mensajes de feedback */}
      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-sm font-bold shadow-lg ${
            feedback.type === "error"
              ? "border-red-400 bg-red-950/90 text-red-100"
              : feedback.type === "warning"
              ? "border-amber-400 bg-amber-950/90 text-amber-100"
              : "border-emerald-400 bg-emerald-950/90 text-emerald-100"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sección Participantes y Seguimiento en Tiempo Real */}
      <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-emerald-950/90 to-red-950/90 p-5 shadow-2xl backdrop-blur-md">
        <div className="border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Integrantes ({participants.length})
              </h2>
              <p className="text-xs text-amber-200/80">
                Mínimo 3 participantes para sortear. Agrega cupos individuales o
                comparte el link de invitación.
              </p>
            </div>
          </div>

          {/* Resumen de los 3 estados de seguimiento */}
          {participants.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5 text-xs">
                <p className="text-amber-200/70">1. Abrieron su link</p>
                <p className="mt-0.5 text-sm font-extrabold text-white">
                  {openedLinkCount} / {participants.length}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5 text-xs">
                <p className="text-amber-200/70">2. Datos y deseos listos</p>
                <p className="mt-0.5 text-sm font-extrabold text-emerald-300">
                  {completedProfileCount} / {participants.length}
                </p>
              </div>
              {isDrawn && (
                <div className="col-span-2 rounded-xl border border-white/10 bg-black/30 p-2.5 text-xs sm:col-span-1">
                  <p className="text-amber-200/70">3. Vieron su amigo secreto</p>
                  <p className="mt-0.5 text-sm font-extrabold text-amber-300">
                    {viewedDrawCount} / {participants.length}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Formulario agregar participante manual / cupo individual */}
        <form
          onSubmit={handleAddParticipant}
          className="mt-4 rounded-2xl border border-white/15 bg-black/25 p-3.5"
        >
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
            <UserPlus className="h-4 w-4" />
            Crear link individual para un integrante
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              required
              placeholder="Nombre o cupo (ej: Matías o Integrante 1)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-xl border border-white/20 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none sm:col-span-5"
            />
            <input
              type="tel"
              placeholder="WhatsApp opcional (ej: +52..., +34..., +56...)"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              className="rounded-xl border border-white/20 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none sm:col-span-4"
            />
            <button
              type="submit"
              disabled={addingParticipant}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-red-950 shadow transition hover:bg-amber-300 active:scale-[0.99] disabled:opacity-50 sm:col-span-3"
            >
              <UserPlus className="h-4 w-4" />
              {addingParticipant ? "..." : "Agregar"}
            </button>
          </div>
        </form>

        {/* Lista de participantes con sus 3 estados, ver deseos y compartir link */}
        <div className="mt-4 space-y-3">
          {participants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 p-6 text-center text-sm text-amber-100/70">
              Aún no hay integrantes en el grupo. Agrega al menos 3 personas
              arriba o comparte el Link General de Invitación.
            </div>
          ) : (
            participants.map((p, index) => {
              const personalUrl = getParticipantUrl(p.token);
              const waUrl = isDrawn
                ? buildWhatsAppLink({
                    participantName: p.name,
                    groupName: group.name,
                    personalUrl,
                    phone: p.phone,
                    currency: group.currency,
                  })
                : buildPreDrawParticipantWhatsAppLink({
                    participantName: p.name,
                    groupName: group.name,
                    personalUrl,
                    phone: p.phone,
                    currency: group.currency,
                  });

              const isEditing = editingId === p.id;
              const hasOpenedLink = Boolean(p.link_opened_at);
              const hasCompletedData = Boolean(p.profile_completed_at);
              const hasViewedDraw = Boolean(p.viewed_at);
              const isWishlistOpen = expandedWishlistId === p.id;

              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-white/15 bg-black/30 p-4 transition hover:border-amber-400/40"
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nombre"
                          className="rounded-xl border border-white/20 bg-black/50 px-3 py-2 text-sm text-white"
                        />
                        <input
                          type="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="WhatsApp opcional (ej: +52..., +34..., +56...)"
                          className="rounded-xl border border-white/20 bg-black/50 px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/10"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={savingParticipant}
                          onClick={() => handleSaveParticipant(p.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-red-950"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Guardar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-xs font-extrabold text-amber-300">
                            {index + 1}
                          </span>
                          <div>
                            <h3 className="text-base font-extrabold text-white">
                              {p.name}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/75">
                              {p.phone ? (
                                <span>📱 {p.phone}</span>
                              ) : (
                                <span className="text-white/40">
                                  Sin teléfono
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditParticipant(p)}
                            title="Editar participante"
                            className="rounded-xl p-2 text-amber-200/70 transition hover:bg-white/10 hover:text-white"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteParticipant(p)}
                            title="Eliminar participante"
                            className="rounded-xl p-2 text-red-300/70 transition hover:bg-red-500/20 hover:text-red-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* 3 Etiquetas de Estado Separadas */}
                      <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                        {/* Estado 1: Abrió el link */}
                        {hasOpenedLink ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            1. Abrió link
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-amber-200/70">
                            <Clock className="h-3 w-3" />
                            1. No ha abierto link
                          </span>
                        )}

                        {/* Estado 2: Llenado de datos y lista de deseos */}
                        {hasCompletedData ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-1 text-[11px] font-extrabold text-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            2. Datos y deseos listos ({p.wishlist_count})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                            <Clock className="h-3 w-3" />
                            2. Faltan datos/deseos
                          </span>
                        )}

                        {/* Estado 3: Vio su amigo secreto (Después del sorteo) */}
                        {isDrawn &&
                          (hasViewedDraw ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2.5 py-1 text-[11px] font-extrabold text-amber-200">
                              <CheckCircle2 className="h-3 w-3" />
                              3. Ya vio su amigo secreto
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-2.5 py-1 text-[11px] font-extrabold text-red-200">
                              <Clock className="h-3 w-3" />
                              3. Pendiente ver sorteo
                            </span>
                          ))}
                      </div>

                      {/* Botón desplegable para que el admin vea los datos y lista de deseos del integrante */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWishlistId(isWishlistOpen ? null : p.id)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-white/10"
                        >
                          <Gift className="h-3.5 w-3.5 text-amber-400" />
                          {isWishlistOpen
                            ? "Ocultar datos y lista de deseos"
                            : `Ver datos y lista de deseos (${p.wishlist_count})`}
                          {isWishlistOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {isWishlistOpen && (
                          <div className="mt-2 rounded-xl border border-white/10 bg-black/40 p-3 text-xs">
                            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-amber-100/80">
                              <span>
                                <strong className="text-amber-300">
                                  Nombre:
                                </strong>{" "}
                                {p.name}
                              </span>
                              <span>
                                <strong className="text-amber-300">
                                  WhatsApp:
                                </strong>{" "}
                                {p.phone || "No registrado"}
                              </span>
                            </div>
                            <p className="mb-1.5 font-extrabold text-amber-300">
                              Lista de deseos:
                            </p>
                            {p.wishlist.length === 0 ? (
                              <p className="italic text-white/50">
                                Aún no ha guardado deseos en su lista.
                              </p>
                            ) : (
                              <ul className="space-y-1.5">
                                {p.wishlist.map((item, i) => (
                                  <li
                                    key={item.id || i}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-white"
                                  >
                                    <span>🎁 {item.title}</span>
                                    {item.url && (
                                      <a
                                        href={item.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex shrink-0 items-center gap-1 text-amber-300 underline hover:text-amber-200"
                                      >
                                        Link
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Botones para compartir el link personal (disponibles tanto ANTES como DESPUÉS del sorteo) */}
                      <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-3 sm:grid-cols-2">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-emerald-950 shadow-md transition hover:brightness-105 active:scale-[0.99]"
                        >
                          <MessageCircle className="h-4 w-4 fill-emerald-950" />
                          {isDrawn
                            ? "Enviar sorteo por WhatsApp"
                            : "Enviar link para llenar datos"}
                        </a>

                        <button
                          type="button"
                          onClick={() => handleCopyParticipantLink(p)}
                          className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20 active:scale-[0.99]"
                        >
                          {copiedParticipantId === p.id ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-300" />
                              ¡Link personal copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              Copiar link personal
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Botón Realizar Sorteo o Volver a Sortear */}
        <div className="mt-6 border-t border-white/10 pt-5">
          {!canDraw && (
            <p className="mb-3 text-center text-xs font-bold text-amber-300">
              ⚠️ Faltan {3 - participants.length} participante(s) para alcanzar
              el mínimo de 3 y habilitar el sorteo.
            </p>
          )}

          {!showDrawConfirm ? (
            <button
              type="button"
              disabled={!canDraw}
              onClick={() => setShowDrawConfirm(true)}
              className={`flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-extrabold shadow-xl transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
                isDrawn && !redrawNotice
                  ? "border-2 border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                  : "bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-red-950"
              }`}
            >
              <Shuffle className="h-5 w-5" />
              {isDrawn ? "Volver a sortear" : "Realizar sorteo"}
            </button>
          ) : (
            <div className="animate-popIn rounded-2xl border-2 border-amber-400 bg-black/60 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-400" />
                <div>
                  <h4 className="text-sm font-extrabold text-white">
                    {isDrawn
                      ? "¿Estás seguro de volver a sortear?"
                      : "¿Confirmar sorteo de Amigo Secreto?"}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                    {isDrawn
                      ? "Advertencia importante: Los links personales de cada participante siguen siendo exactamente los mismos, pero las asignaciones cambiarán por completo y el estado 'Ya vio / Pendiente' se reiniciará."
                      : `Se asignará un amigo secreto al azar entre los ${participants.length} participantes (${completedProfileCount} con lista de deseos completada) y se cerrará el link general de invitación.`}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDrawConfirm(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-bold text-white/80 hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDrawing}
                  onClick={handleConfirmDraw}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-red-950 shadow-lg hover:bg-amber-300"
                >
                  <Shuffle className="h-4 w-4" />
                  {isDrawing
                    ? "Sorteando..."
                    : isDrawn
                    ? "Sí, volver a sortear"
                    : "Sí, realizar sorteo"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sección Zona de Spoilers: Interruptor "Permitir ver resultados" (Autorizado por Soporte / Super Admin) */}
      {isDrawn && (
        <div className="rounded-3xl border border-white/15 bg-black/35 p-5 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-white">
                  Permitir ver resultados
                </h3>
                {allowView ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Autorizado por soporte
                  </span>
                ) : viewRequestedAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                    <Clock className="h-3 w-3" />
                    Pendiente de autorización
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-amber-200/70">
                {allowView
                  ? "Habilitado por soporte. Solo soporte puede activar o desactivar este permiso."
                  : "Desactivado por defecto para mantener el secreto incluso para el organizador."}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={allowView}
              disabled={allowView || requestingSupport}
              onClick={handleRequestAllowView}
              title={
                allowView
                  ? "Autorizado por soporte"
                  : "Solicitar autorización a soporte"
              }
              className={`relative inline-flex h-7 shrink-0 items-center rounded-full p-1 transition-colors ${
                allowView
                  ? "cursor-default bg-emerald-400"
                  : "cursor-pointer bg-white/20 hover:bg-white/30"
              }`}
              style={{ width: "52px" }}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-red-950 shadow transition-transform ${
                  allowView ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Cuadro de contacto con Soporte cuando el organizador intenta habilitarlo */}
          {!allowView && showSupportBox && (
            <div className="animate-popIn mt-4 rounded-2xl border-2 border-amber-400/70 bg-gradient-to-b from-amber-950/70 to-black/60 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-2">
                  <p className="text-sm font-extrabold text-amber-200">
                    Autorización de soporte requerida
                  </p>
                  <p className="text-xs leading-relaxed text-amber-100/90">
                    Para mantener la transparencia del sorteo, ver los resultados
                    requiere autorización de soporte. Contáctanos por WhatsApp
                    para habilitarlo.
                  </p>
                  <p className="text-[11px] text-emerald-300 font-bold">
                    ✓ Tu solicitud ya quedó registrada para el grupo{" "}
                    <span className="text-white">&ldquo;{group.name}&rdquo;</span>{" "}
                    (Ref: {group.id.slice(0, 8).toUpperCase()}).
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <a
                  href={buildSupportViewResultsWhatsAppLink({
                    groupName: group.name,
                    groupId: group.id,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-extrabold text-emerald-950 shadow-md transition hover:brightness-105"
                >
                  <MessageCircle className="h-4 w-4 fill-emerald-950" />
                  Contactar a soporte por WhatsApp (+56 9 3278 1669)
                </a>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-extrabold text-amber-200 transition hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Ya me autorizaron
                </button>
              </div>
            </div>
          )}

          {allowView && (
            <div className="mt-4 border-t border-white/10 pt-4">
              {!assignments ? (
                <>
                  {spoilerStep === 0 && (
                    <button
                      type="button"
                      onClick={() => setSpoilerStep(1)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-400/50 bg-red-950/60 px-4 py-3 text-xs font-extrabold text-red-200 transition hover:bg-red-900/70"
                    >
                      <Eye className="h-4 w-4" />
                      Ver quién le tocó a quién
                    </button>
                  )}

                  {spoilerStep === 1 && (
                    <div className="animate-popIn rounded-2xl border border-amber-400/60 bg-amber-950/60 p-4 text-center">
                      <p className="text-xs font-extrabold text-amber-200">
                        ⚠️ Confirmación 1 de 2: ¿Seguro que quieres ver los
                        resultados?
                      </p>
                      <p className="mt-1 text-xs text-amber-100/80">
                        Si tú también participas en el grupo, verás quién te
                        regala.
                      </p>
                      <div className="mt-3 flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSpoilerStep(0)}
                          className="rounded-xl px-3 py-2 text-xs font-bold text-white/70 hover:bg-white/10"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => setSpoilerStep(2)}
                          className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-red-950"
                        >
                          Continuar
                        </button>
                      </div>
                    </div>
                  )}

                  {spoilerStep === 2 && (
                    <div className="animate-popIn rounded-2xl border-2 border-red-400 bg-red-950/90 p-4 text-center">
                      <p className="text-sm font-extrabold text-red-200">
                        🚨 Confirmación final: &ldquo;Esto arruinará la sorpresa
                        para ti&rdquo;
                      </p>
                      <p className="mt-1 text-xs text-red-100/80">
                        Se mostrará la lista completa de asignaciones en
                        pantalla.
                      </p>
                      <div className="mt-3 flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSpoilerStep(0)}
                          className="rounded-xl px-3 py-2 text-xs font-bold text-white/70 hover:bg-white/10"
                        >
                          Mejor no ver
                        </button>
                        <button
                          type="button"
                          disabled={loadingAssignments}
                          onClick={handleLoadAssignments}
                          className="rounded-xl bg-red-500 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-red-400"
                        >
                          {loadingAssignments
                            ? "Cargando..."
                            : "Sí, revelar quién le tocó a quién"}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="animate-popIn space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      Resultados completos del sorteo:
                    </span>
                    <button
                      type="button"
                      onClick={() => setAssignments(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-200/80 hover:text-white"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Ocultar
                    </button>
                  </div>
                  <div className="divide-y divide-white/10 rounded-2xl border border-white/15 bg-black/50 p-3">
                    {assignments.map((pair) => (
                      <div
                        key={pair.giver_id}
                        className="flex items-center justify-between py-2 text-xs sm:text-sm"
                      >
                        <span className="font-bold text-white">
                          {pair.giver_name}
                        </span>
                        <span className="text-amber-400">➔ le regala a ➔</span>
                        <span className="font-extrabold text-amber-300">
                          {pair.receiver_name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="text-center">
        <Link
          href="/"
          className="text-xs font-bold text-amber-200/70 underline-offset-4 hover:text-amber-200 hover:underline"
        >
          ← Crear otro grupo de Amigo Secreto
        </Link>
      </div>
    </div>
  );
}

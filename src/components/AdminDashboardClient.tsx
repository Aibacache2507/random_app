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
} from "lucide-react";
import {
  addParticipantAction,
  deleteParticipantAction,
  getAdminAssignmentsAction,
  performDrawAction,
  toggleAllowAdminViewAction,
  updateGroupDetailsAction,
  updateParticipantAction,
} from "@/app/actions";
import {
  buildWhatsAppLink,
  formatCLP,
  formatDateCL,
  parseCLPInput,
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
  const [copiedParticipantId, setCopiedParticipantId] = useState<string | null>(
    null
  );

  // Estado formulario agregar participante
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [addingParticipant, setAddingParticipant] = useState(false);

  // Estado edición participante
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingParticipant, setSavingParticipant] = useState(false);

  // Estado edición de datos del grupo
  const [editingGroup, setEditingGroup] = useState(false);
  const [groupName, setGroupName] = useState(group.name);
  const [groupBudget, setGroupBudget] = useState(group.budget_amount);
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

  // Estado "Permitir ver resultados" y doble confirmación
  const [allowView, setAllowView] = useState(group.allow_admin_view);
  const [togglingAllow, setTogglingAllow] = useState(false);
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

  const handleCopyParticipantLink = async (p: ParticipantAdminView) => {
    try {
      await navigator.clipboard.writeText(getParticipantUrl(p.token));
      setCopiedParticipantId(p.id);
      setTimeout(() => setCopiedParticipantId(null), 2500);
    } catch {
      // ignore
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
        budgetAmount: groupBudget,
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
        setAssignments(null);
        setSpoilerStep(0);
        setFeedback({
          type: "success",
          text: "🎁 ¡Sorteo realizado con éxito! Ya puedes enviar a cada participante su link personal por WhatsApp.",
        });
      }
    } finally {
      setIsDrawing(false);
    }
  };

  const handleToggleAllowView = async (checked: boolean) => {
    setTogglingAllow(true);
    setFeedback(null);
    try {
      const res = await toggleAllowAdminViewAction(adminToken, checked);
      if (res.ok) {
        setAllowView(checked);
        if (!checked) {
          setAssignments(null);
          setSpoilerStep(0);
        }
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Error al cambiar permiso.",
        });
      }
    } finally {
      setTogglingAllow(false);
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
  const viewedCount = participants.filter((p) => Boolean(p.viewed_at)).length;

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
                  {formatCLP(group.budget_amount)} {group.currency}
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
        ) : (
          /* Formulario Editar Datos del Grupo */
          <form
            onSubmit={handleSaveGroupDetails}
            className="mt-4 space-y-3 rounded-2xl border border-amber-400/40 bg-black/40 p-4"
          >
            <h3 className="text-sm font-bold text-amber-300">
              Editar datos del grupo
            </h3>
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-amber-100">
                  Presupuesto (CLP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCLP(groupBudget)}
                  onChange={(e) =>
                    setGroupBudget(parseCLPInput(e.target.value))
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

      {/* Sección Participantes */}
      <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-emerald-950/90 to-red-950/90 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Participantes ({participants.length})
            </h2>
            <p className="text-xs text-amber-200/80">
              Mínimo 3 participantes para sortear. Puedes incluirte a ti mismo.
            </p>
          </div>
          {isDrawn && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-xs font-extrabold text-emerald-200">
              👀 {viewedCount} de {participants.length} ya vieron su amigo
            </span>
          )}
        </div>

        {/* Formulario agregar participante */}
        <form
          onSubmit={handleAddParticipant}
          className="mt-4 rounded-2xl border border-white/15 bg-black/25 p-3.5"
        >
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
            <UserPlus className="h-4 w-4" />
            Agregar participante
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              required
              placeholder="Nombre (obligatorio, ej: Matías)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className=" rounded-xl border border-white/20 bg-black/40 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none sm:col-span-5"
            />
            <input
              type="tel"
              placeholder="Teléfono WhatsApp (opcional, +569...)"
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

        {/* Lista de participantes */}
        <div className="mt-4 space-y-3">
          {participants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 p-6 text-center text-sm text-amber-100/70">
              Aún no hay participantes en el grupo. ¡Agrega al menos 3 personas
              arriba!
            </div>
          ) : (
            participants.map((p, index) => {
              const personalUrl = getParticipantUrl(p.token);
              const waUrl = buildWhatsAppLink({
                participantName: p.name,
                groupName: group.name,
                personalUrl,
                phone: p.phone,
              });
              const isEditing = editingId === p.id;
              const hasViewed = Boolean(p.viewed_at);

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
                          placeholder="Teléfono opcional (+569...)"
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
                              {p.phone && <span>📱 {p.phone}</span>}
                              {p.wishlist_count > 0 && (
                                <span className="inline-flex items-center gap-1 text-emerald-300">
                                  <Gift className="h-3 w-3" />
                                  {p.wishlist_count} deseo(s)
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

                      {/* Estado y botones de compartir (Después del sorteo) */}
                      {isDrawn && (
                        <div className="border-t border-white/10 pt-3">
                          <div className="mb-2.5 flex items-center justify-between">
                            <span className="text-xs font-semibold text-amber-200/75">
                              Estado del link:
                            </span>
                            {hasViewed ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/25 px-3 py-1 text-xs font-extrabold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Ya vio su amigo secreto
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-extrabold text-amber-300">
                                <Clock className="h-3.5 w-3.5" />
                                Pendiente
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-extrabold text-emerald-950 shadow-md transition hover:brightness-105 active:scale-[0.99]"
                            >
                              <MessageCircle className="h-4 w-4 fill-emerald-950" />
                              Enviar por WhatsApp
                            </a>

                            <button
                              type="button"
                              onClick={() => handleCopyParticipantLink(p)}
                              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-white/20 active:scale-[0.99]"
                            >
                              {copiedParticipantId === p.id ? (
                                <>
                                  <Check className="h-4 w-4 text-emerald-300" />
                                  ¡Link copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-4 w-4" />
                                  Copiar link
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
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
                      : `Se asignará un amigo secreto al azar entre los ${participants.length} participantes usando el algoritmo de Sattolo (nadie se regala a sí mismo).`}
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

      {/* Sección Zona de Spoilers: Interruptor "Permitir ver resultados" */}
      {isDrawn && (
        <div className="rounded-3xl border border-white/15 bg-black/35 p-5 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-extrabold text-white">
                Permitir ver resultados
              </h3>
              <p className="text-xs text-amber-200/70">
                Desactivado por defecto para mantener el secreto incluso para el
                organizador.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={allowView}
              disabled={togglingAllow}
              onClick={() => handleToggleAllowView(!allowView)}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                allowView ? "bg-amber-400" : "bg-white/20"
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

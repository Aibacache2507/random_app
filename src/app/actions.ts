"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { generateSecureToken, generateSattoloAssignments } from "@/lib/sattolo";
import {
  AdminDashboardPayload,
  AssignmentPairView,
  ParticipantPagePayload,
  WishlistItem,
} from "@/lib/types";

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

/**
 * 1. Crear un nuevo grupo de Amigo Secreto (sin cuenta)
 */
export async function createGroupAction(input: {
  name: string;
  budgetAmount: number;
  eventDate?: string | null;
  eventPlace?: string | null;
  notes?: string | null;
  organizerName?: string | null;
  organizerPhone?: string | null;
}): Promise<ActionResponse<{ adminToken: string; groupName: string }>> {
  try {
    const cleanName = input.name?.trim();
    if (!cleanName || cleanName.length < 2) {
      return { ok: false, error: "Por favor ingresa un nombre válido para el grupo." };
    }

    const budget = Number(input.budgetAmount);
    if (isNaN(budget) || budget < 0) {
      return { ok: false, error: "El presupuesto máximo debe ser un monto válido." };
    }

    const adminToken = generateSecureToken(24); // 48 hex chars
    const supabase = getSupabaseAdmin();

    const { data: group, error: groupErr } = await supabase
      .from("groups")
      .insert({
        name: cleanName,
        budget_amount: Math.round(budget),
        currency: "CLP",
        event_date: input.eventDate?.trim() || null,
        event_place: input.eventPlace?.trim() || null,
        notes: input.notes?.trim() || null,
        admin_token: adminToken,
        allow_admin_view: false,
        status: "draft",
      })
      .select("id, name, admin_token")
      .single();

    if (groupErr || !group) {
      console.error("Error creating group:", groupErr);
      return {
        ok: false,
        error: "No se pudo crear el grupo. Verifica la conexión con Supabase.",
      };
    }

    // Si el organizador quiso agregarse de inmediato al crear el grupo
    const orgName = input.organizerName?.trim();
    if (orgName) {
      const participantToken = generateSecureToken(24);
      await supabase.from("participants").insert({
        group_id: group.id,
        name: orgName,
        phone: input.organizerPhone?.trim() || null,
        token: participantToken,
        wishlist: [],
      });
    }

    return {
      ok: true,
      data: {
        adminToken: group.admin_token,
        groupName: group.name,
      },
    };
  } catch (err: unknown) {
    console.error("createGroupAction exception:", err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al crear el grupo.",
    };
  }
}

/**
 * 2. Obtener datos del panel de administrador por adminToken
 * IMPORTANTE: Nunca devuelve las asignaciones aquí.
 */
export async function getAdminDashboardData(
  adminToken: string
): Promise<AdminDashboardPayload | null> {
  if (!adminToken || adminToken.length < 32) return null;

  const supabase = getSupabaseAdmin();

  const { data: group, error: groupErr } = await supabase
    .from("groups")
    .select(
      "id, name, budget_amount, currency, event_date, event_place, notes, allow_admin_view, status, drawn_at, needs_redraw, created_at"
    )
    .eq("admin_token", adminToken)
    .single();

  if (groupErr || !group) {
    // Fallback por si el usuario no corrió la columna opcional needs_redraw
    const { data: fallbackGroup, error: fallbackErr } = await supabase
      .from("groups")
      .select(
        "id, name, budget_amount, currency, event_date, event_place, notes, allow_admin_view, status, drawn_at, created_at"
      )
      .eq("admin_token", adminToken)
      .single();

    if (fallbackErr || !fallbackGroup) return null;

    const { data: participants } = await supabase
      .from("participants")
      .select("id, name, phone, token, viewed_at, wishlist, created_at")
      .eq("group_id", fallbackGroup.id)
      .order("created_at", { ascending: true });

    return {
      group: { ...fallbackGroup, needs_redraw: false },
      adminToken,
      participants: (participants || []).map((p) => ({
        id: p.id,
        name: p.name,
        phone: p.phone,
        token: p.token,
        viewed_at: p.viewed_at,
        wishlist_count: Array.isArray(p.wishlist) ? p.wishlist.length : 0,
        created_at: p.created_at,
      })),
    };
  }

  const { data: participants } = await supabase
    .from("participants")
    .select("id, name, phone, token, viewed_at, wishlist, created_at")
    .eq("group_id", group.id)
    .order("created_at", { ascending: true });

  return {
    group,
    adminToken,
    participants: (participants || []).map((p) => ({
      id: p.id,
      name: p.name,
      phone: p.phone,
      token: p.token,
      viewed_at: p.viewed_at,
      wishlist_count: Array.isArray(p.wishlist) ? p.wishlist.length : 0,
      created_at: p.created_at,
    })),
  };
}

/**
 * 3. Actualizar datos del grupo (Panel de Admin)
 */
export async function updateGroupDetailsAction(
  adminToken: string,
  input: {
    name: string;
    budgetAmount: number;
    eventDate?: string | null;
    eventPlace?: string | null;
    notes?: string | null;
  }
): Promise<ActionResponse> {
  try {
    if (!adminToken || adminToken.length < 32) {
      return { ok: false, error: "Token de administrador inválido." };
    }
    const cleanName = input.name?.trim();
    if (!cleanName) {
      return { ok: false, error: "El nombre del grupo es obligatorio." };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { error } = await supabase
      .from("groups")
      .update({
        name: cleanName,
        budget_amount: Math.max(0, Math.round(Number(input.budgetAmount) || 0)),
        event_date: input.eventDate?.trim() || null,
        event_place: input.eventPlace?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .eq("id", group.id);

    if (error) {
      return { ok: false, error: "No se pudieron guardar los cambios del grupo." };
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar el grupo.",
    };
  }
}

/**
 * 4. Agregar participante al grupo
 */
export async function addParticipantAction(
  adminToken: string,
  input: { name: string; phone?: string | null }
): Promise<ActionResponse<{ addedAfterDraw: boolean }>> {
  try {
    const cleanName = input.name?.trim();
    if (!cleanName) {
      return { ok: false, error: "El nombre del participante es obligatorio." };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, status")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    // Verificar que no exista otro participante con exactamente el mismo nombre (case-insensitive)
    const { data: existing } = await supabase
      .from("participants")
      .select("id, name")
      .eq("group_id", group.id);

    const duplicate = (existing || []).some(
      (p) => p.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Ya existe un participante llamado "${cleanName}" en este grupo.`,
      };
    }

    const participantToken = generateSecureToken(24);
    const { error: insertErr } = await supabase.from("participants").insert({
      group_id: group.id,
      name: cleanName,
      phone: input.phone?.trim() || null,
      token: participantToken,
      wishlist: [],
    });

    if (insertErr) {
      return { ok: false, error: "No se pudo agregar al participante." };
    }

    const addedAfterDraw = group.status === "drawn";
    if (addedAfterDraw) {
      // Marcar que el grupo necesita volver a sortearse
      await supabase
        .from("groups")
        .update({ needs_redraw: true })
        .eq("id", group.id);
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true, data: { addedAfterDraw } };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al agregar participante.",
    };
  }
}

/**
 * 5. Editar participante
 */
export async function updateParticipantAction(
  adminToken: string,
  participantId: string,
  input: { name: string; phone?: string | null }
): Promise<ActionResponse> {
  try {
    const cleanName = input.name?.trim();
    if (!cleanName) {
      return { ok: false, error: "El nombre no puede estar vacío." };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { error } = await supabase
      .from("participants")
      .update({
        name: cleanName,
        phone: input.phone?.trim() || null,
      })
      .eq("id", participantId)
      .eq("group_id", group.id);

    if (error) {
      return { ok: false, error: "No se pudo actualizar el participante." };
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al editar participante.",
    };
  }
}

/**
 * 6. Eliminar participante
 */
export async function deleteParticipantAction(
  adminToken: string,
  participantId: string
): Promise<ActionResponse<{ deletedAfterDraw: boolean }>> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, status")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { error } = await supabase
      .from("participants")
      .delete()
      .eq("id", participantId)
      .eq("group_id", group.id);

    if (error) {
      return { ok: false, error: "No se pudo eliminar al participante." };
    }

    const deletedAfterDraw = group.status === "drawn";
    if (deletedAfterDraw) {
      // Al eliminar un participante tras el sorteo, la cadena de asignaciones queda incompleta,
      // por lo que limpiamos las asignaciones actuales y avisamos que hay que volver a sortear.
      await supabase.from("assignments").delete().eq("group_id", group.id);
      await supabase
        .from("groups")
        .update({ needs_redraw: true })
        .eq("id", group.id);
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true, data: { deletedAfterDraw } };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al eliminar participante.",
    };
  }
}

/**
 * 7. Realizar o Volver a Realizar el Sorteo (Algoritmo de Sattolo en el servidor)
 */
export async function performDrawAction(
  adminToken: string
): Promise<ActionResponse> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, status")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { data: participants, error: partErr } = await supabase
      .from("participants")
      .select("id")
      .eq("group_id", group.id)
      .order("created_at", { ascending: true });

    if (partErr || !participants) {
      return { ok: false, error: "No se pudieron cargar los participantes." };
    }

    if (participants.length < 3) {
      return {
        ok: false,
        error: "Se necesitan al menos 3 participantes para realizar el sorteo.",
      };
    }

    // Ejecutar algoritmo de Sattolo en el servidor con crypto.randomInt
    const participantIds = participants.map((p) => p.id);
    const pairs = generateSattoloAssignments(participantIds);

    // 1. Borrar asignaciones previas si existían
    const { error: delErr } = await supabase
      .from("assignments")
      .delete()
      .eq("group_id", group.id);

    if (delErr) {
      return { ok: false, error: "Error al preparar el nuevo sorteo." };
    }

    // 2. Insertar las nuevas asignaciones
    const rowsToInsert = pairs.map((pair) => ({
      group_id: group.id,
      giver_id: pair.giverId,
      receiver_id: pair.receiverId,
    }));

    const { error: insErr } = await supabase
      .from("assignments")
      .insert(rowsToInsert);

    if (insErr) {
      console.error("Error inserting assignments:", insErr);
      return { ok: false, error: "No se pudieron guardar las asignaciones del sorteo." };
    }

    // 3. Reiniciar viewed_at de todos los participantes para saber quién ya vio el nuevo sorteo
    await supabase
      .from("participants")
      .update({ viewed_at: null })
      .eq("group_id", group.id);

    // 4. Actualizar estado del grupo a 'drawn'
    const nowIso = new Date().toISOString();
    const { error: updErr } = await supabase
      .from("groups")
      .update({
        status: "drawn",
        drawn_at: nowIso,
        needs_redraw: false,
      })
      .eq("id", group.id);

    if (updErr) {
      // Fallback sin needs_redraw si la columna no existe
      await supabase
        .from("groups")
        .update({
          status: "drawn",
          drawn_at: nowIso,
        })
        .eq("id", group.id);
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true };
  } catch (err: unknown) {
    console.error("performDrawAction error:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al realizar el sorteo.",
    };
  }
}

/**
 * 8. Activar / Desactivar "Permitir ver resultados" (allow_admin_view)
 */
export async function toggleAllowAdminViewAction(
  adminToken: string,
  allow: boolean
): Promise<ActionResponse> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { error } = await supabase
      .from("groups")
      .update({ allow_admin_view: Boolean(allow) })
      .eq("id", group.id);

    if (error) {
      return { ok: false, error: "No se pudo cambiar la configuración." };
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar permiso.",
    };
  }
}

/**
 * 9. Obtener lista completa de asignaciones (quién regala a quién)
 * SEGURIDAD ESTRICTA: Solo devuelve datos si allow_admin_view = true en la base de datos.
 */
export async function getAdminAssignmentsAction(
  adminToken: string
): Promise<ActionResponse<AssignmentPairView[]>> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, allow_admin_view, status")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    if (!group.allow_admin_view) {
      return {
        ok: false,
        error:
          "El permiso para ver resultados está desactivado en este grupo.",
      };
    }

    if (group.status !== "drawn") {
      return {
        ok: false,
        error: "El sorteo aún no se ha realizado.",
      };
    }

    const { data: participants } = await supabase
      .from("participants")
      .select("id, name")
      .eq("group_id", group.id);

    const { data: assignments } = await supabase
      .from("assignments")
      .select("giver_id, receiver_id")
      .eq("group_id", group.id);

    const nameMap = new Map<string, string>();
    (participants || []).forEach((p) => nameMap.set(p.id, p.name));

    const result: AssignmentPairView[] = (assignments || []).map((a) => ({
      giver_id: a.giver_id,
      giver_name: nameMap.get(a.giver_id) || "Participante",
      receiver_id: a.receiver_id,
      receiver_name: nameMap.get(a.receiver_id) || "Participante",
    }));

    return { ok: true, data: result };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al consultar resultados.",
    };
  }
}

/**
 * 10. Obtener datos para la vista del participante (/p/[token])
 * SEGURIDAD ESTRICTA:
 * - Solo devuelve el nombre del propio participante, datos del grupo, y
 *   ÚNICAMENTE el nombre y lista de deseos de la persona que le tocó regalar.
 * - Registra automáticamente viewed_at la primera vez que abre el link cuando el sorteo ya está hecho.
 */
export async function getParticipantViewData(
  participantToken: string
): Promise<ParticipantPagePayload | null> {
  if (!participantToken || participantToken.length < 32) return null;

  const supabase = getSupabaseAdmin();

  const { data: participant, error: partErr } = await supabase
    .from("participants")
    .select("id, group_id, name, token, wishlist, viewed_at")
    .eq("token", participantToken)
    .single();

  if (partErr || !participant) return null;

  const { data: group, error: groupErr } = await supabase
    .from("groups")
    .select(
      "id, name, budget_amount, currency, event_date, event_place, notes, status, needs_redraw"
    )
    .eq("id", participant.group_id)
    .single();

  let groupData = group;
  if (groupErr || !groupData) {
    const { data: fallbackGroup } = await supabase
      .from("groups")
      .select("id, name, budget_amount, currency, event_date, event_place, notes, status")
      .eq("id", participant.group_id)
      .single();
    if (!fallbackGroup) return null;
    groupData = { ...fallbackGroup, needs_redraw: false };
  }

  let assignedTo: { name: string; wishlist: WishlistItem[] } | null = null;
  let viewedAt = participant.viewed_at;
  let isFirstView = false;

  if (groupData.status === "drawn") {
    // Consultar exclusivamente la asignación donde giver_id = participant.id
    const { data: assignment } = await supabase
      .from("assignments")
      .select("receiver_id")
      .eq("group_id", groupData.id)
      .eq("giver_id", participant.id)
      .single();

    if (assignment?.receiver_id) {
      const { data: receiver } = await supabase
        .from("participants")
        .select("name, wishlist")
        .eq("id", assignment.receiver_id)
        .eq("group_id", groupData.id)
        .single();

      if (receiver) {
        assignedTo = {
          name: receiver.name,
          wishlist: normalizeWishlist(receiver.wishlist),
        };

        // Registrar viewed_at la primera vez que abre el link con sorteo activo
        if (!participant.viewed_at) {
          const nowIso = new Date().toISOString();
          await supabase
            .from("participants")
            .update({ viewed_at: nowIso })
            .eq("id", participant.id);
          viewedAt = nowIso;
          isFirstView = true;
        }
      }
    }
  }

  return {
    participant: {
      id: participant.id,
      name: participant.name,
      token: participant.token,
      wishlist: normalizeWishlist(participant.wishlist),
      viewed_at: viewedAt,
      is_first_view: isFirstView,
    },
    group: {
      name: groupData.name,
      budget_amount: groupData.budget_amount,
      currency: groupData.currency,
      event_date: groupData.event_date,
      event_place: groupData.event_place,
      notes: groupData.notes,
      status: groupData.status,
      needs_redraw: groupData.needs_redraw,
    },
    assignedTo,
  };
}

/**
 * 11. Guardar / Actualizar la lista de deseos del participante (hasta 5 ítems con link opcional)
 */
export async function updateParticipantWishlistAction(
  participantToken: string,
  items: WishlistItem[]
): Promise<ActionResponse<WishlistItem[]>> {
  try {
    if (!participantToken || participantToken.length < 32) {
      return { ok: false, error: "Link de participante inválido." };
    }

    const sanitized: WishlistItem[] = (items || [])
      .map((item, idx) => ({
        id: item.id || `wish-${idx}-${Date.now()}`,
        title: (item.title || "").trim().slice(0, 180),
        url: item.url ? sanitizeOptionalUrl(item.url.trim()) : undefined,
      }))
      .filter((item) => item.title.length > 0)
      .slice(0, 5);

    const supabase = getSupabaseAdmin();

    const { data: participant } = await supabase
      .from("participants")
      .select("id")
      .eq("token", participantToken)
      .single();

    if (!participant) {
      return { ok: false, error: "Participante no encontrado." };
    }

    const { error } = await supabase
      .from("participants")
      .update({ wishlist: sanitized })
      .eq("id", participant.id);

    if (error) {
      return { ok: false, error: "No se pudo guardar tu lista de deseos." };
    }

    revalidatePath(`/p/${participantToken}`);
    return { ok: true, data: sanitized };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Error al guardar la lista de deseos.",
    };
  }
}

function normalizeWishlist(raw: unknown): WishlistItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .filter((item) => item && typeof item.title === "string" && item.title.trim())
      .map((item, i) => ({
        id: String(item.id || `item-${i}`),
        title: String(item.title).trim(),
        url: typeof item.url === "string" && item.url.trim() ? item.url.trim() : undefined,
      }));
  }
  if (typeof raw === "string" && raw.trim()) {
    return [{ id: "item-0", title: raw.trim() }];
  }
  return [];
}

function sanitizeOptionalUrl(rawUrl: string): string | undefined {
  if (!rawUrl) return undefined;
  if (/^https?:\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  return `https://${rawUrl}`;
}

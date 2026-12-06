"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-admin";
import { generateSecureToken, generateSattoloAssignments } from "@/lib/sattolo";
import { isValidCurrencyCode } from "@/lib/format";
import {
  newUuid,
  readLocalDb,
  writeLocalDb,
} from "@/lib/local-dev-store";
import {
  AdminDashboardPayload,
  AssignmentPairView,
  CountryUsageStat,
  GroupJoinPayload,
  ParticipantAdminView,
  ParticipantPagePayload,
  SuperAdminDashboardPayload,
  SuperAdminGroupItem,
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
  country?: string | null;
  budgetAmount: number;
  currency?: string | null;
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

    const cleanCountry = input.country?.trim() || null;

    const budget = Number(input.budgetAmount);
    if (isNaN(budget) || budget <= 0) {
      return { ok: false, error: "Por favor ingresa un monto válido para el presupuesto." };
    }

    const rawCurrency = input.currency?.trim().toUpperCase() || "USD";
    const cleanCurrency = isValidCurrencyCode(rawCurrency) ? rawCurrency : "USD";

    const adminToken = generateSecureToken(24); // 48 hex chars
    const inviteToken = generateSecureToken(24); // 48 hex chars

    // Modo Local sin Supabase configurado
    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const groupId = newUuid();
      const nowIso = new Date().toISOString();

      db.groups.push({
        id: groupId,
        name: cleanName,
        country: cleanCountry,
        budget_amount: Math.round(budget),
        currency: cleanCurrency,
        event_date: input.eventDate?.trim() || null,
        event_place: input.eventPlace?.trim() || null,
        notes: input.notes?.trim() || null,
        admin_token: adminToken,
        invite_token: inviteToken,
        invite_enabled: true,
        allow_admin_view: false,
        status: "draft",
        drawn_at: null,
        needs_redraw: false,
        created_at: nowIso,
      });

      const orgName = input.organizerName?.trim();
      if (orgName) {
        db.participants.push({
          id: newUuid(),
          group_id: groupId,
          name: orgName,
          phone: input.organizerPhone?.trim() || null,
          token: generateSecureToken(24),
          wishlist: [],
          link_opened_at: null,
          profile_completed_at: null,
          viewed_at: null,
          created_at: nowIso,
        });
      }

      await writeLocalDb(db);
      return {
        ok: true,
        data: { adminToken, groupName: cleanName },
      };
    }

    const supabase = getSupabaseAdmin();

    // Intentar insertar con country, invite_token e invite_enabled
    let { data: group, error: groupErr } = await supabase
      .from("groups")
      .insert({
        name: cleanName,
        country: cleanCountry,
        budget_amount: Math.round(budget),
        currency: cleanCurrency,
        event_date: input.eventDate?.trim() || null,
        event_place: input.eventPlace?.trim() || null,
        notes: input.notes?.trim() || null,
        admin_token: adminToken,
        invite_token: inviteToken,
        invite_enabled: true,
        allow_admin_view: false,
        status: "draft",
      })
      .select("id, name, admin_token")
      .single();

    // Fallback si la columna country aún no existe en Supabase
    if (groupErr) {
      const retryNoCountry = await supabase
        .from("groups")
        .insert({
          name: cleanName,
          budget_amount: Math.round(budget),
          currency: cleanCurrency,
          event_date: input.eventDate?.trim() || null,
          event_place: input.eventPlace?.trim() || null,
          notes: input.notes?.trim() || null,
          admin_token: adminToken,
          invite_token: inviteToken,
          invite_enabled: true,
          allow_admin_view: false,
          status: "draft",
        })
        .select("id, name, admin_token")
        .single();
      group = retryNoCountry.data;
      groupErr = retryNoCountry.error;
    }

    // Fallback mínimo si tampoco tenía invite_token
    if (groupErr) {
      const fallbackRes = await supabase
        .from("groups")
        .insert({
          name: cleanName,
          budget_amount: Math.round(budget),
          currency: cleanCurrency,
          event_date: input.eventDate?.trim() || null,
          event_place: input.eventPlace?.trim() || null,
          notes: input.notes?.trim() || null,
          admin_token: adminToken,
          allow_admin_view: false,
          status: "draft",
        })
        .select("id, name, admin_token")
        .single();
      group = fallbackRes.data;
      groupErr = fallbackRes.error;
    }

    if (groupErr || !group) {
      console.error("Error creating group:", groupErr);
      return {
        ok: false,
        error: "No se pudo crear el grupo. Verifica la conexión con Supabase.",
      };
    }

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
 * Incluye el estado de quién abrió su link, quién completó sus datos/deseos y quién vio el sorteo.
 */
export async function getAdminDashboardData(
  adminToken: string
): Promise<AdminDashboardPayload | null> {
  if (!adminToken || adminToken.length < 32) return null;

  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const group = db.groups.find((g) => g.admin_token === adminToken);
    if (!group) return null;

    if (!group.invite_token) {
      group.invite_token = generateSecureToken(24);
      group.invite_enabled = group.status !== "drawn";
      await writeLocalDb(db);
    }

    const participants = db.participants
      .filter((p) => p.group_id === group.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    return {
      group,
      adminToken,
      participants: participants.map((p) => {
        const wl = normalizeWishlist(p.wishlist);
        return {
          id: p.id,
          name: p.name,
          phone: p.phone,
          token: p.token,
          link_opened_at: p.link_opened_at || p.viewed_at || null,
          profile_completed_at:
            p.profile_completed_at || (wl.length > 0 ? p.created_at : null),
          viewed_at: p.viewed_at,
          wishlist: wl,
          wishlist_count: wl.length,
          created_at: p.created_at,
        };
      }),
    };
  }

  const supabase = getSupabaseAdmin();

  const { data: group, error: groupErr } = await supabase
    .from("groups")
    .select(
      "id, name, country, budget_amount, currency, event_date, event_place, notes, invite_token, invite_enabled, allow_admin_view, view_results_requested_at, status, drawn_at, needs_redraw, created_at"
    )
    .eq("admin_token", adminToken)
    .single();

  let finalGroup = group;

  if (groupErr || !finalGroup) {
    const { data: fallbackGroup, error: fallbackErr } = await supabase
      .from("groups")
      .select(
        "id, name, budget_amount, currency, event_date, event_place, notes, invite_token, invite_enabled, allow_admin_view, view_results_requested_at, status, drawn_at, needs_redraw, created_at"
      )
      .eq("admin_token", adminToken)
      .single();

    if (fallbackErr || !fallbackGroup) {
      const { data: minFallback, error: minErr } = await supabase
        .from("groups")
        .select(
          "id, name, budget_amount, currency, event_date, event_place, notes, allow_admin_view, status, drawn_at, created_at"
        )
        .eq("admin_token", adminToken)
        .single();

      if (minErr || !minFallback) return null;
      finalGroup = {
        ...minFallback,
        country: null,
        invite_token: null,
        invite_enabled: minFallback.status !== "drawn",
        needs_redraw: false,
        view_results_requested_at: null,
      };
    } else {
      finalGroup = {
        ...fallbackGroup,
        country: null,
      };
    }
  }

  if (!finalGroup.invite_token) {
    // Generar invite_token automáticamente si el grupo era anterior
    const generatedInvite = generateSecureToken(24);
    await supabase
      .from("groups")
      .update({ invite_token: generatedInvite })
      .eq("id", finalGroup.id);
    finalGroup.invite_token = generatedInvite;
  }

  let { data: participants, error: partErr } = await supabase
    .from("participants")
    .select(
      "id, name, phone, token, link_opened_at, profile_completed_at, viewed_at, wishlist, created_at"
    )
    .eq("group_id", finalGroup.id)
    .order("created_at", { ascending: true });

  if (partErr) {
    const fallbackPart = await supabase
      .from("participants")
      .select("id, name, phone, token, viewed_at, wishlist, created_at")
      .eq("group_id", finalGroup.id)
      .order("created_at", { ascending: true });

    participants = (fallbackPart.data || []).map((p) => ({
      ...p,
      link_opened_at: p.viewed_at,
      profile_completed_at: null,
    }));
  }

  return {
    group: finalGroup,
    adminToken,
    participants: (participants || []).map((p) => {
      const wl = normalizeWishlist(p.wishlist);
      return {
        id: p.id,
        name: p.name,
        phone: p.phone,
        token: p.token,
        link_opened_at: p.link_opened_at || p.viewed_at || null,
        profile_completed_at:
          p.profile_completed_at || (wl.length > 0 ? p.created_at : null),
        viewed_at: p.viewed_at,
        wishlist: wl,
        wishlist_count: wl.length,
        created_at: p.created_at,
      };
    }),
  };
}

/**
 * 3. Actualizar datos del grupo (Panel de Admin)
 */
export async function updateGroupDetailsAction(
  adminToken: string,
  input: {
    name: string;
    country?: string | null;
    budgetAmount: number;
    currency?: string | null;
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

    const budget = Math.max(0, Math.round(Number(input.budgetAmount) || 0));
    if (budget <= 0) {
      return { ok: false, error: "Ingresa un monto de presupuesto mayor a 0." };
    }

    const cleanCountry =
      input.country !== undefined ? input.country?.trim() || null : undefined;

    const rawCurrency = input.currency?.trim().toUpperCase();
    const cleanCurrency =
      rawCurrency && isValidCurrencyCode(rawCurrency) ? rawCurrency : undefined;

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };

      group.name = cleanName;
      if (cleanCountry !== undefined) group.country = cleanCountry;
      group.budget_amount = budget;
      if (cleanCurrency) group.currency = cleanCurrency;
      group.event_date = input.eventDate?.trim() || null;
      group.event_place = input.eventPlace?.trim() || null;
      group.notes = input.notes?.trim() || null;

      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true };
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

    const basePayload: Record<string, unknown> = {
      name: cleanName,
      budget_amount: budget,
      event_date: input.eventDate?.trim() || null,
      event_place: input.eventPlace?.trim() || null,
      notes: input.notes?.trim() || null,
    };
    if (cleanCurrency) {
      basePayload.currency = cleanCurrency;
    }

    const payloadWithCountry =
      cleanCountry !== undefined
        ? { ...basePayload, country: cleanCountry }
        : basePayload;

    let { error } = await supabase
      .from("groups")
      .update(payloadWithCountry)
      .eq("id", group.id);

    if (error && cleanCountry !== undefined) {
      const retry = await supabase
        .from("groups")
        .update(basePayload)
        .eq("id", group.id);
      error = retry.error;
    }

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
 * 4. Agregar participante al grupo desde el Panel de Admin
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

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };

      const existing = db.participants.filter((p) => p.group_id === group.id);
      const duplicate = existing.some(
        (p) => p.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Ya existe un participante llamado "${cleanName}" en este grupo.`,
        };
      }

      db.participants.push({
        id: newUuid(),
        group_id: group.id,
        name: cleanName,
        phone: input.phone?.trim() || null,
        token: generateSecureToken(24),
        wishlist: [],
        link_opened_at: null,
        profile_completed_at: null,
        viewed_at: null,
        created_at: new Date().toISOString(),
      });

      const addedAfterDraw = group.status === "drawn";
      if (addedAfterDraw) {
        group.needs_redraw = true;
      }

      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true, data: { addedAfterDraw } };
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
 * 5. Editar participante desde el Panel de Admin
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

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };

      const p = db.participants.find(
        (item) => item.id === participantId && item.group_id === group.id
      );
      if (!p) return { ok: false, error: "Participante no encontrado." };

      p.name = cleanName;
      p.phone = input.phone?.trim() || null;
      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true };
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
    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };

      db.participants = db.participants.filter(
        (p) => !(p.id === participantId && p.group_id === group.id)
      );

      const deletedAfterDraw = group.status === "drawn";
      if (deletedAfterDraw) {
        db.assignments = db.assignments.filter((a) => a.group_id !== group.id);
        group.needs_redraw = true;
      }

      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true, data: { deletedAfterDraw } };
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
 * Al realizar el sorteo, cierra automáticamente el link general de invitación (invite_enabled = false).
 */
export async function performDrawAction(
  adminToken: string
): Promise<ActionResponse> {
  try {
    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };

      const participants = db.participants
        .filter((p) => p.group_id === group.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));

      if (participants.length < 3) {
        return {
          ok: false,
          error: "Se necesitan al menos 3 participantes para realizar el sorteo.",
        };
      }

      const pairs = generateSattoloAssignments(participants.map((p) => p.id));
      const nowIso = new Date().toISOString();

      db.assignments = db.assignments.filter((a) => a.group_id !== group.id);
      for (const pair of pairs) {
        db.assignments.push({
          id: newUuid(),
          group_id: group.id,
          giver_id: pair.giverId,
          receiver_id: pair.receiverId,
          created_at: nowIso,
        });
      }

      for (const p of db.participants) {
        if (p.group_id === group.id) {
          p.viewed_at = null;
        }
      }

      group.status = "drawn";
      group.drawn_at = nowIso;
      group.needs_redraw = false;
      group.invite_enabled = false; // Cerrar link de invitación automáticamente

      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true };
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

    const participantIds = participants.map((p) => p.id);
    const pairs = generateSattoloAssignments(participantIds);

    const { error: delErr } = await supabase
      .from("assignments")
      .delete()
      .eq("group_id", group.id);

    if (delErr) {
      return { ok: false, error: "Error al preparar el nuevo sorteo." };
    }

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

    await supabase
      .from("participants")
      .update({ viewed_at: null })
      .eq("group_id", group.id);

    const nowIso = new Date().toISOString();
    const { error: updErr } = await supabase
      .from("groups")
      .update({
        status: "drawn",
        drawn_at: nowIso,
        needs_redraw: false,
        invite_enabled: false,
      })
      .eq("id", group.id);

    if (updErr) {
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
 * 8. Solicitar autorización a Soporte (Super Admin) para "Permitir ver resultados"
 * SEGURIDAD: El organizador ya NO puede activar allow_admin_view por su cuenta.
 * Solo registra la solicitud pendiente (view_results_requested_at) para que el Super Admin apruebe.
 */
export async function requestAdminViewPermissionAction(
  adminToken: string
): Promise<ActionResponse<{ requestedAt: string; alreadyAuthorized: boolean }>> {
  try {
    if (!adminToken || adminToken.length < 32) {
      return { ok: false, error: "Token de administrador inválido." };
    }

    const nowIso = new Date().toISOString();

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };
      if (group.allow_admin_view) {
        return { ok: true, data: { requestedAt: nowIso, alreadyAuthorized: true } };
      }
      group.view_results_requested_at = group.view_results_requested_at || nowIso;
      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      revalidatePath("/super-admin");
      return {
        ok: true,
        data: {
          requestedAt: group.view_results_requested_at,
          alreadyAuthorized: false,
        },
      };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, allow_admin_view")
      .eq("admin_token", adminToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    if (group.allow_admin_view) {
      return { ok: true, data: { requestedAt: nowIso, alreadyAuthorized: true } };
    }

    const { error } = await supabase
      .from("groups")
      .update({ view_results_requested_at: nowIso })
      .eq("id", group.id);

    if (error) {
      // Si la columna aún no se agregó en Supabase, no bloqueamos el contacto por WhatsApp
      console.warn("Could not persist view_results_requested_at:", error.message);
    }

    revalidatePath(`/admin/${adminToken}`);
    revalidatePath("/super-admin");
    return { ok: true, data: { requestedAt: nowIso, alreadyAuthorized: false } };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error al registrar la solicitud de autorización.",
    };
  }
}

/**
 * 8b. Activar / Desactivar el Link General de Invitación (invite_enabled)
 */
export async function toggleInviteLinkAction(
  adminToken: string,
  enabled: boolean
): Promise<ActionResponse> {
  try {
    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };
      group.invite_enabled = Boolean(enabled);
      await writeLocalDb(db);
      revalidatePath(`/admin/${adminToken}`);
      return { ok: true };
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
      .update({ invite_enabled: Boolean(enabled) })
      .eq("id", group.id);

    if (error) {
      return {
        ok: false,
        error:
          "No se pudo cambiar el estado del link de invitación. Asegúrate de haber ejecutado el SQL actualizado en Supabase.",
      };
    }

    revalidatePath(`/admin/${adminToken}`);
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error al cambiar estado del link de invitación.",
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
    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.admin_token === adminToken);
      if (!group) return { ok: false, error: "Grupo no encontrado." };
      if (!group.allow_admin_view) {
        return {
          ok: false,
          error: "El permiso para ver resultados está desactivado en este grupo.",
        };
      }
      if (group.status !== "drawn") {
        return { ok: false, error: "El sorteo aún no se ha realizado." };
      }

      const nameMap = new Map<string, string>();
      db.participants
        .filter((p) => p.group_id === group.id)
        .forEach((p) => nameMap.set(p.id, p.name));

      const result: AssignmentPairView[] = db.assignments
        .filter((a) => a.group_id === group.id)
        .map((a) => ({
          giver_id: a.giver_id,
          giver_name: nameMap.get(a.giver_id) || "Participante",
          receiver_id: a.receiver_id,
          receiver_name: nameMap.get(a.receiver_id) || "Participante",
        }));

      return { ok: true, data: result };
    }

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
 * Registra automáticamente:
 * - link_opened_at: la primera vez que el participante abre su link (incluso antes del sorteo).
 * - viewed_at: la primera vez que el participante abre su link cuando el sorteo ya se realizó.
 */
export async function getParticipantViewData(
  participantToken: string
): Promise<ParticipantPagePayload | null> {
  if (!participantToken || participantToken.length < 32) return null;

  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const participant = db.participants.find((p) => p.token === participantToken);
    if (!participant) return null;

    const group = db.groups.find((g) => g.id === participant.group_id);
    if (!group) return null;

    const nowIso = new Date().toISOString();
    let dbModified = false;

    if (!participant.link_opened_at) {
      participant.link_opened_at = nowIso;
      dbModified = true;
    }

    let assignedTo: { name: string; wishlist: WishlistItem[] } | null = null;
    let viewedAt = participant.viewed_at;
    let isFirstView = false;

    if (group.status === "drawn") {
      const assignment = db.assignments.find(
        (a) => a.group_id === group.id && a.giver_id === participant.id
      );
      if (assignment) {
        const receiver = db.participants.find(
          (p) => p.id === assignment.receiver_id && p.group_id === group.id
        );
        if (receiver) {
          assignedTo = {
            name: receiver.name,
            wishlist: normalizeWishlist(receiver.wishlist),
          };
          if (!participant.viewed_at) {
            participant.viewed_at = nowIso;
            viewedAt = nowIso;
            isFirstView = true;
            dbModified = true;
          }
        }
      }
    }

    if (dbModified) {
      await writeLocalDb(db);
    }

    const wl = normalizeWishlist(participant.wishlist);

    return {
      participant: {
        id: participant.id,
        name: participant.name,
        phone: participant.phone,
        token: participant.token,
        wishlist: wl,
        link_opened_at: participant.link_opened_at,
        profile_completed_at:
          participant.profile_completed_at || (wl.length > 0 ? participant.created_at : null),
        viewed_at: viewedAt,
        is_first_view: isFirstView,
      },
      group: {
        name: group.name,
        budget_amount: group.budget_amount,
        currency: group.currency,
        event_date: group.event_date,
        event_place: group.event_place,
        notes: group.notes,
        status: group.status,
        needs_redraw: group.needs_redraw,
      },
      assignedTo,
    };
  }

  const supabase = getSupabaseAdmin();

  let { data: participant, error: partErr } = await supabase
    .from("participants")
    .select(
      "id, group_id, name, phone, token, wishlist, link_opened_at, profile_completed_at, viewed_at, created_at"
    )
    .eq("token", participantToken)
    .single();

  if (partErr || !participant) {
    const fallbackRes = await supabase
      .from("participants")
      .select("id, group_id, name, phone, token, wishlist, viewed_at, created_at")
      .eq("token", participantToken)
      .single();
    if (fallbackRes.error || !fallbackRes.data) return null;
    participant = {
      ...fallbackRes.data,
      link_opened_at: fallbackRes.data.viewed_at,
      profile_completed_at: null,
    };
  }

  const nowIso = new Date().toISOString();
  let linkOpenedAt = participant.link_opened_at;

  // Registrar primera vez que el participante abre su link (antes o después del sorteo)
  if (!linkOpenedAt) {
    linkOpenedAt = nowIso;
    await supabase
      .from("participants")
      .update({ link_opened_at: nowIso })
      .eq("id", participant.id);
  }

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

        if (!participant.viewed_at) {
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

  const wl = normalizeWishlist(participant.wishlist);

  return {
    participant: {
      id: participant.id,
      name: participant.name,
      phone: participant.phone,
      token: participant.token,
      wishlist: wl,
      link_opened_at: linkOpenedAt,
      profile_completed_at:
        participant.profile_completed_at || (wl.length > 0 ? participant.created_at : null),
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
 * 11. Guardar / Actualizar datos personales (Nombre, Teléfono) y Lista de deseos del participante
 * Exige al menos 1 deseo escrito para marcar profile_completed_at ("Datos y deseos listos").
 */
export async function updateParticipantProfileAndWishlistAction(
  participantToken: string,
  input: {
    name: string;
    phone?: string | null;
    items: WishlistItem[];
  }
): Promise<
  ActionResponse<{
    name: string;
    phone: string | null;
    wishlist: WishlistItem[];
    profile_completed_at: string;
  }>
> {
  try {
    if (!participantToken || participantToken.length < 32) {
      return { ok: false, error: "Link de participante inválido." };
    }

    const cleanName = input.name?.trim();
    if (!cleanName || cleanName.length < 2) {
      return {
        ok: false,
        error: "Por favor ingresa tu nombre o apodo (mínimo 2 caracteres).",
      };
    }

    const cleanPhone = input.phone?.trim() || null;

    const sanitized: WishlistItem[] = (input.items || [])
      .map((item, idx) => ({
        id: item.id || `wish-${idx}-${Date.now()}`,
        title: (item.title || "").trim().slice(0, 180),
        url: item.url ? sanitizeOptionalUrl(item.url.trim()) : undefined,
      }))
      .filter((item) => item.title.length > 0)
      .slice(0, 5);

    if (sanitized.length === 0) {
      return {
        ok: false,
        error:
          "Por favor escribe al menos 1 deseo en tu lista para completar tus datos.",
      };
    }

    const nowIso = new Date().toISOString();

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const participant = db.participants.find((p) => p.token === participantToken);
      if (!participant) {
        return { ok: false, error: "Participante no encontrado." };
      }

      // Verificar que no choque el nombre con otro participante del mismo grupo
      const duplicate = db.participants.some(
        (p) =>
          p.group_id === participant.group_id &&
          p.id !== participant.id &&
          p.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Ya hay otra persona registrada como "${cleanName}" en este grupo.`,
        };
      }

      participant.name = cleanName;
      participant.phone = cleanPhone;
      participant.wishlist = sanitized;
      participant.link_opened_at = participant.link_opened_at || nowIso;
      participant.profile_completed_at = nowIso;

      await writeLocalDb(db);
      revalidatePath(`/p/${participantToken}`);
      return {
        ok: true,
        data: {
          name: cleanName,
          phone: cleanPhone,
          wishlist: sanitized,
          profile_completed_at: nowIso,
        },
      };
    }

    const supabase = getSupabaseAdmin();

    const { data: participant } = await supabase
      .from("participants")
      .select("id, group_id")
      .eq("token", participantToken)
      .single();

    if (!participant) {
      return { ok: false, error: "Participante no encontrado." };
    }

    const { data: existing } = await supabase
      .from("participants")
      .select("id, name")
      .eq("group_id", participant.group_id);

    const duplicate = (existing || []).some(
      (p) =>
        p.id !== participant.id &&
        p.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Ya hay otra persona registrada como "${cleanName}" en este grupo.`,
      };
    }

    const { error } = await supabase
      .from("participants")
      .update({
        name: cleanName,
        phone: cleanPhone,
        wishlist: sanitized,
        profile_completed_at: nowIso,
      })
      .eq("id", participant.id);

    if (error) {
      // Fallback si la columna profile_completed_at aún no está en la tabla
      const fallbackUpd = await supabase
        .from("participants")
        .update({
          name: cleanName,
          phone: cleanPhone,
          wishlist: sanitized,
        })
        .eq("id", participant.id);

      if (fallbackUpd.error) {
        return { ok: false, error: "No se pudieron guardar tus datos." };
      }
    }

    revalidatePath(`/p/${participantToken}`);
    return {
      ok: true,
      data: {
        name: cleanName,
        phone: cleanPhone,
        wishlist: sanitized,
        profile_completed_at: nowIso,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error al guardar tus datos y lista de deseos.",
    };
  }
}

/**
 * 12. Obtener datos del grupo por Link General de Invitación (/unirse/[inviteToken])
 */
export async function getGroupByInviteTokenData(
  inviteToken: string
): Promise<GroupJoinPayload | null> {
  if (!inviteToken || inviteToken.length < 32) return null;

  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const group = db.groups.find((g) => g.invite_token === inviteToken);
    if (!group) return null;

    const count = db.participants.filter((p) => p.group_id === group.id).length;

    return {
      inviteToken,
      group: {
        id: group.id,
        name: group.name,
        budget_amount: group.budget_amount,
        currency: group.currency,
        event_date: group.event_date,
        event_place: group.event_place,
        notes: group.notes,
        status: group.status,
        invite_enabled: group.invite_enabled !== false,
        participant_count: count,
      },
    };
  }

  const supabase = getSupabaseAdmin();

  const { data: group, error } = await supabase
    .from("groups")
    .select(
      "id, name, budget_amount, currency, event_date, event_place, notes, status, invite_enabled"
    )
    .eq("invite_token", inviteToken)
    .single();

  if (error || !group) return null;

  const { count } = await supabase
    .from("participants")
    .select("id", { count: "exact", head: true })
    .eq("group_id", group.id);

  return {
    inviteToken,
    group: {
      id: group.id,
      name: group.name,
      budget_amount: group.budget_amount,
      currency: group.currency,
      event_date: group.event_date,
      event_place: group.event_place,
      notes: group.notes,
      status: group.status,
      invite_enabled: group.invite_enabled !== false,
      participant_count: count || 0,
    },
  };
}

/**
 * 13. Inscribirse como nuevo integrante desde el Link General de Invitación (/unirse/[inviteToken])
 * Crea al participante con su Nombre, Teléfono y Lista de Deseos (mínimo 1 deseo obligatorio),
 * marca link_opened_at y profile_completed_at como completados, y devuelve su token único (/p/[token]).
 */
export async function joinGroupViaInviteAction(
  inviteToken: string,
  input: {
    name: string;
    phone?: string | null;
    items: WishlistItem[];
  }
): Promise<ActionResponse<{ participantToken: string; participantName: string }>> {
  try {
    if (!inviteToken || inviteToken.length < 32) {
      return { ok: false, error: "Link de invitación inválido." };
    }

    const cleanName = input.name?.trim();
    if (!cleanName || cleanName.length < 2) {
      return {
        ok: false,
        error: "Por favor ingresa tu nombre o apodo (mínimo 2 caracteres).",
      };
    }

    const cleanPhone = input.phone?.trim() || null;

    const sanitized: WishlistItem[] = (input.items || [])
      .map((item, idx) => ({
        id: item.id || `wish-${idx}-${Date.now()}`,
        title: (item.title || "").trim().slice(0, 180),
        url: item.url ? sanitizeOptionalUrl(item.url.trim()) : undefined,
      }))
      .filter((item) => item.title.length > 0)
      .slice(0, 5);

    if (sanitized.length === 0) {
      return {
        ok: false,
        error:
          "Escribe al menos 1 opción en tu lista de deseos para completar tu inscripción.",
      };
    }

    const participantToken = generateSecureToken(24);
    const nowIso = new Date().toISOString();

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.invite_token === inviteToken);
      if (!group) {
        return { ok: false, error: "Grupo no encontrado." };
      }

      if (group.invite_enabled === false) {
        return {
          ok: false,
          error: "Las inscripciones para este grupo están cerradas.",
        };
      }

      const duplicate = db.participants.some(
        (p) =>
          p.group_id === group.id &&
          p.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Ya existe un integrante inscrito con el nombre "${cleanName}". Si eres tú, pídele tu link personal al organizador o agrega tu apellido.`,
        };
      }

      db.participants.push({
        id: newUuid(),
        group_id: group.id,
        name: cleanName,
        phone: cleanPhone,
        token: participantToken,
        wishlist: sanitized,
        link_opened_at: nowIso,
        profile_completed_at: nowIso,
        viewed_at: null,
        created_at: nowIso,
      });

      if (group.status === "drawn") {
        group.needs_redraw = true;
      }

      await writeLocalDb(db);
      return {
        ok: true,
        data: {
          participantToken,
          participantName: cleanName,
        },
      };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, status, invite_enabled, admin_token")
      .eq("invite_token", inviteToken)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    if (group.invite_enabled === false) {
      return {
        ok: false,
        error: "Las inscripciones por link para este grupo están cerradas.",
      };
    }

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
        error: `Ya existe un integrante inscrito con el nombre "${cleanName}". Agrega tu apellido o inicial para diferenciarte.`,
      };
    }

    const { error: insErr } = await supabase.from("participants").insert({
      group_id: group.id,
      name: cleanName,
      phone: cleanPhone,
      token: participantToken,
      wishlist: sanitized,
      link_opened_at: nowIso,
      profile_completed_at: nowIso,
    });

    if (insErr) {
      // Fallback sin las columnas nuevas si el usuario aún no migró
      const fallbackIns = await supabase.from("participants").insert({
        group_id: group.id,
        name: cleanName,
        phone: cleanPhone,
        token: participantToken,
        wishlist: sanitized,
      });
      if (fallbackIns.error) {
        return { ok: false, error: "No se pudo completar tu inscripción." };
      }
    }

    if (group.status === "drawn") {
      await supabase
        .from("groups")
        .update({ needs_redraw: true })
        .eq("id", group.id);
    }

    if (group.admin_token) {
      revalidatePath(`/admin/${group.admin_token}`);
    }

    return {
      ok: true,
      data: {
        participantToken,
        participantName: cleanName,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al inscribirse en el grupo.",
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

/**
 * Valida la contraseña maestra de Super Admin en el servidor
 */
function verifySuperAdminPassword(password: string): boolean {
  const expected = process.env.SUPER_ADMIN_PASSWORD || "AdminAmigo2026!";
  return Boolean(password && password === expected);
}

/**
 * 14. Obtener KPIs globales y listado completo de grupos y participantes para el Super Admin (/super-admin)
 */
export async function getSuperAdminDashboardAction(
  password: string
): Promise<ActionResponse<SuperAdminDashboardPayload>> {
  try {
    if (!verifySuperAdminPassword(password)) {
      return {
        ok: false,
        error: "Contraseña de Super Admin incorrecta.",
      };
    }

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const sortedGroups = [...db.groups].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );

      return {
        ok: true,
        data: buildSuperAdminPayload(sortedGroups, db.participants),
      };
    }

    const supabase = getSupabaseAdmin();

    // Consultar todos los grupos ordenados del más reciente al más antiguo
    let { data: groups, error: groupErr } = await supabase
      .from("groups")
      .select(
        "id, name, country, budget_amount, currency, event_date, event_place, status, drawn_at, created_at, admin_token, invite_token, invite_enabled, allow_admin_view, view_results_requested_at"
      )
      .order("created_at", { ascending: false });

    if (groupErr || !groups) {
      const fallbackNoCountry = await supabase
        .from("groups")
        .select(
          "id, name, budget_amount, currency, event_date, event_place, status, drawn_at, created_at, admin_token, invite_token, invite_enabled, allow_admin_view, view_results_requested_at"
        )
        .order("created_at", { ascending: false });

      if (!fallbackNoCountry.error && fallbackNoCountry.data) {
        groups = fallbackNoCountry.data.map((g) => ({
          ...g,
          country: null,
        }));
      } else {
        const fallbackGroups = await supabase
          .from("groups")
          .select(
            "id, name, budget_amount, currency, event_date, event_place, status, drawn_at, created_at, admin_token, invite_token, invite_enabled, allow_admin_view"
          )
          .order("created_at", { ascending: false });

        if (fallbackGroups.error || !fallbackGroups.data) {
          const minGroups = await supabase
            .from("groups")
            .select(
              "id, name, budget_amount, currency, event_date, event_place, status, drawn_at, created_at, admin_token, allow_admin_view"
            )
            .order("created_at", { ascending: false });

          if (minGroups.error || !minGroups.data) {
            return {
              ok: false,
              error: "No se pudieron cargar los grupos desde Supabase.",
            };
          }

          groups = minGroups.data.map((g) => ({
            ...g,
            country: null,
            invite_token: null,
            invite_enabled: g.status !== "drawn",
            view_results_requested_at: null,
          }));
        } else {
          groups = fallbackGroups.data.map((g) => ({
            ...g,
            country: null,
            view_results_requested_at: null,
          }));
        }
      }
    }

    // Consultar todos los participantes
    let { data: participants, error: partErr } = await supabase
      .from("participants")
      .select(
        "id, group_id, name, phone, token, wishlist, link_opened_at, profile_completed_at, viewed_at, created_at"
      )
      .order("created_at", { ascending: true });

    if (partErr || !participants) {
      const fallbackParts = await supabase
        .from("participants")
        .select("id, group_id, name, phone, token, wishlist, viewed_at, created_at")
        .order("created_at", { ascending: true });

      participants = (fallbackParts.data || []).map((p) => ({
        ...p,
        link_opened_at: p.viewed_at,
        profile_completed_at: null,
      }));
    }

    return {
      ok: true,
      data: buildSuperAdminPayload(groups || [], participants || []),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al cargar el panel de Super Admin.",
    };
  }
}

/**
 * 15. Eliminar un grupo completo desde el Super Admin
 */
export async function deleteGroupBySuperAdminAction(
  password: string,
  groupId: string
): Promise<ActionResponse> {
  try {
    if (!verifySuperAdminPassword(password)) {
      return {
        ok: false,
        error: "Contraseña de Super Admin incorrecta.",
      };
    }

    if (!groupId) {
      return { ok: false, error: "ID de grupo inválido." };
    }

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      db.groups = db.groups.filter((g) => g.id !== groupId);
      db.participants = db.participants.filter((p) => p.group_id !== groupId);
      db.assignments = db.assignments.filter((a) => a.group_id !== groupId);
      await writeLocalDb(db);
      revalidatePath("/super-admin");
      return { ok: true };
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("groups").delete().eq("id", groupId);

    if (error) {
      return { ok: false, error: "No se pudo eliminar el grupo." };
    }

    revalidatePath("/super-admin");
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al eliminar el grupo.",
    };
  }
}

/**
 * 16. Autorizar, revocar o rechazar el permiso "Ver resultados" de un grupo (Exclusivo Super Admin)
 */
export async function setGroupAllowAdminViewBySuperAdminAction(
  password: string,
  groupId: string,
  allow: boolean
): Promise<ActionResponse> {
  try {
    if (!verifySuperAdminPassword(password)) {
      return {
        ok: false,
        error: "Contraseña de Super Admin incorrecta.",
      };
    }

    if (!groupId) {
      return { ok: false, error: "ID de grupo inválido." };
    }

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.id === groupId);
      if (!group) return { ok: false, error: "Grupo no encontrado." };
      group.allow_admin_view = Boolean(allow);
      group.view_results_requested_at = null;
      await writeLocalDb(db);
      revalidatePath("/super-admin");
      revalidatePath(`/admin/${group.admin_token}`);
      return { ok: true };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, admin_token")
      .eq("id", groupId)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    const { error } = await supabase
      .from("groups")
      .update({
        allow_admin_view: Boolean(allow),
        view_results_requested_at: null,
      })
      .eq("id", group.id);

    if (error) {
      // Fallback si la columna view_results_requested_at aún no existe en Supabase
      const fallbackUpd = await supabase
        .from("groups")
        .update({ allow_admin_view: Boolean(allow) })
        .eq("id", group.id);
      if (fallbackUpd.error) {
        return {
          ok: false,
          error: "No se pudo actualizar el permiso de ver resultados.",
        };
      }
    }

    revalidatePath("/super-admin");
    if (group.admin_token) {
      revalidatePath(`/admin/${group.admin_token}`);
    }
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al autorizar permiso.",
    };
  }
}

/**
 * 17. Ver las asignaciones del sorteo de un grupo desde el Super Admin (Soporte)
 */
export async function getGroupAssignmentsBySuperAdminAction(
  password: string,
  groupId: string
): Promise<ActionResponse<AssignmentPairView[]>> {
  try {
    if (!verifySuperAdminPassword(password)) {
      return {
        ok: false,
        error: "Contraseña de Super Admin incorrecta.",
      };
    }

    if (!groupId) {
      return { ok: false, error: "ID de grupo inválido." };
    }

    if (!isSupabaseConfigured()) {
      const db = await readLocalDb();
      const group = db.groups.find((g) => g.id === groupId);
      if (!group) return { ok: false, error: "Grupo no encontrado." };
      if (group.status !== "drawn") {
        return { ok: false, error: "Este grupo aún no ha realizado el sorteo." };
      }

      const nameMap = new Map<string, string>();
      db.participants
        .filter((p) => p.group_id === group.id)
        .forEach((p) => nameMap.set(p.id, p.name));

      const result: AssignmentPairView[] = db.assignments
        .filter((a) => a.group_id === group.id)
        .map((a) => ({
          giver_id: a.giver_id,
          giver_name: nameMap.get(a.giver_id) || "Participante",
          receiver_id: a.receiver_id,
          receiver_name: nameMap.get(a.receiver_id) || "Participante",
        }));

      return { ok: true, data: result };
    }

    const supabase = getSupabaseAdmin();
    const { data: group } = await supabase
      .from("groups")
      .select("id, status")
      .eq("id", groupId)
      .single();

    if (!group) {
      return { ok: false, error: "Grupo no encontrado." };
    }

    if (group.status !== "drawn") {
      return { ok: false, error: "Este grupo aún no ha realizado el sorteo." };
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
      error:
        err instanceof Error
          ? err.message
          : "Error al consultar las asignaciones del grupo.",
    };
  }
}

function buildSuperAdminPayload(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawGroups: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawParticipants: any[]
): SuperAdminDashboardPayload {
  const partsByGroup = new Map<string, ParticipantAdminView[]>();

  let totalParticipants = 0;
  let openedLinkCount = 0;
  let completedProfileCount = 0;
  let viewedDrawCount = 0;
  let totalWishes = 0;

  for (const p of rawParticipants) {
    const wl = normalizeWishlist(p.wishlist);
    const linkOpened = p.link_opened_at || p.viewed_at || null;
    const profileCompleted =
      p.profile_completed_at || (wl.length > 0 ? p.created_at : null);

    totalParticipants++;
    if (linkOpened) openedLinkCount++;
    if (profileCompleted) completedProfileCount++;
    if (p.viewed_at) viewedDrawCount++;
    totalWishes += wl.length;

    const viewItem: ParticipantAdminView = {
      id: p.id,
      name: p.name,
      phone: p.phone || null,
      token: p.token,
      link_opened_at: linkOpened,
      profile_completed_at: profileCompleted,
      viewed_at: p.viewed_at || null,
      wishlist: wl,
      wishlist_count: wl.length,
      created_at: p.created_at,
    };

    const list = partsByGroup.get(p.group_id) || [];
    list.push(viewItem);
    partsByGroup.set(p.group_id, list);
  }

  let drawnGroups = 0;
  let draftGroups = 0;
  let pendingViewRequests = 0;

  const countryStatsMap = new Map<
    string,
    { groups_count: number; participants_count: number }
  >();
  const distinctCountries = new Set<string>();

  const groupItems: SuperAdminGroupItem[] = rawGroups.map((g) => {
    if (g.status === "drawn") {
      drawnGroups++;
    } else {
      draftGroups++;
    }

    const allowAdminView = Boolean(g.allow_admin_view);
    const viewResultsRequestedAt = g.view_results_requested_at || null;
    if (viewResultsRequestedAt && !allowAdminView) {
      pendingViewRequests++;
    }

    const gParts = partsByGroup.get(g.id) || [];
    const countryLabel =
      typeof g.country === "string" && g.country.trim()
        ? g.country.trim()
        : null;

    if (countryLabel) {
      distinctCountries.add(countryLabel);
    }

    const statKey = countryLabel || "Sin país (anteriores)";
    const currentStat = countryStatsMap.get(statKey) || {
      groups_count: 0,
      participants_count: 0,
    };
    currentStat.groups_count += 1;
    currentStat.participants_count += gParts.length;
    countryStatsMap.set(statKey, currentStat);

    return {
      id: g.id,
      name: g.name,
      country: countryLabel,
      budget_amount: g.budget_amount,
      currency: g.currency || "CLP",
      event_date: g.event_date || null,
      event_place: g.event_place || null,
      status: g.status,
      drawn_at: g.drawn_at || null,
      created_at: g.created_at,
      admin_token: g.admin_token,
      invite_token: g.invite_token || null,
      invite_enabled: g.invite_enabled !== false,
      allow_admin_view: allowAdminView,
      view_results_requested_at: viewResultsRequestedAt,
      participant_count: gParts.length,
      opened_count: gParts.filter((item) => Boolean(item.link_opened_at)).length,
      completed_count: gParts.filter((item) => Boolean(item.profile_completed_at))
        .length,
      viewed_draw_count: gParts.filter((item) => Boolean(item.viewed_at)).length,
      participants: gParts,
    };
  });

  const countriesBreakdown: CountryUsageStat[] = Array.from(
    countryStatsMap.entries()
  )
    .map(([country, stats]) => ({
      country,
      groups_count: stats.groups_count,
      participants_count: stats.participants_count,
    }))
    .sort((a, b) => {
      if (b.groups_count !== a.groups_count) {
        return b.groups_count - a.groups_count;
      }
      return b.participants_count - a.participants_count;
    });

  return {
    kpis: {
      total_groups: rawGroups.length,
      drawn_groups: drawnGroups,
      draft_groups: draftGroups,
      total_participants: totalParticipants,
      participants_opened_link: openedLinkCount,
      participants_completed_profile: completedProfileCount,
      participants_viewed_draw: viewedDrawCount,
      total_wishes: totalWishes,
      pending_view_requests: pendingViewRequests,
      countries_count: distinctCountries.size,
    },
    countries_breakdown: countriesBreakdown,
    groups: groupItems,
  };
}


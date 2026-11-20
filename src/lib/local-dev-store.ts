import "server-only";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";
import { GroupData, WishlistItem } from "./types";

export interface LocalGroupRow extends GroupData {
  admin_token: string;
  invite_token: string;
  invite_enabled: boolean;
}

export interface LocalParticipantRow {
  id: string;
  group_id: string;
  name: string;
  phone: string | null;
  token: string;
  wishlist: WishlistItem[];
  link_opened_at: string | null;
  profile_completed_at: string | null;
  viewed_at: string | null;
  created_at: string;
}

export interface LocalAssignmentRow {
  id: string;
  group_id: string;
  giver_id: string;
  receiver_id: string;
  created_at: string;
}

interface LocalDbSchema {
  groups: LocalGroupRow[];
  participants: LocalParticipantRow[];
  assignments: LocalAssignmentRow[];
}

const DB_FILE_PATH = path.join(os.tmpdir(), "amigo-secreto-chile-local-db.json");

export async function readLocalDb(): Promise<LocalDbSchema> {
  try {
    const raw = await fs.readFile(DB_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalDbSchema;
    return {
      groups: parsed.groups || [],
      participants: parsed.participants || [],
      assignments: parsed.assignments || [],
    };
  } catch {
    return { groups: [], participants: [], assignments: [] };
  }
}

export async function writeLocalDb(data: LocalDbSchema): Promise<void> {
  await fs.writeFile(DB_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function newUuid(): string {
  return randomUUID();
}

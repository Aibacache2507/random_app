export type GroupStatus = "draft" | "drawn";

export interface WishlistItem {
  id: string;
  title: string;
  url?: string;
}

export interface GroupData {
  id: string;
  name: string;
  country?: string | null;
  budget_amount: number;
  currency: string;
  event_date: string | null;
  event_place: string | null;
  notes: string | null;
  invite_token?: string | null;
  invite_enabled?: boolean;
  allow_admin_view: boolean;
  view_results_requested_at?: string | null;
  status: GroupStatus;
  drawn_at: string | null;
  needs_redraw?: boolean;
  created_at: string;
}

export interface ParticipantAdminView {
  id: string;
  name: string;
  phone: string | null;
  token: string;
  link_opened_at: string | null;
  profile_completed_at: string | null;
  viewed_at: string | null;
  wishlist: WishlistItem[];
  wishlist_count: number;
  created_at: string;
}

export interface AssignmentPairView {
  giver_id: string;
  giver_name: string;
  receiver_id: string;
  receiver_name: string;
}

export interface AdminDashboardPayload {
  group: GroupData;
  adminToken: string;
  participants: ParticipantAdminView[];
}

export interface ParticipantPagePayload {
  participant: {
    id: string;
    name: string;
    phone: string | null;
    token: string;
    wishlist: WishlistItem[];
    link_opened_at: string | null;
    profile_completed_at: string | null;
    viewed_at: string | null;
    is_first_view: boolean;
  };
  group: {
    name: string;
    budget_amount: number;
    currency: string;
    event_date: string | null;
    event_place: string | null;
    notes: string | null;
    status: GroupStatus;
    needs_redraw?: boolean;
  };
  assignedTo: {
    name: string;
    wishlist: WishlistItem[];
  } | null;
}

export interface GroupJoinPayload {
  group: {
    id: string;
    name: string;
    budget_amount: number;
    currency: string;
    event_date: string | null;
    event_place: string | null;
    notes: string | null;
    status: GroupStatus;
    invite_enabled: boolean;
    participant_count: number;
  };
  inviteToken: string;
}

export interface SuperAdminGroupItem {
  id: string;
  name: string;
  country: string | null;
  budget_amount: number;
  currency: string;
  event_date: string | null;
  event_place: string | null;
  status: GroupStatus;
  drawn_at: string | null;
  created_at: string;
  admin_token: string;
  invite_token: string | null;
  invite_enabled: boolean;
  allow_admin_view: boolean;
  view_results_requested_at: string | null;
  participant_count: number;
  opened_count: number;
  completed_count: number;
  viewed_draw_count: number;
  participants: ParticipantAdminView[];
}

export interface CountryUsageStat {
  country: string;
  groups_count: number;
  participants_count: number;
}

export interface SuperAdminDashboardPayload {
  kpis: {
    total_groups: number;
    drawn_groups: number;
    draft_groups: number;
    total_participants: number;
    participants_opened_link: number;
    participants_completed_profile: number;
    participants_viewed_draw: number;
    total_wishes: number;
    pending_view_requests: number;
    countries_count: number;
  };
  countries_breakdown: CountryUsageStat[];
  groups: SuperAdminGroupItem[];
}

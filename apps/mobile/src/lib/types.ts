export type CoupleStatus = 'active' | 'last_chapter' | 'disconnected' | 'archived';
export type CoupleMode = 'talking_stage' | 'lovers';

export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  card_color?: string;
  birthday?: string | null;
};

export type PlaceVisit = {
  id: string;
  couple_place_id: string;
  visited_on: string;
  recorded_by: string;
  created_at: string;
};

export type PreferenceCategory =
  | 'likes'
  | 'dislikes'
  | 'allergies'
  | 'hobbies'
  | 'idols'
  | 'songs'
  | 'other';

export type PreferenceNote = {
  id: string;
  about_user: string;
  category: PreferenceCategory;
  body: string;
  created_by: string;
  created_at: string;
};

export type CoupleMember = {
  user_id: string;
  users: Profile;
};

export type Couple = {
  id: string;
  status: CoupleStatus;
  mode: CoupleMode;
  anniversary: string | null;
  started_at: string;
  last_chapter_at: string | null;
  cooldown_days: number;
  disconnect_initiator: string | null;
  background_path: string | null;
  /** The couple's own next-milestone goal in days; null = built-in ladder. */
  milestone_target: number | null;
  couple_members: CoupleMember[];
  /** Client-side: short-lived signed URL for background_path. */
  background_url?: string | null;
};

export type Invite = {
  id: string;
  code: string;
  proposed_mode: CoupleMode;
  expires_at: string;
};

export type Milestone = {
  id: string;
  badge_key: string;
  awarded_at: string;
  seen_by: string[];
};

export type PlaceStatus = 'want_to_go' | 'pending' | 'planned' | 'been_there';

export type Place = {
  id: string;
  name: string;
  category: string | null;
  is_custom: boolean;
};

export type CouplePlace = {
  id: string;
  status: PlaceStatus;
  private_note: string | null;
  /** Last visit date; visits are independent of the plan status. */
  visited_at: string | null;
  visit_count: number;
  /** Google-Maps-style category: food | togo | shopping | groceries. */
  plan_category: string;
  planned_for: string | null;
  address: string | null;
  proposed_by: string | null;
  position: number;
  photo_path: string | null;
  created_at: string;
  places: Place;
  /** Client-side: short-lived signed URL for photo_path. */
  photo_url?: string | null;
};

export type PlaceNote = {
  id: string;
  user_id: string;
  body: string | null;
  created_at: string;
};

export type Review = {
  id: string;
  place_id: string;
  user_id: string;
  stars: number;
};

export type Todo = {
  id: string;
  title: string;
  note: string | null;
  done_at: string | null;
  done_by: string | null;
  /** Optional reminder date set from the swipe-left alarm action. */
  target_date: string | null;
  created_by: string;
  created_at: string;
};

export type Moment = {
  id: string;
  uploader_id: string;
  media_type: 'photo' | 'video' | 'audio';
  storage_path: string;
  caption: string | null;
  created_at: string;
};

export type StatusMessage = {
  id: string;
  author_id: string;
  body: string;
  until: string | null;
  created_at: string;
};

export type MomentReaction = {
  id: string;
  user_id: string;
  target_id: string;
  kind: string;
  created_at: string;
};

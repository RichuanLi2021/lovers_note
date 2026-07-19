# Lovers Note — Product Plan & MVP Specification

*A private space for two. Plan dates, save memories, grow together.*

---

## 1. Product Overview

**Lovers Note** is a mobile app exclusively for two people in (or heading toward) a romantic
relationship. Unlike general social media (Instagram, RedNote/Xiaohongshu, TikTok) where sharing
is broadcast to everyone, Lovers Note gives a couple a single shared, private space to:

- Track their relationship journey (day counters, milestones, badges)
- Answer the eternal questions: *"Where should we go? Where do we eat?"*
- Keep a shared to-do / bucket list
- Save photos, videos, and audio of their moments together
- Leave each other status messages when apart
- End things gracefully if it comes to that

**Core insight / uniqueness:** The unit of the product is the *couple*, not the individual.
Every feature is designed for exactly two people. The one place the product opens up is the
place/restaurant/event rating layer — ratings and comments are shared with the whole community
(so couples help each other discover great date spots), while the couple's *interactions* on
those places stay private to the pair.

**One-line pitch:** *"Yelp for dates + a private scrapbook for two."*

### Why this can win

1. **Trivial cold start per couple.** Most social apps need a network; this app needs exactly
   one invite. If one partner installs it, the growth action is a single share link.
2. **Built-in retention loop.** Day counters, milestones, and question prompts create daily
   touchpoints; the to-do list and place lists create utility that compounds over time
   (the longer you use it, the more valuable your shared history becomes — high switching cost).
3. **The date-planning wedge is underserved.** Existing couples apps (Between, Paired, Lovewick,
   Agapé) focus on chat, quizzes, or relationship health. None owns "where do we go tonight?"
   with a community-powered, couples-specific rating layer.
4. **Virality via badges.** Shareable milestone badges ("365 days together 💕") are organic
   social-media marketing that general apps can't replicate authentically.

---

## 2. Competitive Analysis

| App | Focus | Gap Lovers Note exploits |
|---|---|---|
| **Between** (VCNC, Korea) | Private chat, calendar, photo box for couples | No date-spot discovery, no community rating layer, chat-centric |
| **Paired** | Daily questions & relationship quizzes | No memory vault, no place planning, subscription-gated early |
| **Lovewick** | Date ideas, love languages | Ideas are generic content, not community-rated real places |
| **Agapé** | Daily question + answers | Single-feature, no planning utility |
| **Cupla** | Shared couple calendar | Calendar only, no memories/ratings |
| **Instagram / RedNote** | Broadcast social | Not private, not couple-scoped; place reviews aren't couple-oriented (romance factor, price-for-two, etc.) |
| **Google Maps / Yelp** | General place reviews | No couple context, no shared lists with a partner, no relationship layer |

**Positioning:** the *utility-first* couples app. Competitors sell "relationship health"
(feels like homework); Lovers Note sells "your dates, planned and remembered" (feels like fun),
with relationship gamification as the glue.

---

## 3. Feature Specifications

Numbering below matches the original brief; refinements and naming fixes are called out inline.

### 3.1 Become Lovers (Pairing & Lovers Zone)

**Pairing flow**
1. User A signs up → gets a unique invite code / deep link / QR code.
2. User B installs the app, enters the code (or taps the link) → sees a confirmation screen
   showing A's name & photo → accepts.
3. Both choose the connection mode: **Lovers** or **Talking Stage** (see 3.4).
4. On acceptance, a `couple` record is created; both set (and must mutually confirm) the
   anniversary/start date.
5. Hard rule: **one active connection per user.** A user cannot be in two couples. Changing
   partners requires completing End of Story (3.7) first.

**Lovers Zone (the couple's home screen)**
- **Day counter** — "Together for 214 days," prominently displayed; home-screen widget
  (iOS WidgetKit / Android App Widget) in Phase 2. Widgets are a top driver of daily opens
  for this category — prioritize them.
- **Important-date reminders** — anniversaries (monthly + yearly), both birthdays, custom dates
  (first kiss, first trip…). Reminders fire via push notification; SMS reserved for the
  highest-value dates only (see §8, notification strategy).
- **Milestones & badges** — awarded on a mix of metrics:

  | Metric | Examples |
  |---|---|
  | Time | 100 days, 6 months, 1 year, 520 days… |
  | Moments | First photo uploaded, 100 moments saved |
  | Places | First place rated together, 10 dates completed, 5 cities visited |
  | Interaction | 30-day check-in streak, 50 to-dos completed together |
  | Activity | Both partners active 7 days in a row |

- **Relationship stages** — a level system computed from time + engagement (e.g., Sparks →
  Flame → Ember → Bonfire → Eternal). Stage unlocks cosmetic themes and badge frames.
  *Design guardrail:* stages must never shame low-activity couples ("your relationship level
  dropped" is a churn machine). Levels only go up; activity affects speed, not direction.
- **Badge sharing** — export a designed badge card (couple names optional, date, badge art) as
  an image for Instagram/RedNote stories. This is the primary organic-growth mechanism —
  include the app name + QR on the card.

### 3.2 Lovers Recommendation (Places, Ratings & Discovery)

The two-layer visibility model is the heart of the product:

| Layer | Content | Visible to |
|---|---|---|
| **Public** | Place page, star ratings, written reviews, photos flagged public | All app users |
| **Private (couple)** | Which list it's on, private notes, the couple's comments/reactions to each other, visit date, private photos | Only the two partners |

**Adding places**
- Search backed by **Google Places API** (autocomplete + details + photos + geocoding) so users
  never type addresses; every place has one canonical record (deduplication via Google Place ID).
- Users can also create custom entries for things not on the map (a picnic spot, a home date idea,
  an event) — these are couple-private unless the user submits them to the public catalog.
- Each place a couple saves has a status: **Want to go → Planned → Been there**.

**Rating & reviewing (after "Been there")**
- Star rating (1–5) per partner; the couple's rating shown publicly is the average.
- Couple-specific rating dimensions (the differentiator vs. Yelp):
  romance/vibe ⭐, price for two 💰, privacy/quietness 🤫, "would we come back?" 🔁.
- Written review is optional and public (attributed to the couple as "K & L, together 1 yr" —
  never full names by default).
- The couple's back-and-forth on the place (comments, teasing, inside jokes, reactions) is a
  private thread only they see.

**Discovery**
- **Weekly Top List** — refreshed weekly per city/region: top-rated restaurants, spots, events
  among couples. Requires critical mass; see cold-start mitigation in §11.
- **Search & filter** — by category, budget, area, rating dimensions ("quiet + cheap + romantic").
- **AI recommendations (Phase 3)** — an LLM (Claude API) analyzes the couple's history
  (categories they rate highly, budget patterns, areas, to-do list wishes) and generates a
  personalized "This weekend for you two" shortlist with reasoning ("You both loved quiet
  izakayas; this one near your saved neighborhood has 4.8 from couples like you").
  Also: natural-language planning — "plan us a rainy-day date under $60" → itinerary from the
  catalog.

### 3.3 Lovers To-Do

- Shared list scoped to the couple; either partner can add/edit/complete items.
- Item fields: title, note, optional linked place (from 3.2), optional target date, photos.
- Completing an item can prompt "Turn this into a Moment?" (cross-link to 3.5) and
  "Rate the place?" (cross-link to 3.2) — these cross-feature bridges are what make the app
  feel like one product instead of five.
- **Notifications:** partner gets a push notification on add/complete ("Lily added *'See the
  fireflies in June'* to your list ✨"). SMS mirror is **opt-in, off by default** (cost + spam
  fatigue — see §8).
- Nice touches: reorder by drag, "spin the wheel" random picker from the list for indecisive
  nights (cheap to build, extremely on-brand for "where should we go?").

### 3.4 Talking Stage

> Naming fix: the brief says "Taking Stage" — the intended term is **"Talking Stage"**
> (the pre-relationship, getting-to-know-you phase), and it's a great, meme-aware name. Keep it.

Same pairing mechanics, different framing — this mode is deliberately *lighter*:

| | Talking Stage | Lovers |
|---|---|---|
| Counter | "Talking for 12 days" (subtle, no anniversary) | "Together for 214 days" (celebrated) |
| To-Do & Recommendations | ✅ full access | ✅ full access |
| Love Moments | Limited (e.g., photos only, small quota) | Full (photos/video/audio) |
| Badges | Playful, low-stakes ("First date ✔", "Survived the awkward phase") | Full milestone system |
| Important-date reminders | ❌ | ✅ |
| Exit | **"Fade out"** — either person can end it instantly, no cooldown, no drama; data quietly archived | End of Story with cooldown (3.7) |

**Differentiators unique to this mode** (answering the brief's open question):
- **Icebreaker prompts** — daily "get to know you" questions both answer blind, revealed
  simultaneously (borrow the best mechanic from Paired/Agapé, but only in this mode).
- **The Question** — at any point, either person can send a "define the relationship" request.
  If both accept → animated **promotion ceremony** to Lovers mode: day counter resets to the
  chosen anniversary, talking-stage history is preserved as the "prologue" chapter of their story.
  This moment is highly screenshot-able → shareable → growth.
- **Compatibility sparks** — lightweight signals ("you both saved 3 ramen places 🍜") instead of
  heavy compatibility scores.

### 3.5 Love Moments

- Private shared vault: **photos, videos, audio clips**, each with caption, date, optional
  linked place, optional linked to-do item.
- Timeline view (scroll through your story) + map view (moments pinned where they happened) +
  album/collection grouping.
- Reactions and comment threads per moment (private).
- Partner notified on new upload (push; SMS opt-in).
- **Anniversary resurfacing** — "One year ago today" notifications recycling old moments; one of
  the strongest retention mechanics available, nearly free to build.
- Storage quota: free tier ~1–2 GB per couple; more via premium (see §12).
- Security: encrypted at rest, access via short-lived signed URLs, strict row-level access
  (see §9). Full E2EE is a roadmap item / premium differentiator — market it when ready,
  don't block MVP on it.

### 3.6 Lovers Message (Away Board)

- Not a chat app — couples already have WhatsApp/iMessage/WeChat, and competing with them is a
  losing battle. This is a **status board**: short messages about what you're doing / will be
  doing while apart.
- A message = text (+ optional emoji status + optional "until" time):
  *"Flight lands 9pm, don't wait up 🛬"*, *"In back-to-back meetings till 6"*.
- Latest status pinned at the top of the Lovers Zone; partner gets a push when it changes.
- Statuses expire (default 24h or the "until" time) — keeps it a live presence signal, not a log.
- Phase 2: quick-status presets, and status shown on the home-screen widget (kills the
  "why is the widget always the same" problem).

### 3.7 End of Story

Breakups handled with dignity — this flow, done well, is a trust signal that differentiates
the app (and matters for App Store review of relationship apps).

**Flow**
1. Either partner initiates End of Story → chooses cooldown length: **7 days minimum**
   (default), extendable to 14/30 days. Never shorter than 7.
2. The other partner is notified (push; this is one of the few justified SMS cases).
3. Relationship status changes to **"Last Chapter"** *(recommended name — fits the
   note/story brand; alternatives considered: Sunset, Epilogue, Cooling Off, Fading)*.
4. During Last Chapter:
   - The initiator can **withdraw** at any time → status restores instantly.
   - The other partner sees a gentle screen explaining what happens and when.
   - Optional: the app surfaces a "your story so far" recap — a deliberate, humane
     second-thought moment (measure whether it helps or hurts; make it skippable).
   - Writes are frozen or limited (no new moments; to-do read-only) to prevent messy-breakup
     abuse (spam, guilt-tripping via notifications).
5. On expiry, the couple is **disconnected**:
   - Each partner is offered a **memory export** (download their moments/data as a zip) during
     Last Chapter and for 30 days after.
   - Shared data is archived, not immediately destroyed; hard-deleted after a grace period
     (e.g., 90 days) or on explicit request (GDPR/CCPA right-to-erasure honored immediately
     when invoked).
   - Public reviews the couple posted remain (attributed anonymously) — community value persists.
   - **Media ownership rule (decide now, not later):** each partner keeps what they uploaded;
     partner-uploaded media is included in export only with a mutual-visibility flag set at
     upload time. Document this clearly in the UI at upload time to avoid he-said-she-said.
6. **Rekindled** (Phase 3, cheap and delightful): if the same two users re-pair within the
   archive window, offer to restore their history — "continue your story where you left off."

**Abuse & safety considerations (non-negotiable, even in MVP)**
- Block & report at the user level; blocking prevents re-invite attempts.
- If one partner reports harassment during Last Chapter, support can fast-track disconnect.
- No location-sharing features in MVP (stalking risk outweighs value; revisit carefully later).

---

## 4. MVP Definition

**Goal of MVP:** validate the two riskiest hypotheses —
(H1) couples will *pair up and return weekly* for the planning/memory utility, and
(H2) couples will *rate places publicly*, seeding the community layer.

**Target:** iOS + Android from day one (couples span platforms; an iOS-only couples app
strands half of all mixed couples — this is why cross-platform framework choice matters, §6).

### 4.1 In / Out

| # | Feature | MVP (v1.0) | v1.x (fast follow) | Phase 3 |
|---|---|---|---|---|
| 1 | Auth (email + Apple/Google sign-in) | ✅ | | |
| 1 | Pairing via code/link/QR | ✅ | | |
| 1 | Day counter + custom dates + push reminders | ✅ | | |
| 1 | Milestones/badges | ⚠️ time-based only (5–6 badges) | full metric system, shareable badge cards, stages | |
| 1 | Home-screen widgets | | ✅ | |
| 2.1 | Add/search places (Google Places), lists, statuses | ✅ | | |
| 2.1 | Private rating + notes per couple | ✅ | | |
| 2.1 | **Public** reviews/ratings + place pages | ⚠️ write + read, city-level browse only | weekly top lists, filters, dimensions | |
| 2.2 | AI recommendations / AI date planner | | | ✅ |
| 3 | Lovers To-Do + push notifications | ✅ | wheel picker, target-date nudges | |
| 4 | Talking Stage mode | | ✅ (needs icebreakers + promotion ceremony to be worth shipping) | |
| 5 | Love Moments — photos + captions + timeline | ✅ | video & audio, map view, "1 year ago" | E2EE |
| 6 | Lovers Message status board | ✅ (text + expiry + push) | presets, widget surface | |
| 7 | End of Story (7-day cooldown, export, archive) | ✅ | extended cooldowns UI polish, Rekindled | |
| — | SMS notifications | ❌ (push only) | ✅ opt-in, critical events only | |
| — | Block/report, content moderation queue | ✅ (required for UGC app review) | | |
| — | Monetization | ❌ | | ✅ premium tier |

**Why this cut:** everything in v1.0 serves H1/H2 directly. Talking Stage is deferred because
it's a *second audience* — nail the core couple loop first. SMS is deferred because push covers
90% of the value at 0% of the cost/compliance burden (A2P registration, per-message fees,
international delivery pain).

### 4.2 MVP user journey (the golden path)

1. Kai downloads the app → signs in with Apple → sends invite link to Lily.
2. Lily joins → they confirm their anniversary → Lovers Zone shows "Together for 187 days."
3. Lily adds "Sushi Kaji" to *Want to go* from Google Places search; Kai gets a push.
4. Kai adds "watch the meteor shower" to the To-Do list; Lily gets a push.
5. Saturday: they go to Sushi Kaji → mark *Been there* → both rate it → write one public
   review → private thread: "you dropped the uni 😂".
6. Kai uploads three photos to Love Moments; Lily reacts ❤️.
7. Day 200 hits → both get a milestone push → badge unlocked.
8. Week 2: Lily opens the app to answer "where should we eat tonight?" from their own list. **← retention moment; if this happens, H1 is validating.**

### 4.3 MVP success metrics

| Metric | Target (first 90 days) |
|---|---|
| Invite→pair conversion | > 60% of invites sent result in a paired couple within 72h |
| Activation | > 70% of paired couples add ≥1 place or to-do in week 1 |
| Retention (couple-level) | D7 > 40%, D30 > 25% (a couple counts as retained if *either* partner opens) |
| Public review rate | > 30% of "Been there" transitions produce a public rating |
| Moments | median ≥ 4 photos/couple/month |
| Time-to-value | < 5 min from install to paired |

---

## 5. Architecture

```
┌─────────────────────────────────────────────────────┐
│  Mobile app — React Native (Expo)                   │
│  iOS + Android, one codebase                        │
│  Expo Router · TanStack Query · Zustand             │
│  Push: Expo Notifications (APNs/FCM)                │
└────────────────────────┬────────────────────────────┘
                         │ HTTPS / WebSocket (realtime)
┌────────────────────────┴────────────────────────────┐
│  Supabase (managed)                                 │
│  ├─ Postgres + Row-Level Security  ← "only the      │
│  │    couple sees couple data" enforced in the DB   │
│  ├─ Auth (email, Apple, Google)                     │
│  ├─ Realtime (live to-do/moments sync)              │
│  ├─ Storage (moments media; signed URLs)            │
│  └─ Edge Functions (TypeScript/Deno):               │
│       pairing, milestone engine, End-of-Story       │
│       state machine, notification fan-out,          │
│       weekly-list cron, moderation hooks            │
└──────┬──────────────┬──────────────┬────────────────┘
       │              │              │
  Google Places   Expo Push     (Phase 2+: Twilio SMS,
  API (search,    service       Claude API for reco,
  details, photos)               PostHog, RevenueCat)
```

### Key design decisions

1. **`couple_id` is the tenancy boundary.** Every couple-scoped table carries `couple_id`;
   Postgres RLS policies enforce that only the two members can read/write. Privacy bugs become
   *database-impossible* rather than "hope the API checked."
2. **End of Story is a server-side state machine** (`active → last_chapter → disconnected →
   archived → purged`) driven by Edge Functions + scheduled jobs — never client-computed, so a
   modified client can't skip the cooldown.
3. **Milestone engine runs server-side** on a daily cron + event triggers (idempotent — award
   each badge exactly once, notify both partners).
4. **Places are canonical + append-only reviews.** One `places` row per Google Place ID;
   couples reference it. Public review aggregates are materialized nightly for the weekly lists.
5. **Realtime where it delights** (to-do checkoffs, new moments appearing live) — Supabase
   Realtime subscriptions on couple-scoped channels.

---

## 6. Tech Stack

| Layer | Choice | Why | Considered & rejected |
|---|---|---|---|
| Mobile | **React Native + Expo (TypeScript)** | One codebase for the cross-platform couple problem; Expo EAS gives OTA updates, painless builds, first-class push; huge hiring pool; WidgetKit/App Widgets reachable via native modules when needed | Flutter (excellent, but TS across full stack wins for a small team); native ×2 (double cost, unjustified at MVP) |
| Navigation/state | Expo Router, TanStack Query, Zustand | Boring, proven | Redux (overkill) |
| Backend | **Supabase** (Postgres, Auth, Realtime, Storage, Edge Functions) | RLS is a *perfect* fit for couple-scoped privacy; relational model fits couples/places/reviews; realtime + storage + auth bundled ≈ months saved | Firebase (Firestore's NoSQL fights the relational review/aggregation model; security rules weaker than RLS); custom NestJS+Postgres (right at scale, wrong at MVP — revisit if/when Supabase limits bite) |
| Places data | **Google Places API** | Best global coverage incl. photos & details | Foursquare/Yelp Fusion (weaker international coverage; RedNote-adjacent markets need Google or Amap — if China launch matters, plan an adapter layer) |
| Push | Expo Notifications → APNs/FCM | Free, integrated | OneSignal (fine, adds a vendor) |
| SMS (v1.x) | Twilio (or MessageBird for APAC) | Standard | — |
| Media | Supabase Storage (S3-compatible) + signed URLs; image CDN transforms | Bundled, cheap to start | Cloudflare R2+Images (strong option if storage costs bite later) |
| AI (Phase 3) | **Claude API** (`claude-fable-5` for planning/reasoning; `claude-haiku-4-5` for cheap classification/tagging) | Recommendation reasoning, natural-language date planning, review summarization, moderation assist | — |
| Analytics | PostHog (self-serve funnels, feature flags) | Privacy-friendlier posture matters for this app | Amplitude/Mixpanel |
| Crashes | Sentry | Standard | — |
| Payments (Phase 3) | RevenueCat over StoreKit/Play Billing | Cross-platform subscription sanity | — |
| CI/CD | GitHub Actions + EAS Build/Submit | Standard | — |
| Moderation | Store-required UGC basics: report/block + review queue; automate later with Claude-based text/image screening | App Store 1.2 compliance | — |

**Team-shaped note:** this stack is deliberately runnable by 1–3 engineers. Everything
TypeScript, one repo (monorepo: `apps/mobile`, `supabase/` for migrations & functions,
`packages/shared` for types).

---

## 7. Data Model (core tables)

```sql
users            (id, auth_id, display_name, avatar_url, birthday, city,
                  notif_prefs jsonb, created_at)

couples          (id, status enum[talking, active, last_chapter, disconnected, archived],
                  mode enum[talking_stage, lovers],
                  anniversary date, started_at, last_chapter_at, cooldown_days int default 7,
                  disconnect_initiator uuid, created_at)

couple_members   (couple_id, user_id, joined_at, PRIMARY KEY(couple_id, user_id))
                 -- + partial unique index: one *live* couple per user
                 -- (status not in ('disconnected','archived'))

invites          (id, code unique, inviter_id, proposed_mode, expires_at, claimed_by, claimed_at)

important_dates  (id, couple_id, label, date, recur enum[none, monthly, yearly], created_by)

milestones       (id, couple_id, badge_key, awarded_at, seen_by jsonb)  -- idempotent per badge_key

places           (id, google_place_id unique nullable, name, category, lat, lng,
                  city, address, photo_ref, is_custom bool, created_by)

couple_places    (id, couple_id, place_id,
                  status enum[want_to_go, planned, been_there],
                  planned_for date, visited_at date, private_note, created_by)

reviews          (id, place_id, couple_id, user_id, stars smallint,
                  dims jsonb,              -- {romance, price_for_two, quiet, would_return}
                  body text, is_public bool default true,
                  moderation enum[pending, approved, removed], created_at)

interactions     (id, couple_id, target_type enum[place, moment, todo, review],
                  target_id, user_id, kind enum[comment, reaction], body, emoji, created_at)
                 -- always couple-private, RLS-enforced

todos            (id, couple_id, title, note, place_id nullable, target_date nullable,
                  done_at nullable, done_by nullable, position, created_by, created_at)

moments          (id, couple_id, uploader_id, media_type enum[photo, video, audio],
                  storage_path, caption, taken_at, place_id nullable,
                  share_on_breakup bool default true,   -- the ownership flag, set at upload
                  created_at)

status_messages  (id, couple_id, author_id, body, emoji, until timestamptz nullable,
                  created_at)  -- latest per author is "current"; expired hidden

end_of_story     (id, couple_id, initiated_by, initiated_at, cooldown_days,
                  effective_at, withdrawn_at nullable,
                  export_requested jsonb, purge_after date)

blocks           (blocker_id, blocked_id, created_at)
reports          (id, reporter_id, target_type, target_id, reason, status, created_at)
weekly_lists     (id, city, week_of, category, entries jsonb, generated_at)  -- materialized
```

**RLS policy sketch (the privacy core):**

```sql
-- Everything couple-scoped:
CREATE POLICY couple_read ON moments FOR SELECT USING (
  couple_id IN (SELECT couple_id FROM couple_members
                WHERE user_id = auth.uid())
);
-- Public layer:
CREATE POLICY public_reviews ON reviews FOR SELECT USING (
  is_public AND moderation = 'approved'
  OR couple_id IN (SELECT couple_id FROM couple_members WHERE user_id = auth.uid())
);
-- Last Chapter write-freeze:
CREATE POLICY moments_insert ON moments FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM couples c
          WHERE c.id = couple_id AND c.status IN ('talking','active'))
  AND couple_id IN (SELECT couple_id FROM couple_members WHERE user_id = auth.uid())
);
```

---

## 8. Notification Strategy

The brief leans on SMS heavily; recommend restraint — SMS is expensive (~$0.008–0.08/msg,
worse internationally), regulated (A2P 10DLC in the US), and easy to make annoying.

| Event | Push | SMS | In-app |
|---|---|---|---|
| To-do added/completed | ✅ | opt-in (v1.x) | ✅ |
| New moment uploaded | ✅ | ❌ | ✅ |
| Status message changed | ✅ | ❌ | ✅ |
| Important-date reminder (day-of + 3 days before) | ✅ | opt-in — this is the one high-value SMS | ✅ |
| Milestone unlocked | ✅ | ❌ | ✅ celebration screen |
| End of Story initiated / effective | ✅ | ✅ justified (account-level, rare, important) | ✅ |
| Weekly top list | ✅ (weekly digest, respect quiet hours) | ❌ | ✅ |

Global rules: per-category toggles, quiet hours by default (22:00–08:00 local, except
day-of anniversary at 00:00 which couples *love*), batch bursts (3 to-dos added in 5 min → 1 push).

---

## 9. Privacy, Security & Trust

This app stores intimate media and relationship status — treat trust as a feature.

- **Enforcement in the database** (RLS), not just the API — see §5/§7.
- Media: private buckets, short-lived signed URLs, encrypted at rest; EXIF GPS stripped by
  default on public review photos.
- **App-level lock**: PIN/Face ID to open the app (cheap, high perceived value — ship in v1.x).
- Screenshot detection on Moments (soft notify partner) — consider; iOS only partial. Low priority.
- Account security: sign-in alerts, session management ("log out other devices").
- **Data lifecycle** is a first-class spec: export during/after breakup, 90-day archive,
  hard purge, immediate GDPR/CCPA erasure on request. Publish it in plain language
  ("What happens to our stuff if we break up?") — turn the scary question into a trust page.
- Age gate 17+/18 (App Store rating for user-generated + dating-adjacent content).
- Moderation: report/block from every public surface; human review queue for reports;
  Phase 2 automated pre-screen (Claude text moderation + image safety API) on public reviews.
- Do **not** build location sharing/tracking in MVP (stalking/abuse vector; revisit only with
  careful consent design).
- E2EE for Moments: roadmap/premium. Honest marketing until then: "encrypted in transit and
  at rest; only you two can access" (which RLS + private buckets genuinely delivers).

---

## 10. Roadmap & Timeline

Assumes 2 engineers + 1 designer (founder-designer or contract). Weeks are calendar weeks.

**Phase 0 — Foundations (wk 1–2)**
Monorepo, Supabase project, CI/CD (EAS), auth, design system tokens, core schema + RLS,
seed scripts. Figma flows for golden path.

**Phase 1 — MVP build (wk 3–12)**
- wk 3–4: Pairing flow, Lovers Zone shell, day counter, important dates + reminder cron
- wk 5–6: Places (search, lists, statuses), private ratings/notes
- wk 7: Public reviews + place pages + moderation basics (report/block/queue)
- wk 8: Lovers To-Do + realtime sync + notification fan-out
- wk 9–10: Love Moments (photo pipeline: upload, thumbnails, timeline, reactions)
- wk 11: Lovers Message board; time-based milestones + badge celebration screen
- wk 12: End of Story state machine + export job; app-store compliance pass
  (privacy nutrition labels, UGC requirements, age rating)

**Phase 1.5 — Private beta (wk 13–16)**
20–50 real couples (recruit from friends + a campus). Instrument everything (PostHog).
Weekly cohort review against §4.3 targets. Fix the top 3 friction points; TestFlight/Play
internal → open beta.

**Phase 2 — v1.x fast-follows (wk 17–24)**
Widgets (big retention lever) → full milestone/badge system + shareable badge cards →
weekly top lists + rating dimensions + filters → video/audio moments + "1 year ago" →
Talking Stage mode (icebreakers, The Question, promotion ceremony) → SMS opt-in → app lock.

**Phase 3 — Differentiation & revenue (mo 7–12)**
AI recommendations & NL date planner (Claude API) → premium tier (RevenueCat) → Rekindled →
map view of moments → calendar integration (date scheduling) → E2EE exploration →
localization (the couple-app category is huge in KR/JP/CN — plan i18n early;
zh/ko/ja + Amap adapter if entering China).

---

## 11. Risks & Mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| **Community rating cold start** — weekly lists empty in most cities | High | Launch city-by-city (pick 1–2 metros); seed place pages with Google ratings clearly labeled "from Google" until couple-reviews exist; make *private* lists valuable standalone so public layer is bonus, not core value |
| **One-sided usage** — one partner active, other dormant | High | Design "async wins": partner's adds create pushes that pull the dormant one back; widgets; couple-level (not user-level) retention metrics so we optimize the right thing |
| **Breakup churn is structural** (~users churn when relationships end) | Certain | Accept it; Talking Stage re-onboards new relationships; Rekindled recovers some; export goodwill drives word of mouth ("they handled our breakup so well") |
| Privacy breach / leak of intimate media | Low / catastrophic | RLS-first design, private buckets, pen test before scale, minimal PII, no location features, bug bounty later |
| App Store rejection (UGC, dating-adjacent) | Medium | Block/report/moderation in v1.0, 17+ rating, clear EULA, no NSFW hosting policy + enforcement |
| SMS cost/compliance spiral | Medium | Push-first strategy (§8); SMS opt-in, critical-only, budget alarm |
| Google Places API cost growth | Medium | Cache place details (per ToS allowances), session tokens for autocomplete, monitor per-couple API cost |
| Copycat from incumbents (Between adds ratings) | Medium | Move fast on the community layer + badge virality; the couple-review corpus is the moat |
| Feature sprawl (this brief has ~7 products in it) | High | This document *is* the mitigation — MVP cut in §4.1, everything else staged |

---

## 12. Monetization (Phase 3 — validate retention first)

**Freemium; the free tier must stay genuinely good** (couples apps die when the free tier
feels like a demo):

- **Free:** everything in MVP; ~1–2 GB moments storage; standard badges.
- **Lovers Note Plus (~$4.99/mo or $39.99/yr per couple, either partner pays, both get it):**
  - Expanded/unlimited moments storage; video length limits lifted
  - AI date planner & personalized weekly recs
  - Premium badge art, themes, widget styles
  - App lock + (when shipped) E2EE vault
  - Anniversary card generator, year-in-review "Our Story" recap film
- Deliberately **no ads** — ads inside an intimate space poison the trust the product sells.

---

## 13. Suggestions Beyond the Brief (ranked)

1. **Home-screen widgets ASAP after MVP** — for Between/Locket-class apps, widgets are the #1
   daily-active driver. Day counter + partner's latest status + latest moment.
2. **"1 year ago today" resurfacing** — cheapest high-impact retention feature in the plan.
3. **The wheel picker** ("spin to decide dinner") — tiny build, huge on-brand delight,
   demo-able in App Store screenshots.
4. **Shareable artifacts everywhere** — badge cards, promotion-ceremony cards, year-in-review
   film. Every shareable is free acquisition.
5. **Question-of-the-day only in Talking Stage** — gives that mode a reason to exist and
   avoids turning Lovers mode into homework.
6. **Couple-dimension ratings** (romance/price-for-two/quiet/would-return) — this is the data
   moat; Yelp can't retrofit it credibly.
7. **Plain-language breakup policy page** — turns the awkward question into a trust signal.
8. **i18n from week 1** (string externalization costs nothing now, a rewrite later);
   KR/JP/zh markets adore this category.
9. **Rename check:** "Taking Stage" → **"Talking Stage"**; breakup status → **"Last Chapter"**.
10. **Anniversary at 00:00 push** — the single most-loved notification in this category;
    exempt it from quiet hours (with a toggle).

---

## 14. Open Questions (decide before build)

1. **Launch market(s)?** Determines Places provider (Google vs. Amap), SMS provider, i18n
   priority, and seed cities for the community layer.
2. **Brand:** is "Lovers Note" final? (Check trademark + App Store collisions; the
   note/story metaphor is strong — Last Chapter, prologue, Our Story all derive from it.)
3. **Same-sex and non-binary couples:** yes, obviously — but confirm copy/design avoids
   gendered assumptions from day 1 (the brief's examples are boy/girl; the product must not be).
4. **Minimum age & regional compliance:** 17+ suggested; confirm target markets' rules.
5. **Budget for beta:** Supabase Pro (~$25/mo) + Google Places (~$200 free credit/mo covers
   beta) + EAS (~$0–99/mo) + Apple/Google dev accounts. MVP infra ≈ **<$150/mo** until scale.
```

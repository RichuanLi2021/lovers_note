# Lovers Note

*A private space for two. Plan dates, save memories, grow together.*

See [PLAN.md](PLAN.md) for the full product plan, MVP scope, and roadmap.

## Repo layout

```
apps/mobile/          Expo (React Native, SDK 57) app — iOS + Android
  src/app/            expo-router routes: (auth)/, (tabs)/ — Zone, Places, To-Do, Moments, Me
  src/components/     ui kit, photo cards, SVG icons, pairing prompt
  src/lib/            Supabase client, auth provider, maps linking, shared types
  src/hooks/          React Query hooks (couple, places, todos, moments, status, profile)
  eas.json            EAS build/submit profiles (dev, preview, production)
supabase/
  migrations/         Postgres schema, RLS policies, pairing & End-of-Story RPCs
```

## What's built

- **Full core schema + RLS** — every couple-scoped table is locked to the two
  members at the database layer; public reviews readable by all signed-in users.
- **Pairing** — email auth → 6-char invite code (Lovers or Talking Stage mode) →
  partner claims it → couple created atomically server-side. Dev builds include a
  "simulate partner joining" button for single-device testing.
- **Zone** — serif day counter over the ampersand watermark, "While apart" status
  notes (24h), next-milestone meter, milestone badges (server-side cron).
- **Places** — Planned-first agenda (each plan under its date, next date pinned),
  photo-as-card with gradient overlay, tap to expand (notes between you, 爱心
  hearts rating — only after "Been there"), route arrow into Apple/Google Maps,
  drag-to-reorder ranking, per-user card tint.
- **To-Do** — shared checklist, rings fill cherry when done, records who/when.
- **Moments** — private photo vault, month-grouped full-bleed grid, signed URLs.
- **Me** — profile, card color, End of Story (7-day Last Chapter state machine,
  server-enforced), sign out.

## Setup

### 1. Backend (Supabase)

```sh
brew install supabase/tap/supabase       # if you don't have the CLI
supabase login
supabase link --project-ref <YOUR-PROJECT-REF>   # create a project at supabase.com first
supabase db push                          # applies supabase/migrations/
```

Then in the Supabase Dashboard:
- **Auth → Providers → Email**: for development, disable "Confirm email" so
  sign-up returns a session immediately. Re-enable with real SMTP before launch.
- **Integrations → pg_cron** (optional now): enable, then schedule
  `finalize_end_of_story()` (hourly) and `award_time_milestones()` (daily).

### Auth methods

The app supports email+password, **password reset by 6-digit code**, **phone
number with SMS verification**, and **Sign in with Apple / Google**. Each
account links one email and one phone (Me tab → Add). What each needs:

| Method | Works now? | To finish setup |
|---|---|---|
| Email + password | ✅ | — |
| Phone (dev) | ✅ test numbers `+14155550123` / `+14155550124`, code `123456` | — |
| Phone (real SMS) | ⏳ | Connect Twilio in Dashboard → Auth → Providers → Phone |
| Forgot password / email linking codes | ⏳ | Free tier can't customize email templates: connect custom SMTP (Resend free tier works) in Dashboard → Settings → Auth → SMTP, then uncomment the `[auth.email.template.*]` blocks in `supabase/config.toml` and run `supabase config push` — the reset email then carries the 6-digit code the app asks for |
| Sign in with Apple | ⏳ | Dashboard → Auth → Providers → Apple: enable and add `com.loversnote.app` to Authorized Client IDs (needs Apple Developer account) |
| Sign in with Google | ⏳ | Google Cloud Console: create OAuth client → put client ID + secret in Dashboard → Auth → Providers → Google; add the app redirect URL (shown by `makeRedirectUri()` at runtime) to Auth → URL Configuration → Redirect URLs |

### 2. Mobile app (development)

Requires Node 18+ (repo developed on Node 22 — `nvm use 22`).

```sh
cd apps/mobile
cp .env.example .env      # fill in the project URL + anon key from Dashboard → Settings → API
npm install
npx expo start            # scan the QR with Expo Go, or press i / a for a simulator
```

## Deploying to the App Store & Play Store

The app is a single Expo codebase targeting both stores. Identifiers are already
configured: `com.loversnote.app` (iOS bundle ID and Android package),
version 1.0.0, build profiles in [eas.json](apps/mobile/eas.json).

### One-time prerequisites

1. **Accounts**: Apple Developer Program ($99/yr) and Google Play Console ($25 once).
2. **Expo account**: `npm i -g eas-cli && eas login` (free tier is fine to start).
3. **Link the project**: `cd apps/mobile && eas init` (creates the EAS project id).
4. **Secrets**: production builds don't read your local `.env`. Set the two public
   keys once: 
   ```sh
   eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --environment production
   eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-key> --environment production
   ```

### Build & submit

```sh
cd apps/mobile

# iOS — first run walks you through App Store Connect credentials/signing
eas build --platform ios --profile production
eas submit --platform ios --latest

# Android — first run generates the upload keystore for you
eas build --platform android --profile production
eas submit --platform android --latest
```

`eas submit` uploads to App Store Connect / Play Console; the final store listing
(screenshots, description, privacy details) is completed in each console. For
TestFlight / internal testing, use `--profile preview` instead.

### Store-review checklist (before first submission)

- Re-enable email confirmation + custom SMTP (Resend/Postmark) in Supabase.
- Age rating 17+; UGC rules require the report/block features (already modeled in
  the schema — surface them in-app before public launch).
- Privacy nutrition labels: account info (email, name), user content (photos,
  notes), no tracking.
- App icon + splash: replace the Expo defaults in `apps/mobile/assets/`.
### test accounts
email: dev-tester1@example.com
password: 123456qwe..
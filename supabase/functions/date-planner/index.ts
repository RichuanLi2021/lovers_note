// AI date planner — grounded in the couple's own data (their want-to-go list,
// their heart ratings, the preference notebook, and the community's top spots),
// which is exactly what generic AI planners can't do.
//
// Requires: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
import { createClient } from 'jsr:@supabase/supabase-js@2';

type Suggestion = {
  title: string;
  place: string;
  why: string;
  budget: string;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // Run under the caller's JWT so RLS scopes every read to their couple.
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ error: 'unauthorized' }, 401);

  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!anthropicKey) return json({ error: 'not_configured' }, 503);

  const { ask } = await req.json().catch(() => ({ ask: '' }));

  const [places, prefs, top] = await Promise.all([
    supabase
      .from('couple_places')
      .select('status, planned_for, places(name, category)')
      .limit(60),
    supabase.from('preference_notes').select('category, body, about_user').limit(60),
    supabase.rpc('top_places', { p_limit: 10 }),
  ]);

  const reviews = await supabase.from('reviews').select('place_id, stars').limit(60);

  const context = {
    our_places: (places.data ?? []).map((p: Record<string, unknown>) => ({
      name: (p.places as Record<string, unknown>)?.name,
      category: (p.places as Record<string, unknown>)?.category,
      status: p.status,
    })),
    our_ratings_count: reviews.data?.length ?? 0,
    preferences: (prefs.data ?? []).map((n: Record<string, unknown>) => ({
      category: n.category,
      note: n.body,
    })),
    community_favorites: (top.data ?? []).map((t: Record<string, unknown>) => ({
      name: t.name,
      category: t.category,
      hearts: t.avg_hearts,
    })),
  };

  const prompt = `You are the date planner inside "Lovers Note", a private couples app.
Suggest exactly 3 date ideas for this couple as a JSON array (no prose, no markdown fences).
Each item: {"title": string (playful, <8 words), "place": string (a specific place from their data when possible, else a concrete type of venue), "why": string (1-2 sentences referencing THEIR data — their wishlist, their preferences, allergies to avoid, community favorites), "budget": string (rough, e.g. "$" | "$$" | "$$$")}.

Rules:
- Prefer places already on their want-to-go list; then community favorites they haven't saved.
- Respect every allergy/dislike in preferences. Never suggest something they dislike.
- If the couple asked for something specific, honor it exactly.

Couple's request: ${ask ? JSON.stringify(ask) : '(none — surprise them)'}
Couple's data: ${JSON.stringify(context)}`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': anthropicKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return json({ error: 'anthropic_error', detail: detail.slice(0, 300) }, 502);
  }

  const result = await response.json();
  const text: string = result.content?.[0]?.text ?? '[]';
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  let suggestions: Suggestion[] = [];
  try {
    suggestions = JSON.parse(text.slice(start, end + 1));
  } catch {
    return json({ error: 'parse_error' }, 502);
  }

  return json({ suggestions: suggestions.slice(0, 3) });
});

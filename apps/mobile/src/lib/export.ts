import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { supabase } from '@/lib/supabase';

/**
 * Self-serve data export — the trust feature the category keeps failing at.
 * Produces a JSON file with everything the couple created and opens the
 * system share sheet. Media is included as signed URLs (valid ~1 hour);
 * originals stay in the private bucket.
 */
export async function exportCoupleData(): Promise<void> {
  const [couple, places, todos, moments, statuses, prefs, daily, milestones] =
    await Promise.all([
      supabase
        .from('couples')
        .select('id, status, mode, anniversary, started_at, couple_members(users(display_name))')
        .in('status', ['active', 'last_chapter'])
        .maybeSingle(),
      supabase
        .from('couple_places')
        .select(
          'status, planned_for, address, visited_at, visit_count, private_note, created_at, places(name, category)'
        ),
      supabase.from('todos').select('title, note, done_at, created_at'),
      supabase
        .from('moments')
        .select('storage_path, caption, media_type, created_at')
        .order('created_at'),
      supabase
        .from('status_messages')
        .select('body, created_at')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase.from('preference_notes').select('about_user, category, body, created_at'),
      supabase
        .from('daily_answers')
        .select('question_date, user_id, body')
        .order('question_date'),
      supabase.from('milestones').select('badge_key, awarded_at'),
    ]);

  const paths = (moments.data ?? []).map((m) => m.storage_path);
  const { data: signed } =
    paths.length > 0
      ? await supabase.storage.from('moments').createSignedUrls(paths, 3600)
      : { data: [] };
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  const payload = {
    exported_at: new Date().toISOString(),
    note: 'Media links are signed URLs valid for about 1 hour after export.',
    couple: couple.data,
    places: places.data ?? [],
    todos: todos.data ?? [],
    moments: (moments.data ?? []).map((m) => ({
      caption: m.caption,
      media_type: m.media_type,
      created_at: m.created_at,
      url: urlByPath.get(m.storage_path) ?? null,
    })),
    status_messages: statuses.data ?? [],
    preference_notes: prefs.data ?? [],
    daily_answers: daily.data ?? [],
    milestones: milestones.data ?? [],
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `lovers-note-export-${stamp}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(payload, null, 2));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Lovers Note — your data',
  });
}

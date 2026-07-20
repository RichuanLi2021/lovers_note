import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeartIcon } from '@/components/icons';
import { Button, SectionLabel } from '@/components/ui';
import { cardColorValue, palette, serif } from '@/constants/palette';
import { useCouple } from '@/hooks/use-couple';
import {
  useAddPlaceNote,
  useConfirmPlan,
  useCouplePlace,
  useCoupleReviews,
  usePlaceNotes,
  useProposePlan,
  useRatePlace,
  useRecordVisit,
  useSetPlacePhoto,
  useUpdatePlanDetails,
} from '@/hooks/use-places';
import { useMyProfile } from '@/hooks/use-profile';
import { useAuth } from '@/lib/auth';

function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function prettyDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function PlaceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const couple = useCouple().data;
  const profile = useMyProfile();

  const entryQuery = useCouplePlace(couple?.id, id);
  const entry = entryQuery.data;

  const reviews = useCoupleReviews(couple?.id);
  const ratePlace = useRatePlace(couple?.id);
  const recordVisit = useRecordVisit(couple?.id);
  const proposePlan = useProposePlan(couple?.id);
  const confirmPlan = useConfirmPlan(couple?.id);
  const updateDetails = useUpdatePlanDetails(couple?.id);
  const setPhoto = useSetPlacePhoto(couple?.id);
  const notes = usePlaceNotes(couple?.id, entry?.places.id);
  const addNote = useAddPlaceNote(couple?.id, entry?.places.id);

  const [noteInput, setNoteInput] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [draftDate, setDraftDate] = useState<Date | null>(null);
  const [addressInput, setAddressInput] = useState('');

  // Re-seed the editor whenever we land on a different place.
  useEffect(() => {
    setShowCalendar(false);
    setDraftDate(entry?.planned_for ? parseLocalDate(entry.planned_for) : null);
    setAddressInput(entry?.address ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id]);

  if (!couple || !session) return null;
  if (!entry) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>‹ Places</Text>
        </Pressable>
      </View>
    );
  }

  const partnerMember = couple.couple_members.find((m) => m.user_id !== session.user.id);
  const partner = partnerMember?.users;
  const partnerName = partner?.display_name ?? 'your person';
  const nameFor = (userId: string) => (userId === session.user.id ? 'You' : partnerName);

  const myStars =
    reviews.data?.find((r) => r.place_id === entry.places.id && r.user_id === session.user.id)
      ?.stars ?? 0;
  const partnerStars = reviews.data?.find(
    (r) => r.place_id === entry.places.id && r.user_id === partnerMember?.user_id
  )?.stars;

  const tint = cardColorValue(profile.data?.card_color);
  const isPlanLike = entry.status === 'pending' || entry.status === 'planned';
  const waitingOnMe = entry.status === 'pending' && entry.proposed_by !== session.user.id;
  const canPropose = entry.status === 'want_to_go' || entry.status === 'been_there';
  const visited = entry.visit_count > 0;
  const displayedDate =
    draftDate ?? (entry.planned_for ? parseLocalDate(entry.planned_for) : null);

  const statusLabel =
    entry.status === 'pending'
      ? 'Proposed'
      : entry.status === 'planned'
        ? 'Planned'
        : entry.status === 'been_there'
          ? 'Been there'
          : 'Want to go';

  const subParts = [
    entry.places.category,
    statusLabel,
    isPlanLike && entry.planned_for ? entry.planned_for : null,
  ].filter(Boolean);

  const visitDate = entry.visited_at
    ? parseLocalDate(entry.visited_at)
        .toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
        .replaceAll('-', '/')
    : null;

  const onCalendarChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowCalendar(false);
    if (event.type !== 'set' || !date) return;
    setDraftDate(date);
    if (Platform.OS === 'ios') setShowCalendar(false);
    // Live plans save immediately; proposals save on "Propose".
    if (isPlanLike) {
      updateDetails.mutate({ couplePlaceId: entry.id, date: toISODate(date) });
    }
  };

  const saveAddress = () => {
    const trimmed = addressInput.trim();
    if (isPlanLike && trimmed !== (entry.address ?? '')) {
      updateDetails.mutate({ couplePlaceId: entry.id, address: trimmed || null });
    }
  };

  const propose = () => {
    proposePlan.mutate({
      couplePlaceId: entry.id,
      date: displayedDate ? toISODate(displayedDate) : null,
      address: addressInput.trim() || null,
    });
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} hitSlop={8}>
        <Text style={styles.back}>‹ Places</Text>
      </Pressable>

      <Text style={styles.title}>{entry.places.name}</Text>
      <Text style={styles.sub}>{subParts.join(' · ')}</Text>

      {entry.photo_url ? (
        <ImageBackground source={{ uri: entry.photo_url }} style={styles.hero} />
      ) : (
        <Pressable
          onPress={() => setPhoto.mutate(entry.id)}
          style={[styles.hero, styles.heroEmpty, { backgroundColor: tint }]}>
          <Text style={styles.heroAdd}>
            {setPhoto.isPending ? 'Uploading…' : '＋ Add a photo of this place'}
          </Text>
        </Pressable>
      )}

      {/* Visit history — the fact of having been here, independent of plans. */}
      <View style={[styles.visitLine, visited ? styles.visitLineBeen : styles.visitLineNew]}>
        <Text style={styles.visitIcon}>{visited ? '📍' : '✨'}</Text>
        <Text style={styles.visitText}>
          {visited
            ? `Have visited ${entry.visit_count} ${entry.visit_count === 1 ? 'time' : 'times'}` +
              `${visitDate ? ` · last on ${visitDate}` : ''} with ${partnerName}`
            : `New! To explore — a first for you & ${partnerName}`}
        </Text>
      </View>

      <View style={styles.planBlock}>
        {canPropose && (
          <SectionLabel color={palette.blue}>
            {visited ? `Plan a revisit · propose it to ${partnerName}` : `Plan a date · propose it to ${partnerName}`}
          </SectionLabel>
        )}
        {entry.status === 'planned' && (
          <SectionLabel color={palette.blue}>Your confirmed plan</SectionLabel>
        )}
        {entry.status === 'pending' && (
          <Text style={styles.pendingBanner}>
            {waitingOnMe
              ? `${partnerName} proposed this date — review the details, adjust anything, then confirm.`
              : `Proposed — waiting for ${partnerName} to confirm. You can still adjust the details.`}
          </Text>
        )}

        <SectionLabel color={palette.blue}>Date</SectionLabel>
          <Pressable onPress={() => setShowCalendar((v) => !v)} style={styles.planRow}>
            <Text style={[styles.planRowValue, !displayedDate && styles.planRowPlaceholder]}>
              {displayedDate ? prettyDate(displayedDate) : 'Pick a date'}
            </Text>
            <Text style={styles.planRowHint}>{showCalendar ? 'close' : 'change'}</Text>
          </Pressable>
          {showCalendar && (
            <DateTimePicker
              value={displayedDate ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={onCalendarChange}
              accentColor={palette.blue}
            />
          )}

          <SectionLabel color={palette.blue}>Location</SectionLabel>
          <TextInput
            value={addressInput}
            onChangeText={setAddressInput}
            onEndEditing={saveAddress}
            placeholder="Address — powers the route arrow"
            placeholderTextColor={palette.muted}
            style={styles.planInput}
            autoCorrect={false}
          />

        {canPropose && (
          <View style={styles.planActions}>
            <Button
              title="Propose"
              variant="blue"
              onPress={propose}
              loading={proposePlan.isPending}
            />
          </View>
        )}
        {waitingOnMe && (
          <Button
            title="Confirm plan"
            variant="blue"
            onPress={() => confirmPlan.mutate(entry.id)}
            loading={confirmPlan.isPending}
          />
        )}
      </View>

      <View style={styles.block}>
        <View style={styles.beenHereRow}>
          <Text style={styles.beenHereQuestion}>
            {visited ? 'Been here again?' : 'Been here?'}
          </Text>
          <Pressable
            onPress={() => recordVisit.mutate(entry)}
            disabled={recordVisit.isPending}
            style={styles.beenHereYes}
            hitSlop={6}>
            <Text style={styles.beenHereYesLabel}>
              {recordVisit.isPending ? '…' : 'Yes, we did 🎉'}
            </Text>
          </Pressable>
        </View>

        {visited ? (
          <View style={styles.heartsRow}>
            <View style={styles.hearts}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => ratePlace.mutate({ placeId: entry.places.id, stars: n })}
                  hitSlop={5}>
                  <HeartIcon
                    size={26}
                    color={n <= myStars ? palette.pink : palette.line}
                    filled={n <= myStars}
                  />
                </Pressable>
              ))}
            </View>
            <Text style={styles.heartsWho}>
              {partnerStars
                ? `${partnerName} gave ♥×${partnerStars}`
                : myStars
                  ? 'you'
                  : 'tap to rate'}
            </Text>
          </View>
        ) : (
          <Text style={styles.toBeRated}>
            To be rated — 爱心 unlock once you've been there together.
          </Text>
        )}
      </View>

      <View style={styles.block}>
        <SectionLabel>Notes between you</SectionLabel>
        {notes.data?.length === 0 && (
          <Text style={styles.emptyNotes}>No notes yet — leave the first one 💌</Text>
        )}
        {notes.data?.map((note) => (
          <Text key={note.id} style={styles.noteLine}>
            <Text style={styles.noteAuthor}>{nameFor(note.user_id)}</Text> — {note.body}
          </Text>
        ))}
        <View style={styles.noteRow}>
          <Text style={styles.notePlus}>＋</Text>
          <TextInput
            value={noteInput}
            onChangeText={setNoteInput}
            placeholder="Add a note…"
            placeholderTextColor={palette.muted}
            style={styles.noteInput}
            onSubmitEditing={() => {
              const body = noteInput.trim();
              if (body) addNote.mutate(body, { onSuccess: () => setNoteInput('') });
            }}
            returnKeyType="send"
          />
          {noteInput.trim().length > 0 && (
            <Pressable
              onPress={() => {
                const body = noteInput.trim();
                if (body) addNote.mutate(body, { onSuccess: () => setNoteInput('') });
              }}
              hitSlop={8}
              disabled={addNote.isPending}>
              <Text style={styles.notePost}>{addNote.isPending ? '…' : 'Post'}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {entry.photo_url && (
        <Pressable onPress={() => setPhoto.mutate(entry.id)} hitSlop={6}>
          <Text style={styles.changePhoto}>
            {setPhoto.isPending ? 'Uploading…' : 'Change photo'}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  back: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.blue,
    paddingVertical: 4,
  },
  title: {
    fontFamily: serif.medium,
    fontSize: 30,
    color: palette.ink,
    marginTop: 6,
  },
  sub: {
    fontSize: 13,
    color: palette.muted,
    marginTop: 2,
  },
  hero: {
    height: 150,
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 12,
  },
  heroEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAdd: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  visitLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  visitLineBeen: {
    backgroundColor: palette.blush,
  },
  visitLineNew: {
    backgroundColor: palette.bluefill,
  },
  visitIcon: {
    fontSize: 14,
  },
  visitText: {
    flex: 1,
    fontSize: 13.5,
    color: palette.ink,
    lineHeight: 18,
  },
  beenHereRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  beenHereQuestion: {
    fontSize: 14.5,
    fontWeight: '600',
    color: palette.ink,
  },
  beenHereYes: {
    borderRadius: 999,
    backgroundColor: palette.blush,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  beenHereYesLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  planBlock: {
    marginTop: 14,
    gap: 8,
  },
  pendingBanner: {
    fontSize: 13.5,
    color: palette.ink,
    lineHeight: 19,
    backgroundColor: palette.bluefill,
    borderRadius: 12,
    padding: 12,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 10,
  },
  planRowValue: {
    fontSize: 16,
    color: palette.ink,
  },
  planRowPlaceholder: {
    color: palette.muted,
  },
  planRowHint: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.blue,
  },
  planInput: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 9,
    fontSize: 15,
    color: palette.ink,
  },
  planActions: {
    gap: 4,
    marginTop: 6,
  },
  block: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    marginTop: 16,
    paddingTop: 13,
    gap: 9,
  },
  heartsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hearts: {
    flexDirection: 'row',
    gap: 6,
  },
  heartsWho: {
    fontSize: 12,
    color: palette.muted,
  },
  toBeRated: {
    fontSize: 13.5,
    color: palette.muted,
    lineHeight: 19,
  },
  emptyNotes: {
    fontSize: 13.5,
    color: palette.muted,
  },
  noteLine: {
    fontSize: 14,
    color: palette.ink,
    lineHeight: 20,
  },
  noteAuthor: {
    fontWeight: '600',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  notePlus: {
    color: palette.cherry,
    fontSize: 15,
    fontWeight: '600',
  },
  noteInput: {
    flex: 1,
    fontSize: 14,
    color: palette.ink,
    paddingVertical: 6,
  },
  notePost: {
    color: palette.cherry,
    fontSize: 13.5,
    fontWeight: '600',
  },
  changePhoto: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.muted,
    textAlign: 'center',
    marginTop: 16,
  },
});

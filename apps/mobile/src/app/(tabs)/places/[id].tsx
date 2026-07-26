import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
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
import { Button, SectionLabel, TAB_BAR_CLEARANCE } from '@/components/ui';
import { Celebration } from '@/components/celebration';
import { PlanCategoryIcon } from '@/components/plan-category-icon';
import { cardColorValue, serif, space, type Palette } from '@/constants/palette';
import { planCategoryLabel } from '@/constants/plans';
import { usePlansStore } from '@/lib/plans-store';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import {
  useAddPlace,
  useAddPlaceNote,
  useConfirmPlan,
  useCouplePlace,
  useCoupleReviews,
  useDeletePlace,
  usePlaceNotes,
  usePlaceVisits,
  useProposePlan,
  useRatePlace,
  useRecordVisit,
  useSetPlacePhoto,
  useUndoVisit,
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

function slashDate(iso: string): string {
  return parseLocalDate(iso)
    .toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
    .replaceAll('-', '/');
}

export default function PlaceDetail() {
  const { palette, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const couple = useCouple().data;
  const profile = useMyProfile();

  const entryQuery = useCouplePlace(couple?.id, isNew ? '' : id);
  const entry = entryQuery.data;

  const addPlace = useAddPlace(couple?.id);
  const reviews = useCoupleReviews(couple?.id);
  const ratePlace = useRatePlace(couple?.id);
  const recordVisit = useRecordVisit(couple?.id);
  const undoVisit = useUndoVisit(couple?.id);
  const deletePlace = useDeletePlace(couple?.id);
  const visits = usePlaceVisits(couple?.id, entry?.id);
  const proposePlan = useProposePlan(couple?.id);
  const confirmPlan = useConfirmPlan(couple?.id);
  const updateDetails = useUpdatePlanDetails(couple?.id);
  const setPhoto = useSetPlacePhoto(couple?.id);
  const notes = usePlaceNotes(couple?.id, entry?.places.id);
  const addNote = useAddPlaceNote(couple?.id, entry?.places.id);

  const [newName, setNewName] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [draftDate, setDraftDate] = useState<Date | null>(null);
  const [addressInput, setAddressInput] = useState('');
  const [celebratePlan, setCelebratePlan] = useState(false);
  const [visitedChoice, setVisitedChoice] = useState<'yes' | 'no' | null>(null);

  // Re-seed the editor whenever we land on a different place.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowCalendar(false);
    setDraftDate(entry?.planned_for ? parseLocalDate(entry.planned_for) : null);
    setAddressInput(entry?.address ?? '');
    setVisitedChoice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id]);

  if (!couple || !session) return null;

  // ── New-place mode: ＋ brings you straight here to name it ──────────────
  if (isNew) {
    const submitNew = () => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      // Plans inherit the category you're browsing when you add them.
      const activeCategory = usePlansStore.getState().category;
      addPlace.mutate(
        { name: trimmed, planCategory: activeCategory === 'all' ? 'togo' : activeCategory },
        {
          onSuccess: (result) => {
            if (result.existed) {
              Alert.alert(
                'Already on your list',
                `"${trimmed}" is here already — opening its card. Revisits and plans all live on the same place.`
              );
            }
            router.replace({ pathname: '/places/[id]', params: { id: result.id } });
          },
        }
      );
    };
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
        keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>‹ Plans</Text>
        </Pressable>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="Name this place…"
          placeholderTextColor={palette.muted}
          style={styles.newNameInput}
          autoFocus
          maxLength={80}
          onSubmitEditing={submitNew}
          returnKeyType="done"
        />
        <Text style={styles.newHint}>
          A restaurant, a park, a city — anywhere you two might go.
        </Text>
        <Button
          title="Add place"
          onPress={submitNew}
          loading={addPlace.isPending}
          disabled={!newName.trim()}
        />
      </ScrollView>
    );
  }

  if (!entry) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>‹ Plans</Text>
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

  const tint = cardColorValue(profile.data?.card_color, isDark);
  // Anything with a visit on record lives in the Visited tab — its detail is
  // the visited form, regardless of any leftover plan status.
  const isVisitedForm = entry.visit_count > 0 || entry.status === 'been_there';
  const isPlanLike = entry.status === 'pending' || entry.status === 'planned';
  const waitingOnMe = entry.status === 'pending' && entry.proposed_by !== session.user.id;
  const displayedDate =
    draftDate ?? (entry.planned_for ? parseLocalDate(entry.planned_for) : null);

  const visitedText = `Visited ${entry.visit_count} ${
    entry.visit_count === 1 ? 'time' : 'times'
  } with ${partnerName}`;

  const statusLabel =
    entry.status === 'pending' ? 'Proposed' : entry.status === 'planned' ? 'Planned' : 'Want to go';

  // Visited places carry their visit record where status/date used to be.
  const subParts = isVisitedForm
    ? [entry.places.category, visitedText]
    : [
        entry.places.category,
        statusLabel,
        isPlanLike && entry.planned_for ? entry.planned_for : null,
      ];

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
    if ((isPlanLike || isVisitedForm) && trimmed !== (entry.address ?? '')) {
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

  const photoActions = () => {
    Alert.alert(entry.places.name, undefined, [
      {
        text: setPhoto.isPending ? 'Uploading…' : 'Change photo',
        onPress: () => setPhoto.mutate(entry.id),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const confirmDelete = () => {
    Alert.alert('Delete this place?', 'It disappears from every tab, for both of you.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deletePlace.mutate(entry, { onSuccess: () => router.back() }),
      },
    ]);
  };

  const hearts = (interactive: boolean, size = 26) => (
    <View style={styles.hearts}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          disabled={!interactive}
          onPress={() => ratePlace.mutate({ placeId: entry.places.id, stars: n })}
          hitSlop={interactive ? 5 : undefined}>
          <HeartIcon
            size={size}
            color={n <= myStars ? palette.pink : palette.line}
            filled={n <= myStars}
          />
        </Pressable>
      ))}
    </View>
  );

  const visitHistory = (
    <View style={styles.block}>
      <SectionLabel>Visit history</SectionLabel>
      {visits.data?.map((visit, index) => (
        <View key={visit.id} style={styles.visitHistoryRow}>
          <Text style={styles.visitHistoryDate}>{slashDate(visit.visited_on)}</Text>
          <Text style={styles.visitHistoryBy}>by {nameFor(visit.recorded_by)}</Text>
          {index === 0 && (
            <Pressable
              onPress={() => undoVisit.mutate({ entry, visitId: visit.id })}
              disabled={undoVisit.isPending}
              hitSlop={8}>
              <Text style={styles.visitUndo}>{undoVisit.isPending ? '…' : 'Undo'}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} hitSlop={8}>
        <Text style={styles.back}>‹ Plans</Text>
      </Pressable>

      <Text style={styles.title}>{entry.places.name}</Text>
      <Text style={styles.sub}>{subParts.filter(Boolean).join(' · ')}</Text>

      {entry.photo_url ? (
        <Pressable onPress={photoActions} accessibilityLabel="Change photo">
          <ImageBackground source={{ uri: entry.photo_url }} style={styles.hero} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => setPhoto.mutate(entry.id)}
          style={[styles.hero, styles.heroEmpty, { backgroundColor: tint }]}>
          <Text style={styles.heroAdd}>
            {setPhoto.isPending ? 'Uploading…' : '＋ Add a photo of this place'}
          </Text>
        </Pressable>
      )}

      {isVisitedForm ? (
        // ── Visited form: photo, rating, location, history. Nothing else. ──
        <>
          <View style={styles.heartsRow}>
            {hearts(true)}
            <Text style={styles.heartsWho}>
              {partnerStars
                ? `${partnerName} gave ♥×${partnerStars}`
                : myStars
                  ? 'you'
                  : 'tap to rate'}
            </Text>
          </View>

          <View style={styles.block}>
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
          </View>

          {visitHistory}
        </>
      ) : (
        // ── Wish / proposal / plan form ──────────────────────────────────
        <>
          <View style={styles.block}>
            <View style={styles.visitedToggle}>
              <Text style={styles.visitedToggleLabel}>Visited?</Text>
              <View style={styles.visitedActions}>
                <Pressable
                  onPress={() => setVisitedChoice('no')}
                  style={visitedChoice === 'no' ? styles.pillSelected : styles.pillUnselected}
                  hitSlop={6}>
                  <Text
                    style={
                      visitedChoice === 'no'
                        ? styles.pillSelectedLabel
                        : styles.pillUnselectedLabel
                    }>
                    No
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setVisitedChoice('yes')}
                  style={visitedChoice === 'yes' ? styles.pillSelected : styles.pillUnselected}
                  hitSlop={6}>
                  <Text
                    style={
                      visitedChoice === 'yes'
                        ? styles.pillSelectedLabel
                        : styles.pillUnselectedLabel
                    }>
                    Yes
                  </Text>
                </Pressable>
              </View>
            </View>
            {/* Selecting is not confirming — nothing records until this. */}
            {visitedChoice === 'yes' && (
              <Button
                title="Confirm visit"
                variant="blue"
                onPress={() => recordVisit.mutate(entry, { onSuccess: () => setVisitedChoice(null) })}
                loading={recordVisit.isPending}
              />
            )}
          </View>

          <View style={styles.block}>
            <SectionLabel>Category</SectionLabel>
            <View style={styles.categoryRow}>
              <PlanCategoryIcon category={entry.plan_category} color={palette.ink} size={17} />
              <Text style={styles.categoryName}>{planCategoryLabel(entry.plan_category)}</Text>
            </View>
          </View>

          <View style={styles.planBlock}>
            {entry.status === 'want_to_go' && (
              <SectionLabel color={palette.blue}>
                Plan a date · propose it to {partnerName}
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

            {waitingOnMe && (
              <Button
                title="Confirm plan"
                variant="blue"
                onPress={() =>
                  confirmPlan.mutate(entry.id, { onSuccess: () => setCelebratePlan(true) })
                }
                loading={confirmPlan.isPending}
              />
            )}
          </View>
        </>
      )}

      <Celebration
        visible={celebratePlan}
        title="It's a date"
        message={`${entry.places.name}${entry.planned_for ? ` · ${slashDate(entry.planned_for)}` : ''} — it's on the Planned list for both of you.`}
        onClose={() => setCelebratePlan(false)}
      />


      {!isVisitedForm && (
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
      )}

      {entry.status === 'want_to_go' && (
        <View style={styles.proposeWrap}>
          <Button
            title="Propose"
            variant="blue"
            onPress={propose}
            loading={proposePlan.isPending}
          />
        </View>
      )}

      <Pressable onPress={confirmDelete} hitSlop={6} disabled={deletePlace.isPending}>
        <Text style={styles.deleteText}>{deletePlace.isPending ? 'Deleting…' : 'Delete'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: palette.ink,
  },
  root: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  content: {
    paddingHorizontal: space.lg,
    // Content scrolls behind the floating tab bar.
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: 0,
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
  newNameInput: {
    fontFamily: serif.medium,
    fontSize: 30,
    color: palette.ink,
    marginTop: 10,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  newHint: {
    fontSize: 13.5,
    color: palette.muted,
    marginTop: 8,
    marginBottom: 18,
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
  heartsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  hearts: {
    flexDirection: 'row',
    gap: 6,
  },
  heartsWho: {
    fontSize: 12,
    color: palette.muted,
  },
  block: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    marginTop: 16,
    paddingTop: 13,
    gap: 9,
  },
  visitedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  visitedToggleLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: palette.ink,
  },
  visitedToggleHint: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.cherry,
  },
  visitedActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  pillSelected: {
    borderRadius: 999,
    backgroundColor: palette.blush,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pillSelectedLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  pillUnselected: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.line,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pillUnselectedLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.muted,
  },
  previousRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previousRatingHint: {
    fontSize: 12,
    color: palette.muted,
  },
  visitHistoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  visitHistoryDate: {
    fontSize: 13.5,
    color: palette.ink,
    fontVariant: ['tabular-nums'],
  },
  visitHistoryBy: {
    flex: 1,
    fontSize: 12.5,
    color: palette.muted,
  },
  visitUndo: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.blue,
  },
  beenAgainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  beenAgainQuestion: {
    fontSize: 14,
    fontWeight: '600',
    color: palette.ink,
  },
  planBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    marginTop: 16,
    paddingTop: 13,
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
  proposeWrap: {
    marginTop: 16,
  },
  deleteText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.cherry,
    textAlign: 'center',
    marginTop: 20,
    padding: 4,
  },
});

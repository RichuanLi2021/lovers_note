import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DraggableFlatList, {
  ScaleDecorator,
  type RenderItemParams,
} from 'react-native-draggable-flatlist';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoCard } from '@/components/photo-card';
import { RequirePair } from '@/components/require-pair';
import { Screen, SectionLabel, Subtitle, Title } from '@/components/ui';
import { cardColorValue, palette } from '@/constants/palette';
import { useCouple } from '@/hooks/use-couple';
import { useAddPlace, useCoupleReviews, usePlaces, useReorderPlaces } from '@/hooks/use-places';
import { useMyProfile } from '@/hooks/use-profile';
import { useAuth } from '@/lib/auth';
import type { CouplePlace, PlaceStatus } from '@/lib/types';

const TABS: { key: PlaceStatus; label: string }[] = [
  { key: 'planned', label: 'Planned' },
  { key: 'want_to_go', label: 'Want to go' },
  { key: 'been_there', label: 'Been there' },
];

const DAY_MS = 86_400_000;

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseLocalDate(iso).getTime() - today.getTime()) / DAY_MS);
}

function shortDate(iso: string): string {
  return parseLocalDate(iso)
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    .toUpperCase();
}

function weekdayDate(iso: string): string {
  return parseLocalDate(iso)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase();
}

export default function Places() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const couple = useCouple().data;
  const profile = useMyProfile();
  const [tab, setTab] = useState<PlaceStatus>('planned');

  const places = usePlaces(couple?.id);
  const reviews = useCoupleReviews(couple?.id);
  const reorder = useReorderPlaces(couple?.id);

  const tint = cardColorValue(profile.data?.card_color);

  const myStarsFor = (placeId: string) =>
    reviews.data?.find((r) => r.place_id === placeId && r.user_id === session?.user.id)?.stars;

  const byDate = (a: CouplePlace, b: CouplePlace) => {
    if (a.planned_for && b.planned_for) return a.planned_for.localeCompare(b.planned_for);
    if (a.planned_for) return -1;
    if (b.planned_for) return 1;
    return a.position - b.position;
  };

  // Agenda logic: nearest date first, undated plans last (by manual rank).
  const planned = useMemo(
    () => [...(places.data?.filter((e) => e.status === 'planned') ?? [])].sort(byDate),
    [places.data]
  );

  // Proposals awaiting a confirmation — yours to confirm come first.
  const pending = useMemo(() => {
    const entries = places.data?.filter((e) => e.status === 'pending') ?? [];
    return [...entries].sort((a, b) => {
      const aMine = a.proposed_by === session?.user.id ? 1 : 0;
      const bMine = b.proposed_by === session?.user.id ? 1 : 0;
      if (aMine !== bMine) return aMine - bMine;
      return byDate(a, b);
    });
  }, [places.data, session?.user.id]);

  const rankList = useMemo(
    () => places.data?.filter((e) => e.status === tab) ?? [],
    [places.data, tab]
  );

  if (!couple) {
    return (
      <Screen>
        <Title>Places</Title>
        <Subtitle>Where should we go? Where do we eat? Answered.</Subtitle>
        <RequirePair feature="Your shared place list" />
      </Screen>
    );
  }

  const openDetail = (entry: CouplePlace) =>
    router.push({ pathname: '/places/[id]', params: { id: entry.id } });

  const renderDraggable = ({ item, drag, isActive }: RenderItemParams<CouplePlace>) => (
    <ScaleDecorator>
      <View style={styles.cardWrap}>
        <PhotoCard
          entry={item}
          tint={tint}
          myStars={myStarsFor(item.places.id)}
          onPress={() => openDetail(item)}
          onGripLongPress={drag}
          dragging={isActive}
        />
      </View>
    </ScaleDecorator>
  );

  const header = (
    <View style={styles.header}>
      <Title>Places</Title>
      <View style={styles.seg}>
        {TABS.map(({ key, label }) => (
          <Pressable key={key} onPress={() => setTab(key)} hitSlop={6}>
            <Text style={[styles.segLabel, tab === key && styles.segLabelOn]}>{label}</Text>
            {tab === key && <View style={styles.segUnderline} />}
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16 }]}>
      {tab === 'planned' ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled">
          {header}
          {planned.length === 0 && pending.length === 0 && (
            <Text style={styles.empty}>
              Nothing planned yet — pick something from "Want to go" and propose a date 📅
            </Text>
          )}
          {planned.map((entry, index) => {
            const isNext = index === 0 && !!entry.planned_for;
            const label = entry.planned_for
              ? isNext
                ? `Next date · ${shortDate(entry.planned_for)} · ${formatCountdown(entry.planned_for)}`
                : weekdayDate(entry.planned_for)
              : 'Date TBD';
            return (
              <View key={entry.id} style={styles.plannedGroup}>
                <SectionLabel color={isNext ? palette.blue : undefined}>{label}</SectionLabel>
                <PhotoCard
                  entry={entry}
                  tint={tint}
                  height={isNext ? 118 : 100}
                  onPress={() => openDetail(entry)}
                />
              </View>
            );
          })}
          {pending.map((entry) => {
            const waitingOnMe = entry.proposed_by !== session?.user.id;
            const partner = couple.couple_members.find(
              (m) => m.user_id !== session?.user.id
            )?.users;
            const when = entry.planned_for ? weekdayDate(entry.planned_for) : 'DATE TBD';
            const label = waitingOnMe
              ? `Confirm · ${when}`
              : `Waiting for ${partner?.display_name ?? 'them'} · ${when}`;
            return (
              <View key={entry.id} style={styles.plannedGroup}>
                <SectionLabel color={waitingOnMe ? palette.cherry : undefined}>
                  {label}
                </SectionLabel>
                <PhotoCard
                  entry={entry}
                  tint={tint}
                  height={100}
                  onPress={() => openDetail(entry)}
                />
              </View>
            );
          })}
          <AddPlaceRow coupleId={couple.id} />
        </ScrollView>
      ) : (
        <DraggableFlatList
          data={rankList}
          keyExtractor={(item) => item.id}
          renderItem={renderDraggable}
          onDragEnd={({ data }) => reorder.mutate(data.map((d) => d.id))}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === 'want_to_go'
                ? 'Nothing saved yet. Add the first spot you two should try 🍜'
                : "Nowhere yet — your story's just getting started."}
            </Text>
          }
          ListFooterComponent={<AddPlaceRow coupleId={couple.id} />}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

function formatCountdown(iso: string): string {
  const days = daysUntil(iso);
  if (days < 0) return `${Math.abs(days)} days ago`;
  if (days === 0) return 'today 💕';
  if (days === 1) return 'tomorrow';
  return `${days} days`;
}

function AddPlaceRow({ coupleId }: { coupleId: string }) {
  const [name, setName] = useState('');
  const addPlace = useAddPlace(coupleId);

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    addPlace.mutate({ name: trimmed }, { onSuccess: () => setName('') });
  };

  return (
    <View style={styles.addRow}>
      <Text style={styles.addPlus}>＋</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Add a place…"
        placeholderTextColor={palette.muted}
        style={styles.addInput}
        onSubmitEditing={submit}
        returnKeyType="done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  header: {
    gap: 2,
  },
  seg: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  segLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.muted,
    paddingBottom: 8,
  },
  segLabelOn: {
    color: palette.ink,
  },
  segUnderline: {
    height: 2,
    backgroundColor: palette.blue,
    borderRadius: 1,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  plannedGroup: {
    marginTop: 14,
    gap: 7,
  },
  cardWrap: {
    marginTop: 12,
  },
  empty: {
    marginTop: 20,
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    marginTop: 6,
  },
  addPlus: {
    color: palette.cherry,
    fontSize: 16,
    fontWeight: '600',
  },
  addInput: {
    flex: 1,
    fontSize: 14.5,
    color: palette.ink,
    paddingVertical: 2,
  },
});

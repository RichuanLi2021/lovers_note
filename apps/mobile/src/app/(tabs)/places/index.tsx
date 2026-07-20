import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<PlaceStatus>('planned');

  // Deep links like /places?tab=want_to_go (e.g. the partner card's Wish List).
  useEffect(() => {
    if (params.tab === 'planned' || params.tab === 'want_to_go' || params.tab === 'been_there') {
      setTab(params.tab);
    }
  }, [params.tab]);

  const places = usePlaces(couple?.id);
  const reviews = useCoupleReviews(couple?.id);
  const reorder = useReorderPlaces(couple?.id);

  const refresh = (
    <RefreshControl
      refreshing={places.isRefetching}
      onRefresh={() => {
        places.refetch();
        reviews.refetch();
      }}
      tintColor={palette.cherry}
    />
  );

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
  // Only confirmed plans live here — proposals stay in "Want to go".
  const planned = useMemo(
    () => [...(places.data?.filter((e) => e.status === 'planned') ?? [])].sort(byDate),
    [places.data]
  );

  // "Want to go" holds wishes and not-yet-confirmed proposals; "Been there"
  // is anywhere you've actually visited, whatever its current plan status.
  const rankList = useMemo(
    () =>
      places.data?.filter((e) =>
        tab === 'want_to_go'
          ? e.status === 'want_to_go' || e.status === 'pending'
          : e.visit_count > 0 || e.status === 'been_there'
      ) ?? [],
    [places.data, tab]
  );

  const beenCount = useMemo(
    () => places.data?.filter((e) => e.visit_count > 0).length ?? 0,
    [places.data]
  );

  const partnerName =
    couple?.couple_members.find((m) => m.user_id !== session?.user.id)?.users.display_name ??
    'them';

  const pendingLabel = (entry: CouplePlace) =>
    entry.status === 'pending'
      ? entry.proposed_by === session?.user.id
        ? `Proposed · waiting for ${partnerName}`
        : 'Proposed · tap to confirm'
      : undefined;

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
          statusOverride={pendingLabel(item)}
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
      {tab === 'been_there' && (
        <Text style={styles.beenSummary}>
          We've been to <Text style={styles.beenSummaryStrong}>{beenCount}</Text>{' '}
          {beenCount === 1 ? 'place' : 'different places'} 📍
        </Text>
      )}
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
          refreshControl={refresh}
          keyboardShouldPersistTaps="handled">
          {header}
          {planned.length === 0 && (
            <Text style={styles.empty}>
              Nothing confirmed yet — propose a date from "Want to go", and it lands here once
              {' '}your person confirms 📅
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
        </ScrollView>
      ) : (
        <DraggableFlatList
          data={rankList}
          keyExtractor={(item) => item.id}
          renderItem={renderDraggable}
          onDragEnd={({ data }) => reorder.mutate(data.map((d) => d.id))}
          refreshControl={refresh}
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
  beenSummary: {
    fontSize: 13.5,
    color: palette.muted,
    marginTop: 2,
  },
  beenSummaryStrong: {
    fontWeight: '700',
    color: palette.ink,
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

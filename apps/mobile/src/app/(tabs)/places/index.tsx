import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { PlanCategoryIcon } from '@/components/plan-category-icon';
import { RequirePair } from '@/components/require-pair';
import { SwipeablePlaceCard } from '@/components/swipeable-place-card';
import { Chip, Screen, SectionLabel, Subtitle, TAB_BAR_CLEARANCE, Title } from '@/components/ui';
import { cardColorValue, serif, space, type Palette } from '@/constants/palette';
import { PLAN_CATEGORIES, planCategoryLabel, type PlanCategory } from '@/constants/plans';
import { usePlansStore } from '@/lib/plans-store';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import {
  useCoupleReviews,
  useDeletePlace,
  usePlaces,
  useReorderPlaces,
  useSaveTopPlace,
  useTopPlaces,
} from '@/hooks/use-places';
import { HeartIcon, SearchIcon } from '@/components/icons';
import { useAddTodo } from '@/hooks/use-todos';
import { useMyProfile } from '@/hooks/use-profile';
import { useAuth } from '@/lib/auth';
import type { CouplePlace, PlaceStatus } from '@/lib/types';

type PlacesTab = PlaceStatus | 'top';

const TABS: { key: PlacesTab; label: string }[] = [
  { key: 'planned', label: 'Planned' },
  { key: 'want_to_go', label: 'Want to go' },
  { key: 'been_there', label: 'Visited' },
  { key: 'top', label: 'Top ♥' },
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
  const { palette, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const couple = useCouple().data;
  const profile = useMyProfile();
  const params = useLocalSearchParams<{ tab?: string; category?: string }>();
  const [tab, setTab] = useState<PlacesTab>('planned');
  // Shared with the tab bar, whose Plans icon follows the active category.
  const category = usePlansStore((s) => s.category);
  const setCategory = usePlansStore((s) => s.setCategory);
  const [catsOpen, setCatsOpen] = useState(false);
  const [query, setQuery] = useState('');

  // Deep links like /places?tab=want_to_go (e.g. the partner card's Wish List).
  useEffect(() => {
    if (params.tab === 'planned' || params.tab === 'want_to_go' || params.tab === 'been_there') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab(params.tab);
    }
  }, [params.tab]);

  // Deep links like /places?category=food (or category=all from "Everything").
  useEffect(() => {
    if (params.category === 'all' || PLAN_CATEGORIES.some((c) => c.key === params.category)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategory(params.category as PlanCategory | 'all');
    }
  }, [params.category]);

  const places = usePlaces(couple?.id);
  const reviews = useCoupleReviews(couple?.id);
  const reorder = useReorderPlaces(couple?.id);
  const deletePlace = useDeletePlace(couple?.id);
  const addTodo = useAddTodo(couple?.id);
  const topPlaces = useTopPlaces(tab === 'top' && !!couple);
  const saveTop = useSaveTopPlace(couple?.id);

  const remindAbout = (entry: CouplePlace) => {
    addTodo.mutate(
      { title: `Go to ${entry.places.name} 📍`, placeId: entry.places.id },
      { onSuccess: () => Alert.alert('Reminder set', `Added "${entry.places.name}" to your To-Do list.`) }
    );
  };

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

  const tint = cardColorValue(profile.data?.card_color, isDark);

  const myStarsFor = (placeId: string) =>
    reviews.data?.find((r) => r.place_id === placeId && r.user_id === session?.user.id)?.stars;

  const byDate = (a: CouplePlace, b: CouplePlace) => {
    if (a.planned_for && b.planned_for) return a.planned_for.localeCompare(b.planned_for);
    if (a.planned_for) return -1;
    if (b.planned_for) return 1;
    return a.position - b.position;
  };

  // Category + search filters apply across every list.
  const q = query.trim().toLowerCase();
  const inCategory = (e: CouplePlace) =>
    (category === 'all' || e.plan_category === category) &&
    (!q || e.places.name.toLowerCase().includes(q));

  // Agenda logic: nearest date first, undated plans last (by manual rank).
  // Only confirmed plans live here — proposals stay in "Want to go".
  const planned = useMemo(
    () => [...(places.data?.filter((e) => e.status === 'planned' && inCategory(e)) ?? [])].sort(byDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places.data, category, q]
  );

  // "Want to go" holds wishes and not-yet-confirmed proposals (drag to rank).
  const rankList = useMemo(
    () =>
      places.data?.filter(
        (e) => (e.status === 'want_to_go' || e.status === 'pending') && inCategory(e)
      ) ?? [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places.data, category, q]
  );

  // Average of the couple's heart ratings for a place (0 when unrated).
  const ratingFor = (placeId: string) => {
    const stars = reviews.data?.filter((r) => r.place_id === placeId).map((r) => r.stars) ?? [];
    return stars.length ? stars.reduce((sum, s) => sum + s, 0) / stars.length : 0;
  };

  // "Visited" ranks itself: best-rated first, then most-visited.
  const visitedList = useMemo(
    () =>
      [
        ...(places.data?.filter(
          (e) => (e.visit_count > 0 || e.status === 'been_there') && inCategory(e)
        ) ?? []),
      ].sort(
        (a, b) =>
          ratingFor(b.places.id) - ratingFor(a.places.id) || b.visit_count - a.visit_count
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places.data, reviews.data, category, q]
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
        <Title>Plans</Title>
        <Subtitle>Where should we go? Where do we eat? Answered.</Subtitle>
        <RequirePair feature="Your shared plans" />
      </Screen>
    );
  }

  const openDetail = (entry: CouplePlace) =>
    router.push({ pathname: '/places/[id]', params: { id: entry.id } });

  const renderDraggable = ({ item, drag, isActive }: RenderItemParams<CouplePlace>) => (
    <ScaleDecorator>
      <View style={styles.cardWrap}>
        <SwipeablePlaceCard
          onRemind={() => remindAbout(item)}
          onDelete={() => deletePlace.mutate(item)}>
          <PhotoCard
            entry={item}
            tint={tint}
            myStars={myStarsFor(item.places.id)}
            statusOverride={pendingLabel(item)}
            onPress={() => openDetail(item)}
            onGripLongPress={drag}
            dragging={isActive}
          />
        </SwipeablePlaceCard>
      </View>
    </ScaleDecorator>
  );

  const activeCat =
    category === 'all'
      ? { label: 'Everything' }
      : { label: planCategoryLabel(category) };

  const pickCategory = (next: PlanCategory | 'all') => {
    setCategory(next);
    setCatsOpen(false);
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Pressable
          onPress={() => setCatsOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: catsOpen }}
          accessibilityLabel={`Category: ${activeCat.label}. Tap to switch.`}
          style={styles.titleBlock}>
          <Title>Plans</Title>
          <View style={styles.catLine}>
            <PlanCategoryIcon category={category} color={palette.muted} size={15} />
            <Text style={styles.catLineText}>{activeCat.label}</Text>
            <Text style={[styles.catChevron, catsOpen && styles.catChevronOpen]}>⌄</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => router.push('/places/planner')}
          hitSlop={8}
          style={styles.planButton}
          accessibilityLabel="Plan a date with AI">
          <Text style={styles.planButtonLabel}>✨ Plan</Text>
        </Pressable>
      </View>

      {catsOpen && (
        <View style={styles.dropdown}>
          <Pressable
            onPress={() => pickCategory('all')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.dropRow, pressed && styles.dropPressed]}>
            <View style={styles.dropIcon}>
              <PlanCategoryIcon
                category="all"
                color={category === 'all' ? palette.accent : palette.muted}
              />
            </View>
            <Text style={styles.dropLabel}>Everything</Text>
            {category === 'all' && <Text style={styles.dropCheck}>✓</Text>}
          </Pressable>
          {PLAN_CATEGORIES.map(({ key, label }) => (
            <Pressable
              key={key}
              onPress={() => pickCategory(key)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dropRow, pressed && styles.dropPressed]}>
              <View style={styles.dropIcon}>
                <PlanCategoryIcon
                  category={key}
                  color={category === key ? palette.accent : palette.muted}
                />
              </View>
              <Text style={styles.dropLabel}>{label}</Text>
              {category === key && <Text style={styles.dropCheck}>✓</Text>}
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.searchBar}>
        <SearchIcon size={17} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search your plans"
          placeholderTextColor={palette.muted}
          accessibilityLabel="Search plans by name"
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
            <Text style={styles.searchClear}>✕</Text>
          </Pressable>
        )}
      </View>

      {tab === 'been_there' && (
        <Text style={styles.beenSummary}>
          {"We've been to "}
          <Text style={styles.beenSummaryStrong}>{beenCount}</Text>{' '}
          {beenCount === 1 ? 'place' : 'different places'} 📍
        </Text>
      )}
      <View style={styles.seg}>
        {TABS.map(({ key, label }) => (
          <Chip key={key} label={label} active={tab === key} onPress={() => setTab(key)} />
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
              {category !== 'all'
                ? `Nothing in ${planCategoryLabel(category)} yet`
                : "Nothing confirmed yet — propose a date from \"Want to go\", and it lands here once your person confirms 📅"}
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
                <SwipeablePlaceCard
                  onRemind={() => remindAbout(entry)}
                  onDelete={() => deletePlace.mutate(entry)}>
                  <PhotoCard
                    entry={entry}
                    tint={tint}
                    height={isNext ? 118 : 100}
                    onPress={() => openDetail(entry)}
                  />
                </SwipeablePlaceCard>
              </View>
            );
          })}
        </ScrollView>
      ) : tab === 'been_there' ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={refresh}
          keyboardShouldPersistTaps="handled">
          {header}
          {visitedList.length === 0 && (
            <Text style={styles.empty}>
              {category !== 'all'
                ? `Nothing in ${planCategoryLabel(category)} yet`
                : "Nowhere yet — your story's just getting started."}
            </Text>
          )}
          {visitedList.map((entry) => (
            <View key={entry.id} style={styles.cardWrap}>
              {/* Already visited — nothing to be reminded about, so delete only. */}
              <SwipeablePlaceCard
                canRemind={false}
                onRemind={() => {}}
                onDelete={() => deletePlace.mutate(entry)}>
                <PhotoCard
                  entry={entry}
                  tint={tint}
                  hearts={Math.round(ratingFor(entry.places.id))}
                  statusOverride={`Visited ${entry.visit_count} ${
                    entry.visit_count === 1 ? 'time' : 'times'
                  } with ${partnerName}`}
                  onPress={() => openDetail(entry)}
                />
              </SwipeablePlaceCard>
            </View>
          ))}
        </ScrollView>
      ) : tab === 'top' ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={refresh}
          keyboardShouldPersistTaps="handled">
          {header}
          <Text style={styles.topIntro}>
            The community&apos;s favorites — rated in 爱心 by couples like you. Aggregates only,
            never names.
          </Text>
          {topPlaces.data?.length === 0 && (
            <Text style={styles.empty}>
              No community ratings yet — rate your first visit and start the list 💗
            </Text>
          )}
          {topPlaces.data?.map((tp, i) => (
            <View key={tp.place_id} style={styles.topRow}>
              <Text style={styles.topRank}>{i + 1}</Text>
              <View style={styles.topMain}>
                <Text style={styles.topName} numberOfLines={1}>
                  {tp.name}
                </Text>
                <Text style={styles.topMeta}>
                  {[
                    tp.category,
                    `${tp.couple_count} couple${Number(tp.couple_count) === 1 ? '' : 's'}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <View style={styles.topHearts}>
                <HeartIcon size={13} color={palette.pink} filled />
                <Text style={styles.topHeartsNum}>{Number(tp.avg_hearts).toFixed(1)}</Text>
              </View>
              {tp.saved ? (
                <Text style={styles.topSaved}>✓</Text>
              ) : (
                <Pressable
                  onPress={() => saveTop.mutate(tp.place_id)}
                  hitSlop={8}
                  style={styles.topAdd}
                  accessibilityLabel={`Add ${tp.name} to Want to go`}>
                  <Text style={styles.topAddLabel}>＋</Text>
                </Pressable>
              )}
            </View>
          ))}
        </ScrollView>
      ) : (
        <DraggableFlatList
          data={rankList}
          keyExtractor={(item) => item.id}
          renderItem={renderDraggable}
          onDragEnd={({ data }) => {
            // A drag on a category-filtered subset can't be mapped back to global
            // positions safely — only persist reorders when every entry is visible.
            if (category === 'all') reorder.mutate(data.map((d) => d.id));
          }}
          refreshControl={refresh}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {category !== 'all'
                ? `Nothing in ${planCategoryLabel(category)} yet`
                : 'Nothing saved yet. Tap ＋ to add the first spot you two should try 🍜'}
            </Text>
          }
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Adding starts from a wish or a memory — never from the agenda or the community list. */}
      {(tab === 'want_to_go' || tab === 'been_there') && (
        <Pressable
          onPress={() => router.push({ pathname: '/places/[id]', params: { id: 'new' } })}
          style={styles.fab}
          accessibilityLabel="Add a place">
          <Text style={styles.fabLabel}>＋</Text>
        </Pressable>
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

const createStyles = (palette: Palette) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  header: {
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  catLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 1,
  },
  catLineText: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.muted,
  },
  catChevron: {
    fontSize: 13,
    fontWeight: '700',
    color: palette.muted,
    marginTop: -2,
  },
  catChevronOpen: {
    transform: [{ rotate: '180deg' }],
    marginTop: 2,
  },
  dropdown: {
    backgroundColor: palette.surfaceSunken,
    borderRadius: 15,
    paddingVertical: space.xs,
    marginTop: space.sm,
  },
  dropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md - 2,
    paddingHorizontal: space.md + 1,
    minHeight: 44,
  },
  dropPressed: {
    opacity: 0.6,
  },
  dropIcon: {
    width: 22,
    alignItems: 'center',
  },
  dropLabel: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: palette.ink,
  },
  dropCheck: {
    fontSize: 14,
    fontWeight: '700',
    color: palette.accent,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 1,
    backgroundColor: palette.surfaceSunken,
    borderRadius: 999,
    paddingHorizontal: space.md + 1,
    minHeight: 44,
    marginTop: space.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: palette.ink,
    paddingVertical: space.sm,
  },
  searchClear: {
    fontSize: 13,
    fontWeight: '700',
    color: palette.muted,
    padding: 2,
  },
  planButton: {
    borderRadius: 999,
    backgroundColor: palette.bluefill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  planButtonLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.blue,
  },
  topIntro: {
    fontSize: 12.5,
    color: palette.muted,
    lineHeight: 18,
    marginBottom: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  topRank: {
    fontFamily: serif.medium,
    fontSize: 17,
    color: palette.muted,
    width: 20,
    textAlign: 'center',
  },
  topMain: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  topName: {
    fontSize: 15,
    fontWeight: '600',
    color: palette.ink,
  },
  topMeta: {
    fontSize: 12,
    color: palette.muted,
  },
  topHearts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topHeartsNum: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.ink,
    fontVariant: ['tabular-nums'],
  },
  topSaved: {
    fontSize: 14,
    color: palette.muted,
    width: 26,
    textAlign: 'center',
  },
  topAdd: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topAddLabel: {
    fontSize: 15,
    color: palette.cherry,
    marginTop: -1,
  },
  fab: {
    position: 'absolute',
    right: space.lg + 4,
    // Sits above the floating tab bar.
    bottom: TAB_BAR_CLEARANCE + space.sm,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.ink,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  fabLabel: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 32,
    marginTop: -2,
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
    gap: space.sm - 1,
    marginTop: space.sm - 2,
  },
  listContent: {
    paddingHorizontal: space.lg,
    // Content scrolls behind the floating tab bar.
    paddingBottom: TAB_BAR_CLEARANCE,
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
});

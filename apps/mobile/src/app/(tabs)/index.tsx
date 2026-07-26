import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/avatar';
import { PhotoIcon } from '@/components/icons';
import { MomentsCarousel } from '@/components/moments-carousel';
import { PairPrompt } from '@/components/pair-prompt';
import { PartnerCard } from '@/components/partner-card';
import { Celebration } from '@/components/celebration';
import { Button, Card, Composer, IconTileRow, Screen, SectionLabel } from '@/components/ui';
import { radius, serif, space, type as typeScale, type Palette } from '@/constants/palette';
import {
  useCheckin,
  useCouple,
  useCreateInvite,
  useMarkMilestoneSeen,
  useMilestones,
  useOpenInvite,
  useSetAnniversary,
  useSetMilestoneTarget,
} from '@/hooks/use-couple';
import { useAnswerDaily, useDailyState } from '@/hooks/use-daily';
import { useMoments, useUploadMoment } from '@/hooks/use-moments';
import { usePlaces } from '@/hooks/use-places';
import { usePostStatus, useStatuses } from '@/hooks/use-status';
import { useAuth } from '@/lib/auth';
import { createTestPartnerAndClaim } from '@/lib/dev-partner';
import { useTheme, useThemedStyles } from '@/lib/theme';
import type { Couple, Profile } from '@/lib/types';

const MILESTONE_DAYS = [100, 200, 365, 520, 730, 1000];

function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysSince(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((today.getTime() - start.getTime()) / 86_400_000) + 1;
}

/** Days until the next occurrence of a birthday (0 = today 🎂). */
function daysToBirthday(isoBirthday: string): number {
  const [, m, d] = isoBirthday.slice(0, 10).split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

const BADGE_LABELS: Record<string, string> = {
  month_1: '1 month together',
  month_3: '3 months together',
  month_6: '6 months together',
  year_1: '1 year together',
  year_2: '2 years together',
  year_3: '3 years together',
  checkin_3: '3-day flame 🔥',
  checkin_7: '7-day flame 🔥',
  checkin_30: '30-day flame 🔥',
};

function badgeLabel(badgeKey: string): string {
  if (BADGE_LABELS[badgeKey]) return BADGE_LABELS[badgeKey];
  const days = badgeKey.match(/^days_(\d+)$/);
  if (days) return `${days[1]} days together`;
  const target = badgeKey.match(/^target_(\d+)$/);
  if (target) return `Day ${target[1]} — your own milestone ⭐`;
  return badgeKey;
}

/** Compact form for the badge column beside the day counter. */
function badgeShort(badgeKey: string): string {
  const short: Record<string, string> = {
    month_1: '1 mo',
    month_3: '3 mo',
    month_6: '6 mo',
    year_1: '1 yr',
    year_2: '2 yr',
    year_3: '3 yr',
    checkin_3: '🔥 3',
    checkin_7: '🔥 7',
    checkin_30: '🔥 30',
  };
  if (short[badgeKey]) return short[badgeKey];
  const days = badgeKey.match(/^days_(\d+)$/);
  if (days) return `${days[1]} d`;
  const target = badgeKey.match(/^target_(\d+)$/);
  if (target) return `⭐ ${target[1]}`;
  return badgeKey.slice(0, 6);
}

export default function Zone() {
  const { session } = useAuth();
  const couple = useCouple().data;

  if (!session) return null;
  if (!couple) {
    return (
      <Screen>
        <PairPrompt />
      </Screen>
    );
  }
  return <PairedZone couple={couple} userId={session.user.id} />;
}

function PairedZone({ couple, userId }: { couple: Couple; userId: string }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const milestones = useMilestones(couple.id);
  const markSeen = useMarkMilestoneSeen(couple.id);
  const places = usePlaces(couple.id);
  const setAnniversary = useSetAnniversary();
  const statuses = useStatuses(couple.id);
  const postStatus = usePostStatus(couple.id);
  const setTarget = useSetMilestoneTarget();
  const checkin = useCheckin(couple.id);

  const daily = useDailyState(couple.id);
  const answerDaily = useAnswerDaily(couple.id);
  const moments = useMoments(couple.id);
  const uploadMoment = useUploadMoment(couple.id);

  const [showAnnivCalendar, setShowAnnivCalendar] = useState(false);
  const [annivDraft, setAnnivDraft] = useState<Date | null>(null);
  const [statusInput, setStatusInput] = useState('');
  const [dailyInput, setDailyInput] = useState('');
  const [showPartnerCard, setShowPartnerCard] = useState(false);
  const [targetEditing, setTargetEditing] = useState(false);
  const [targetInput, setTargetInput] = useState('');

  // 打卡 — one presence check-in per app open; the server dedups by day.
  const checkedIn = useRef(false);
  useEffect(() => {
    if (!checkedIn.current) {
      checkedIn.current = true;
      checkin.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "On this day" — moments from this calendar day in an earlier month/year.
  const onThisDay = useMemo(() => {
    const today = new Date();
    return (moments.data ?? [])
      .filter((m) => {
        const d = new Date(m.created_at);
        return (
          d.getDate() === today.getDate() &&
          d.getMonth() === today.getMonth() &&
          today.getTime() - d.getTime() > 25 * 86_400_000
        );
      })
      .slice(0, 3);
  }, [moments.data]);

  const meMember = couple.couple_members.find((m) => m.user_id === userId);
  const partnerMember = couple.couple_members.find((m) => m.user_id !== userId);
  const me = meMember?.users;
  const partner = partnerMember?.users;
  const partnerName = partner?.display_name ?? 'your person';
  const isLovers = couple.mode === 'lovers';

  // Solo space: the couple exists from the moment an invite is created —
  // seed it while you wait, everything is here when they join.
  if (!partnerMember) {
    return <SoloZone couple={couple} me={me} />;
  }

  const dayCount = isLovers
    ? couple.anniversary
      ? daysSince(couple.anniversary)
      : null
    : daysSince(couple.started_at);

  // The couple's own target wins while it's still ahead; otherwise the ladder.
  const customTarget = couple.milestone_target;
  const ladderNext = dayCount ? MILESTONE_DAYS.find((d) => d > dayCount) : undefined;
  const nextMilestone =
    dayCount && customTarget && customTarget > dayCount ? customTarget : ladderNext;
  const prevMilestone = dayCount
    ? ([...MILESTONE_DAYS].reverse().find((d) => d <= dayCount && d < (nextMilestone ?? 0)) ?? 0)
    : 0;
  const milestoneProgress =
    dayCount && nextMilestone ? (dayCount - prevMilestone) / (nextMilestone - prevMilestone) : 0;

  const recentBadges = milestones.data?.slice(0, 3) ?? [];
  const flame = checkin.data?.streak ?? 0;

  const saveTarget = () => {
    const parsed = parseInt(targetInput.trim(), 10);
    setTargetEditing(false);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setTarget.mutate(parsed);
  };

  const lastChapterEnds = couple.last_chapter_at
    ? new Date(new Date(couple.last_chapter_at).getTime() + couple.cooldown_days * 86_400_000)
    : null;

  const partnerStatus = statuses.data?.find((s) => s.author_id !== userId);
  const myStatus = statuses.data?.find((s) => s.author_id === userId);

  const wishCount =
    places.data?.filter((e) => e.status === 'want_to_go' || e.status === 'pending').length ?? 0;
  const plannedCount = places.data?.filter((e) => e.status === 'planned').length ?? 0;
  const birthdayDays = partner?.birthday ? daysToBirthday(partner.birthday) : null;

  // Celebrate each milestone once per partner — evidence says silence wastes them.
  const uncelebrated = milestones.data?.find((m) => !m.seen_by?.includes(userId));

  const onAnnivChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowAnnivCalendar(false);
    if (event.type !== 'set' || !date) return;
    setAnnivDraft(date);
    if (Platform.OS === 'ios') setShowAnnivCalendar(false);
  };

  const sendStatus = () => {
    const body = statusInput.trim();
    if (!body) return;
    postStatus.mutate(body, { onSuccess: () => setStatusInput('') });
  };

  const answerDailyNow = () => {
    const body = dailyInput.trim();
    if (!body) return;
    answerDaily.mutate(body, { onSuccess: () => setDailyInput('') });
  };

  return (
    <Screen
      refreshing={places.isRefetching}
      onRefresh={() => {
        places.refetch();
        milestones.refetch();
      }}>
      {couple.status === 'last_chapter' && (
        <Card tone="wash">
          <SectionLabel color={palette.warm}>Last Chapter</SectionLabel>
          <Text style={styles.bodyText}>
            {couple.disconnect_initiator === userId
              ? `You began your Last Chapter. Your story closes on ${lastChapterEnds?.toLocaleDateString()}. You can change your mind in the Me tab.`
              : `${partnerName} began your Last Chapter. It takes effect on ${lastChapterEnds?.toLocaleDateString()}.`}
          </Text>
        </Card>
      )}

      <View style={styles.greet}>
        <View style={styles.avatarRow}>
          <Avatar url={me?.avatar_url} name={me?.display_name} size={36} />
          <Pressable
            onPress={() => setShowPartnerCard(true)}
            style={styles.avatarOverlap}
            accessibilityRole="button"
            accessibilityLabel={`About ${partnerName}`}>
            <Avatar url={partner?.avatar_url} name={partner?.display_name} size={36} />
          </Pressable>
        </View>
        <View style={styles.greetWho}>
          <Text style={styles.greetHi}>{isLovers ? 'Lovers' : 'Talking stage'}</Text>
          <Text style={styles.greetNames} numberOfLines={1}>
            {me?.display_name ?? 'You'} &amp; {partnerName}
          </Text>
        </View>
        <Pressable
          onPress={() => uploadMoment.mutate()}
          disabled={uploadMoment.isPending}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Add a photo to your moments">
          <PhotoIcon size={17} color={palette.muted} strokeWidth={1.6} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        {dayCount !== null ? (
          <>
            <View style={styles.heroRow}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroLabel}>{isLovers ? 'Together' : 'Talking'}</Text>
                <Text style={styles.heroCount}>
                  {dayCount}
                  <Text style={styles.heroUnit}> days</Text>
                </Text>
                {couple.anniversary && (
                  <Text style={styles.heroSince}>since {couple.anniversary}</Text>
                )}
              </View>
              <View style={styles.badgesCol}>
                {flame >= 2 && (
                  <View style={[styles.badgeChip, styles.flameChip]}>
                    <Text style={styles.badgeChipText}>🔥 {flame}-day 打卡</Text>
                  </View>
                )}
                {recentBadges.map((m) => (
                  <View key={m.id} style={styles.badgeChip}>
                    <Text style={styles.badgeChipText}>🏅 {badgeShort(m.badge_key)}</Text>
                  </View>
                ))}
                {recentBadges.length === 0 && flame < 2 && (
                  <Text style={styles.badgesEmpty}>Badges land here 🏅</Text>
                )}
              </View>
            </View>
            {nextMilestone && (
              <View style={styles.meterWrap}>
                <View style={styles.meter}>
                  <View
                    style={[styles.meterFill, { width: `${Math.round(milestoneProgress * 100)}%` }]}
                  />
                </View>
                <View style={styles.meterFoot}>
                  <Pressable
                    onPress={() => {
                      setTargetInput(String(customTarget ?? nextMilestone));
                      setTargetEditing((v) => !v);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Change your milestone target"
                    hitSlop={8}>
                    <Text style={styles.meterText}>
                      Next · day {nextMilestone}
                      {customTarget && customTarget === nextMilestone ? ' ⭐' : ''} ✎
                    </Text>
                  </Pressable>
                  <Text style={styles.meterText}>{nextMilestone - dayCount} to go</Text>
                </View>
                {targetEditing && (
                  <View style={styles.targetRow}>
                    <TextInput
                      value={targetInput}
                      onChangeText={setTargetInput}
                      keyboardType="number-pad"
                      maxLength={5}
                      autoFocus
                      accessibilityLabel="Milestone day number"
                      style={styles.targetInput}
                      onSubmitEditing={saveTarget}
                      returnKeyType="done"
                    />
                    <Button title="Set" variant="text" onPress={saveTarget} />
                    {customTarget != null && (
                      <Button
                        title="Reset"
                        variant="text"
                        onPress={() => {
                          setTargetEditing(false);
                          setTarget.mutate(null);
                        }}
                      />
                    )}
                  </View>
                )}
              </View>
            )}
          </>
        ) : (
          <>
            <Text style={styles.heroLabel}>Your story</Text>
            <Text style={styles.heroPrompt}>When did it begin?</Text>
            <Pressable
              onPress={() => setShowAnnivCalendar((v) => !v)}
              accessibilityRole="button"
              style={styles.heroDateBtn}>
              <Text style={styles.heroDateBtnLabel}>
                {annivDraft
                  ? annivDraft.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : 'Pick your anniversary'}
              </Text>
            </Pressable>
          </>
        )}
      </View>

      <MomentsCarousel
        moments={moments.data ?? []}
        nameFor={(id) => (id === userId ? (me?.display_name ?? 'You') : partnerName)}
      />

      {dayCount === null && (
        <Card>
          {showAnnivCalendar && (
            <DateTimePicker
              value={annivDraft ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              maximumDate={new Date()}
              onChange={onAnnivChange}
              accentColor={palette.accent}
            />
          )}
          <Button
            title="Start counting"
            onPress={() => annivDraft && setAnniversary.mutate(toISODate(annivDraft))}
            loading={setAnniversary.isPending}
            disabled={!annivDraft}
          />
        </Card>
      )}

      <View style={styles.statsRow}>
        <Pressable
          style={styles.stat}
          onPress={() => router.push('/places?tab=planned')}
          accessibilityRole="button"
          accessibilityLabel="Open scheduled plans">
          <Text style={styles.statNum}>{plannedCount}</Text>
          <Text style={styles.statLabel}>
            Scheduled {plannedCount === 1 ? 'plan' : 'plans'} ›
          </Text>
        </Pressable>
        <Pressable
          style={styles.stat}
          onPress={() => router.push('/moments')}
          accessibilityRole="button"
          accessibilityLabel="Open moments">
          <Text style={styles.statNum}>{moments.data?.length ?? 0}</Text>
          <Text style={styles.statLabel}>Moments ›</Text>
        </Pressable>
      </View>

      {daily.data && (
        <Card tone="wash">
          <View style={styles.cardHeader}>
            <SectionLabel color={palette.accent}>Daily question</SectionLabel>
            {daily.data.streak >= 2 && (
              <Text style={styles.streak}>🔥 {daily.data.streak}</Text>
            )}
          </View>
          <Text style={styles.dailyPrompt}>{daily.data.prompt}</Text>
          {!daily.data.my_answer ? (
            <>
              {daily.data.partner_answered && (
                <Text style={styles.dailyHint}>
                  🔒 {partnerName} answered — yours unlocks theirs
                </Text>
              )}
              <Composer
                value={dailyInput}
                onChangeText={setDailyInput}
                onSubmit={answerDailyNow}
                placeholder="Your answer…"
                submitLabel="Answer"
                pending={answerDaily.isPending}
                maxLength={400}
              />
            </>
          ) : (
            <>
              <Text style={styles.noteLine}>
                <Text style={styles.noteAuthor}>You</Text> — {daily.data.my_answer}
              </Text>
              {daily.data.partner_answer ? (
                <Text style={styles.noteLine}>
                  <Text style={styles.noteAuthor}>{partnerName}</Text> — {daily.data.partner_answer}
                </Text>
              ) : (
                <Text style={styles.noteEmpty}>Waiting for {partnerName} to answer…</Text>
              )}
            </>
          )}
        </Card>
      )}

      <Card>
        <SectionLabel>While apart</SectionLabel>
        {partnerStatus ? (
          <Text style={styles.noteLine}>
            <Text style={styles.noteAuthor}>{partnerName}</Text> — {partnerStatus.body}
          </Text>
        ) : (
          <Text style={styles.noteEmpty}>{partnerName} hasn&apos;t left a note today.</Text>
        )}
        {myStatus && (
          <Text style={styles.noteLine}>
            <Text style={styles.noteAuthor}>You</Text> — {myStatus.body}
          </Text>
        )}
        <Composer
          value={statusInput}
          onChangeText={setStatusInput}
          onSubmit={sendStatus}
          placeholder="Leave a note (lasts 24h)…"
          submitLabel="Post"
          pending={postStatus.isPending}
          maxLength={140}
          multiline={false}
        />
      </Card>

      {onThisDay.length > 0 && (
        <Card>
          <SectionLabel color={palette.accent}>On this day</SectionLabel>
          <View style={styles.otdRow}>
            {onThisDay.map((m) =>
              m.url ? <Image key={m.id} source={{ uri: m.url }} style={styles.otdPhoto} /> : null
            )}
          </View>
          <Text style={styles.otdCaption}>
            {(() => {
              const years =
                new Date().getFullYear() - new Date(onThisDay[0].created_at).getFullYear();
              return years >= 1
                ? `${years} year${years > 1 ? 's' : ''} ago today 💞`
                : 'A little while ago, today 💌';
            })()}
          </Text>
        </Card>
      )}

      <View style={styles.tileGroup}>
        <IconTileRow
          icon="🎂"
          label={
            birthdayDays === null
              ? `${partnerName} hasn't set a birthday`
              : birthdayDays === 0
                ? `It's ${partnerName}'s birthday today!`
                : `${birthdayDays} days to ${partnerName}'s birthday`
          }
        />
        {partnerMember && (
          <IconTileRow
            icon="📔"
            label={`${partnerName}'s preferences`}
            value=""
            onPress={() =>
              router.push({ pathname: '/preferences', params: { about: partnerMember.user_id } })
            }
          />
        )}
        {meMember && (
          <IconTileRow
            icon="📔"
            label="Your preferences"
            value=""
            onPress={() =>
              router.push({ pathname: '/preferences', params: { about: meMember.user_id } })
            }
          />
        )}
      </View>

      {partner && (
        <PartnerCard
          partner={partner}
          wishCount={wishCount}
          visible={showPartnerCard}
          onClose={() => setShowPartnerCard(false)}
        />
      )}

      <Celebration
        visible={!!uncelebrated}
        title={uncelebrated ? badgeLabel(uncelebrated.badge_key) : ''}
        message={`Day ${dayCount ?? ''} of your story — here's to the next milestone.`}
        onClose={() => uncelebrated && markSeen.mutate(uncelebrated)}
      />

      {!!milestones.data?.length && (
        <Card>
          <SectionLabel>Milestones</SectionLabel>
          {milestones.data.map((milestone) => (
            <View key={milestone.id} style={styles.badgeRow}>
              <Text style={styles.badgeIcon}>🏅</Text>
              <View>
                <Text style={styles.badgeLabel}>{badgeLabel(milestone.badge_key)}</Text>
                <Text style={styles.badgeDate}>
                  {new Date(milestone.awarded_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

/** The inviter's home while the second seat is empty: code, share, and seeds. */
function SoloZone({ couple, me }: { couple: Couple; me?: Profile }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const queryClient = useQueryClient();
  const invite = useOpenInvite(true);
  const createInvite = useCreateInvite();
  const [devBusy, setDevBusy] = useState(false);

  const shareInvite = (code: string) => {
    Share.share({
      message:
        `Join me on Lovers Note — a private space just for the two of us. ` +
        `My invite code: ${code}`,
    });
  };

  const simulatePartner = async (code: string) => {
    setDevBusy(true);
    try {
      const creds = await createTestPartnerAndClaim(code);
      await queryClient.invalidateQueries({ queryKey: ['couple'] });
      Alert.alert('Test partner joined 🎉', `Sign in as them later:\n${creds.email}\n${creds.password}`);
    } catch (e) {
      Alert.alert('Dev pairing failed', e instanceof Error ? e.message : String(e));
    } finally {
      setDevBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.soloWrap}>
        <Text style={styles.soloAmp}>&</Text>
        <Avatar url={me?.avatar_url} name={me?.display_name} size={56} />
        <Text style={styles.soloTitle}>Your space is ready</Text>
        <Text style={styles.soloBody}>
          Share your code with your person — everything you add while you wait will be here when
          they join.
        </Text>
        {invite.data ? (
          <>
            <Text style={styles.soloCode}>{invite.data.code}</Text>
            <View style={styles.soloActions}>
              <Button title="Share code" onPress={() => shareInvite(invite.data!.code)} />
              {__DEV__ && (
                <Button
                  title={devBusy ? 'Joining…' : 'Simulate partner joining (dev)'}
                  variant="text"
                  onPress={() => simulatePartner(invite.data!.code)}
                  disabled={devBusy}
                />
              )}
            </View>
          </>
        ) : (
          <View style={styles.soloActions}>
            <Button
              title="Create a new code"
              onPress={() => createInvite.mutate(couple.mode)}
              loading={createInvite.isPending}
            />
          </View>
        )}
      </View>

      <Card>
        <SectionLabel>While you wait</SectionLabel>
        <Text style={styles.noteLine}>📍  Add places you want to take them</Text>
        <Text style={styles.noteLine}>✅  Start your shared to-do list</Text>
        <Text style={styles.noteLine}>📷  Drop the first photo in Moments</Text>
      </Card>
    </Screen>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    bodyText: {
      ...typeScale.caption,
      fontSize: 13.5,
      color: palette.ink2,
      lineHeight: 20,
    },

    // ── greeting row ────────────────────────────────────────────────
    greet: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md - 3,
      paddingTop: space.sm,
    },
    avatarRow: {
      flexDirection: 'row',
    },
    avatarOverlap: {
      marginLeft: -12,
    },
    greetWho: {
      flex: 1,
      minWidth: 0,
    },
    greetHi: {
      ...typeScale.caption,
      color: palette.muted,
    },
    greetNames: {
      ...typeScale.heading,
      color: palette.ink,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: radius.sm + 2,
      backgroundColor: palette.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // ── hero: plain bold type on white, no card, no gradient ────────
    hero: {
      paddingTop: space.sm,
      paddingBottom: space.xs,
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.md,
    },
    heroLeft: {
      flex: 1,
      minWidth: 0,
    },
    badgesCol: {
      alignItems: 'flex-end',
      gap: space.xs + 1,
      paddingTop: space.xs,
      maxWidth: 150,
    },
    badgeChip: {
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.pill,
      paddingHorizontal: space.sm + 2,
      paddingVertical: space.xs + 1,
    },
    flameChip: {
      backgroundColor: palette.warmTint,
    },
    badgeChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: palette.ink,
    },
    badgesEmpty: {
      ...typeScale.caption,
      fontSize: 11,
      color: palette.muted,
    },
    targetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
    },
    targetInput: {
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.sm,
      paddingHorizontal: space.md - 2,
      paddingVertical: space.xs + 2,
      minWidth: 76,
      fontSize: 14,
      fontWeight: '600',
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    heroLabel: {
      ...typeScale.caption,
      fontSize: 13,
      color: palette.muted,
    },
    heroCount: {
      fontSize: 44,
      fontWeight: '800',
      letterSpacing: -1.6,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    heroUnit: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.4,
      color: palette.muted,
    },
    heroSince: {
      ...typeScale.caption,
      fontSize: 12.5,
      color: palette.muted,
      marginTop: 1,
    },
    heroPrompt: {
      fontSize: 26,
      fontWeight: '800',
      letterSpacing: -0.8,
      color: palette.ink,
      marginTop: 2,
    },
    heroDateBtn: {
      alignSelf: 'flex-start',
      marginTop: space.md - 2,
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.pill,
      paddingHorizontal: space.md + 2,
      minHeight: 44,
      justifyContent: 'center',
    },
    heroDateBtnLabel: {
      ...typeScale.label,
      color: palette.ink,
    },
    meterWrap: {
      marginTop: space.md + 2,
      gap: space.xs + 2,
    },
    meter: {
      height: 4,
      borderRadius: radius.pill,
      backgroundColor: palette.surfaceSunken,
      overflow: 'hidden',
    },
    meterFill: {
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: palette.accent,
    },
    meterFoot: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    meterText: {
      ...typeScale.caption,
      fontSize: 11.5,
      color: palette.muted,
    },
    bgPhoto: {
      width: '100%',
      height: 150,
      borderRadius: radius.card,
      backgroundColor: palette.surfaceSunken,
    },

    // ── stats ───────────────────────────────────────────────────────
    statsRow: {
      flexDirection: 'row',
      gap: space.sm + 1,
    },
    stat: {
      flex: 1,
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.control,
      paddingVertical: space.md - 1,
      paddingHorizontal: space.md,
    },
    statNum: {
      fontSize: 19,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    statLabel: {
      ...typeScale.caption,
      fontSize: 10.5,
      color: palette.muted,
      marginTop: 1,
    },

    // ── cards ───────────────────────────────────────────────────────
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    streak: {
      fontSize: 11.5,
      fontWeight: '700',
      color: palette.warm,
      backgroundColor: palette.warmTint,
      paddingHorizontal: space.sm + 1,
      paddingVertical: 3,
      borderRadius: radius.pill,
      overflow: 'hidden',
    },
    dailyPrompt: {
      ...typeScale.heading,
      color: palette.ink,
      lineHeight: 24,
    },
    dailyHint: {
      ...typeScale.caption,
      fontWeight: '600',
      color: palette.accent,
    },
    noteLine: {
      ...typeScale.caption,
      fontSize: 13.5,
      color: palette.ink2,
      lineHeight: 20,
    },
    noteAuthor: {
      fontWeight: '700',
      color: palette.ink,
    },
    noteEmpty: {
      ...typeScale.caption,
      fontSize: 13,
      color: palette.muted,
    },
    tileGroup: {
      gap: space.sm,
    },

    // ── on this day ─────────────────────────────────────────────────
    otdRow: {
      flexDirection: 'row',
      gap: space.sm - 2,
    },
    otdPhoto: {
      flex: 1,
      maxWidth: '32.5%',
      aspectRatio: 1,
      borderRadius: radius.sm,
      backgroundColor: palette.surfaceSunken,
    },
    otdCaption: {
      ...typeScale.caption,
      color: palette.muted,
    },

    // ── milestones ──────────────────────────────────────────────────
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md - 1,
    },
    badgeIcon: {
      fontSize: 22,
    },
    badgeLabel: {
      ...typeScale.label,
      color: palette.ink,
    },
    badgeDate: {
      ...typeScale.caption,
      fontSize: 11.5,
      color: palette.muted,
    },

    // ── solo space ──────────────────────────────────────────────────
    soloWrap: {
      alignItems: 'center',
      paddingTop: space.xl,
      paddingBottom: space.sm,
      gap: space.sm,
    },
    soloAmp: {
      fontFamily: serif.italic,
      fontSize: 68,
      lineHeight: 74,
      color: palette.accent,
    },
    soloTitle: {
      ...typeScale.title,
      color: palette.ink,
      marginTop: space.xs,
    },
    soloBody: {
      ...typeScale.caption,
      fontSize: 13.5,
      color: palette.muted,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 280,
    },
    soloCode: {
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: 8,
      color: palette.ink,
      marginTop: space.sm,
    },
    soloActions: {
      alignSelf: 'stretch',
      gap: space.sm,
      marginTop: space.md - 3,
    },
  });

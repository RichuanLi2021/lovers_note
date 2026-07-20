import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ImageBackground, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { PhotoIcon } from '@/components/icons';
import { PairPrompt } from '@/components/pair-prompt';
import { PartnerCard } from '@/components/partner-card';
import { Button, Screen, SectionLabel } from '@/components/ui';
import { palette, serif } from '@/constants/palette';
import { useCouple, useMilestones, useSetAnniversary, useSetZoneBackground } from '@/hooks/use-couple';
import { usePlaces } from '@/hooks/use-places';
import { usePostStatus, useStatuses } from '@/hooks/use-status';
import { useAuth } from '@/lib/auth';
import type { Couple } from '@/lib/types';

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

function badgeLabel(badgeKey: string): string {
  const match = badgeKey.match(/^days_(\d+)$/);
  return match ? `${match[1]} days together` : badgeKey;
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
  const milestones = useMilestones(couple.id);
  const places = usePlaces(couple.id);
  const setAnniversary = useSetAnniversary();
  const setBackground = useSetZoneBackground(couple.id);
  const statuses = useStatuses(couple.id);
  const postStatus = usePostStatus(couple.id);

  const [showAnnivCalendar, setShowAnnivCalendar] = useState(false);
  const [annivDraft, setAnnivDraft] = useState<Date | null>(null);
  const [statusInput, setStatusInput] = useState('');
  const [showPartnerCard, setShowPartnerCard] = useState(false);

  const meMember = couple.couple_members.find((m) => m.user_id === userId);
  const partnerMember = couple.couple_members.find((m) => m.user_id !== userId);
  const me = meMember?.users;
  const partner = partnerMember?.users;
  const partnerName = partner?.display_name ?? 'your person';
  const isLovers = couple.mode === 'lovers';

  const dayCount = isLovers
    ? couple.anniversary
      ? daysSince(couple.anniversary)
      : null
    : daysSince(couple.started_at);

  const nextMilestone = dayCount ? MILESTONE_DAYS.find((d) => d > dayCount) : undefined;
  const prevMilestone = dayCount
    ? ([...MILESTONE_DAYS].reverse().find((d) => d <= dayCount) ?? 0)
    : 0;
  const milestoneProgress =
    dayCount && nextMilestone ? (dayCount - prevMilestone) / (nextMilestone - prevMilestone) : 0;

  const lastChapterEnds = couple.last_chapter_at
    ? new Date(new Date(couple.last_chapter_at).getTime() + couple.cooldown_days * 86_400_000)
    : null;

  const partnerStatus = statuses.data?.find((s) => s.author_id !== userId);
  const myStatus = statuses.data?.find((s) => s.author_id === userId);

  const wishCount =
    places.data?.filter((e) => e.status === 'want_to_go' || e.status === 'pending').length ?? 0;
  const birthdayDays = partner?.birthday ? daysToBirthday(partner.birthday) : null;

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

  const hero = (
    <View style={styles.heroContent}>
      <Pressable
        onPress={() => setBackground.mutate()}
        hitSlop={10}
        style={styles.bgButton}
        accessibilityLabel="Change background photo">
        <PhotoIcon
          size={18}
          color={couple.background_url ? '#FFFFFF' : palette.muted}
          strokeWidth={1.5}
        />
      </Pressable>

      <View style={styles.avatarRow}>
        <Avatar url={me?.avatar_url} name={me?.display_name} size={44} />
        <Pressable
          onPress={() => setShowPartnerCard(true)}
          style={styles.avatarOverlap}
          accessibilityLabel={`About ${partnerName}`}>
          <Avatar url={partner?.avatar_url} name={partner?.display_name} size={44} />
        </Pressable>
      </View>

      <Text style={styles.names}>
        {me?.display_name ?? 'You'} <Text style={styles.namesAmp}>&</Text> {partnerName}
      </Text>

      <View style={styles.countWrap}>
        {!couple.background_url && <Text style={styles.watermark}>&</Text>}
        {dayCount !== null ? (
          <>
            <Text style={styles.count}>{dayCount}</Text>
            <Text style={styles.countCaption}>{isLovers ? 'DAYS TOGETHER' : 'DAYS TALKING'}</Text>
            {couple.anniversary && <Text style={styles.countSince}>since {couple.anniversary}</Text>}
          </>
        ) : (
          <View style={styles.anniversarySetter}>
            <Text style={styles.setterHeading}>When did your story begin?</Text>
            <Pressable onPress={() => setShowAnnivCalendar((v) => !v)} style={styles.setterRow}>
              <Text style={[styles.setterValue, !annivDraft && styles.setterPlaceholder]}>
                {annivDraft
                  ? annivDraft.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : 'Pick your anniversary'}
              </Text>
              <Text style={styles.setterHint}>{showAnnivCalendar ? 'close' : 'change'}</Text>
            </Pressable>
            {showAnnivCalendar && (
              <DateTimePicker
                value={annivDraft ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                maximumDate={new Date()}
                onChange={onAnnivChange}
                accentColor={palette.cherry}
              />
            )}
            <Button
              title="Start counting"
              onPress={() => annivDraft && setAnniversary.mutate(toISODate(annivDraft))}
              loading={setAnniversary.isPending}
              disabled={!annivDraft}
            />
          </View>
        )}
      </View>
    </View>
  );

  return (
    <Screen>
      {couple.status === 'last_chapter' && (
        <View style={styles.lastChapter}>
          <Text style={styles.lastChapterTitle}>Last Chapter</Text>
          <Text style={styles.lastChapterBody}>
            {couple.disconnect_initiator === userId
              ? `You began your Last Chapter. Your story closes on ${lastChapterEnds?.toLocaleDateString()}. You can change your mind in the Me tab.`
              : `${partnerName} began your Last Chapter. It takes effect on ${lastChapterEnds?.toLocaleDateString()}.`}
          </Text>
        </View>
      )}

      {couple.background_url ? (
        <ImageBackground
          source={{ uri: couple.background_url }}
          style={styles.heroBg}
          imageStyle={styles.heroBgImage}>
          <View style={styles.heroOverlay} />
          {hero}
        </ImageBackground>
      ) : (
        hero
      )}

      <View style={styles.block}>
        <SectionLabel>While apart</SectionLabel>
        {partnerStatus ? (
          <Text style={styles.noteLine}>
            <Text style={styles.noteAuthor}>{partnerName}</Text> — {partnerStatus.body}
          </Text>
        ) : (
          <Text style={styles.noteEmpty}>{partnerName} hasn't left a note today.</Text>
        )}
        {myStatus && (
          <Text style={styles.noteLine}>
            <Text style={styles.noteAuthor}>You</Text> — {myStatus.body}
          </Text>
        )}
        <View style={styles.noteRow}>
          <TextInput
            value={statusInput}
            onChangeText={setStatusInput}
            placeholder="Leave a note (lasts 24h)…"
            placeholderTextColor={palette.muted}
            style={styles.noteInput}
            maxLength={140}
            onSubmitEditing={sendStatus}
            returnKeyType="send"
          />
          {statusInput.trim().length > 0 && (
            <Text onPress={sendStatus} style={styles.notePost}>
              {postStatus.isPending ? '…' : 'Post'}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.block}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryIcon}>🎂</Text>
          <Text style={styles.summaryText}>
            {birthdayDays === null
              ? `${partnerName} hasn't set their birthday yet (Me tab)`
              : birthdayDays === 0
                ? `It's ${partnerName}'s birthday today!`
                : `${birthdayDays} days to ${partnerName}'s birthday`}
          </Text>
        </View>
        {partnerMember && (
          <Pressable
            style={styles.summaryRow}
            onPress={() =>
              router.push({ pathname: '/preferences', params: { about: partnerMember.user_id } })
            }>
            <Text style={styles.summaryIcon}>📔</Text>
            <Text style={styles.summaryText}>{partnerName}'s preferences ›</Text>
          </Pressable>
        )}
        {meMember && (
          <Pressable
            style={styles.summaryRow}
            onPress={() =>
              router.push({ pathname: '/preferences', params: { about: meMember.user_id } })
            }>
            <Text style={styles.summaryIcon}>📔</Text>
            <Text style={styles.summaryText}>Your preferences ›</Text>
          </Pressable>
        )}
      </View>

      {dayCount !== null && nextMilestone && (
        <View style={styles.block}>
          <View style={styles.milestoneRow}>
            <Text style={styles.milestoneText}>Next milestone · Day {nextMilestone}</Text>
            <Text style={styles.milestoneText}>{nextMilestone - dayCount} days</Text>
          </View>
          <View style={styles.meter}>
            <View style={[styles.meterFill, { width: `${Math.round(milestoneProgress * 100)}%` }]} />
          </View>
        </View>
      )}

      {partner && (
        <PartnerCard
          partner={partner}
          wishCount={wishCount}
          visible={showPartnerCard}
          onClose={() => setShowPartnerCard(false)}
        />
      )}

      {!!milestones.data?.length && (
        <View style={styles.block}>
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
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroBg: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 6,
  },
  heroBgImage: {
    borderRadius: 20,
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.84)',
  },
  heroContent: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  bgButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 2,
    opacity: 0.8,
  },
  avatarRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  avatarOverlap: {
    marginLeft: -10,
  },
  names: {
    fontFamily: serif.medium,
    fontSize: 21,
    color: palette.ink,
    textAlign: 'center',
    marginTop: 10,
  },
  namesAmp: {
    fontFamily: serif.italic,
    color: palette.cherry,
  },
  countWrap: {
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: 14,
    paddingVertical: 8,
  },
  watermark: {
    position: 'absolute',
    top: -50,
    fontFamily: serif.italic,
    fontSize: 200,
    lineHeight: 220,
    color: palette.blush,
  },
  count: {
    fontFamily: serif.medium,
    fontSize: 92,
    lineHeight: 100,
    color: palette.ink,
    fontVariant: ['tabular-nums'],
  },
  countCaption: {
    marginTop: 4,
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 2.2,
    color: palette.muted,
  },
  countSince: {
    marginTop: 5,
    fontSize: 12.5,
    color: palette.muted,
  },
  anniversarySetter: {
    alignSelf: 'stretch',
    gap: 10,
  },
  setterHeading: {
    fontSize: 16,
    fontWeight: '600',
    color: palette.ink,
    textAlign: 'center',
  },
  setterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 10,
  },
  setterValue: {
    fontSize: 16,
    color: palette.ink,
  },
  setterPlaceholder: {
    color: palette.muted,
  },
  setterHint: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.cherry,
  },
  block: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    marginTop: 18,
    paddingTop: 13,
    gap: 9,
  },
  lastChapter: {
    backgroundColor: palette.blush,
    borderRadius: 18,
    padding: 18,
    gap: 8,
    marginTop: 12,
  },
  lastChapterTitle: {
    fontFamily: serif.medium,
    fontSize: 17,
    color: palette.cherry,
  },
  lastChapterBody: {
    fontSize: 13.5,
    color: palette.ink,
    lineHeight: 19,
  },
  noteLine: {
    fontSize: 14,
    color: palette.ink,
    lineHeight: 20,
  },
  noteAuthor: {
    fontWeight: '600',
  },
  noteEmpty: {
    fontSize: 13.5,
    color: palette.muted,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    padding: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryIcon: {
    fontSize: 17,
  },
  summaryText: {
    fontSize: 14,
    color: palette.ink,
    flex: 1,
  },
  summaryStrong: {
    fontWeight: '700',
  },
  milestoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  milestoneText: {
    fontSize: 12.5,
    color: palette.muted,
  },
  meter: {
    height: 2,
    backgroundColor: palette.line,
    borderRadius: 1,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    backgroundColor: palette.cherry,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeIcon: {
    fontSize: 22,
  },
  badgeLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: palette.ink,
  },
  badgeDate: {
    fontSize: 12,
    color: palette.muted,
  },
});

import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Card, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { pickAvatar, uploadAvatarFromUri, type PickedImage } from '@/lib/avatar';
import { useThemedStyles } from '@/lib/theme';
import { supabase } from '@/lib/supabase';

export default function SignUp() {
  const styles = useThemedStyles(createStyles);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choosePhoto = async () => {
    try {
      const picked = await pickAvatar();
      if (picked) setPhoto(picked);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const submit = async () => {
    setError(null);
    setBusy(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim() } },
    });
    if (signUpError) {
      setBusy(false);
      setError(signUpError.message);
      return;
    }
    if (data.session && data.user && photo) {
      // Best-effort: the photo can always be set later in the Me tab.
      await uploadAvatarFromUri(data.user.id, photo).catch(() => {});
    }
    setBusy(false);
    if (!data.session) {
      // Email confirmation is enabled on the Supabase project.
      Alert.alert(
        'Confirm your email',
        'We sent you a confirmation link. Tap it, then sign in here.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    }
    // With confirmation disabled, a session exists and the route guards take over.
  };

  return (
    <Screen>
      <Title>Create your account</Title>
      <Subtitle>Then invite your person — the app is just for the two of you.</Subtitle>
      <Card>
        <Pressable onPress={choosePhoto} style={styles.avatarPick}>
          <Avatar url={photo?.uri} name={displayName || '?'} size={72} />
          <Text style={styles.avatarHint}>
            {photo ? 'Change photo' : 'Add a profile photo (optional)'}
          </Text>
        </Pressable>
        <Field
          label="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          placeholder="What your person calls you"
        />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="At least 8 characters"
        />
        <ErrorText>{error}</ErrorText>
        <Button
          title="Create account"
          onPress={submit}
          loading={busy}
          disabled={!displayName.trim() || !email.trim() || password.length < 8}
        />
      </Card>
      <Text style={styles.link} onPress={() => router.back()}>
        Already have an account? Sign in
      </Text>
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  avatarPick: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  avatarHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: palette.cherry,
  },
  link: {
    alignSelf: 'center',
    padding: 8,
    color: palette.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});

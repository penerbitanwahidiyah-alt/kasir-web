import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Notice } from '../components/ui';
import { useAuth } from '../lib/auth';
import { configError } from '../lib/supabase';
import { c, r } from '../lib/theme';

export default function Login() {
  const { signIn, profileError, session, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) { setError('Isi email dan kata sandi.'); return; }
    setBusy(true); setError(null);
    const err = await signIn(email, password);
    if (err) setError(err);
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Text style={s.brand}>Wahidiyah Store</Text>
        <Text style={s.sub}>Masuk untuk memulai kasir</Text>

        {configError && <Notice kind="warn">{configError}</Notice>}
        {error && <Notice>{error}</Notice>}
        {session && profileError && (
          <Notice>{profileError}</Notice>
        )}

        <Text style={s.label}>Email</Text>
        <TextInput testID="email" style={s.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" textContentType="username" autoComplete="email" placeholder="nama@toko.id" placeholderTextColor={c.muted} />

        <Text style={s.label}>Kata sandi</Text>
        <TextInput testID="password" style={s.input} value={password} onChangeText={setPassword} secureTextEntry
          textContentType="password" autoComplete="password" onSubmitEditing={submit} placeholder="••••••••" placeholderTextColor={c.muted} />

        <View style={{ height: 16 }} />
        <Button testID="login-btn" label="Masuk" onPress={submit} loading={busy} />
        {session && profileError && <Button label="Keluar" variant="ghost" onPress={signOut} style={{ marginTop: 8 }} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 24, flexGrow: 1 },
  brand: { fontSize: 28, fontWeight: '800', color: c.brand },
  sub: { color: c.muted, marginBottom: 24, marginTop: 4 },
  label: { color: c.ink, fontWeight: '600', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: r.md, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: c.ink },
});

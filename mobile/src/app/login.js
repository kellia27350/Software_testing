import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { colors, common } from '../theme';

export default function LoginScreen() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!loading && user) return <Redirect href="/(tabs)" />;

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={common.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBox}>
          <Text style={styles.brandIcon}>🎒</Text>
          <Text style={styles.brandTitle}>Campus Lost &amp; Found</Text>
          <Text style={styles.brandSubtitle}>
            Report lost items, return found items, and claim what is yours.
          </Text>
        </View>

        <View style={styles.formCard}>
          <Text style={common.label}>Email</Text>
          <TextInput
            style={common.input}
            value={email}
            onChangeText={setEmail}
            placeholder="student.test@example.com"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />

          <Text style={common.label}>Password</Text>
          <TextInput
            style={common.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor="#94A3B8"
            secureTextEntry
            autoCapitalize="none"
          />

          {error ? <Text style={common.error}>{error}</Text> : null}

          <Pressable
            style={[common.button, busy && common.buttonDisabled]}
            onPress={onSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={common.buttonText}>Log In</Text>
            )}
          </Pressable>

          <Pressable style={styles.linkRow} onPress={() => router.push('/register')}>
            <Text style={common.muted}>New student? </Text>
            <Text style={styles.link}>Create an account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  brandBox: { alignItems: 'center', marginBottom: 24 },
  brandIcon: { fontSize: 46, marginBottom: 8 },
  brandTitle: { fontSize: 26, fontWeight: '800', color: colors.primary },
  brandSubtitle: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});

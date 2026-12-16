import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { colors, common } from '../theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { user, loading, register } = useAuth();
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!loading && user) return <Redirect href="/(tabs)" />;

  const onSubmit = async () => {
    if (!name.trim() || !studentId.trim() || !email.trim() || !password) {
      setError('All fields are required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await register({
        name: name.trim(),
        studentId: studentId.trim(),
        email: email.trim(),
        password,
      });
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
      <ScrollView contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        <Text style={common.muted}>
          Use your campus details. Your email and student ID must be unique.
        </Text>

        <Text style={common.label}>Full name</Text>
        <TextInput
          style={common.input}
          value={name}
          onChangeText={setName}
          placeholder="Test Student"
          placeholderTextColor="#94A3B8"
        />

        <Text style={common.label}>Student ID</Text>
        <TextInput
          style={common.input}
          value={studentId}
          onChangeText={setStudentId}
          placeholder="TEST001"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
        />

        <Text style={common.label}>Email</Text>
        <TextInput
          style={common.input}
          value={email}
          onChangeText={setEmail}
          placeholder="student.test@example.com"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Text style={common.label}>Password</Text>
        <TextInput
          style={common.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Pass@2026"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          autoCapitalize="none"
        />
        <Text style={common.muted}>
          At least 8 characters with uppercase, lowercase, a number, and a special character.
        </Text>

        {error ? <Text style={common.error}>{error}</Text> : null}

        <Pressable
          style={[common.button, busy && common.buttonDisabled]}
          onPress={onSubmit}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={common.buttonText}>Create Account</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

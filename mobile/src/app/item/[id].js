import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { colors, common } from '../../theme';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { token, user } = useAuth();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);

  const loadItem = useCallback(async () => {
    try {
      setError('');
      const data = await apiRequest(`/api/items/${id}`, { token });
      setItem(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useFocusEffect(
    useCallback(() => {
      loadItem();
    }, [loadItem])
  );

  const isOwner = Boolean(item && user && item.userId === user.id);
  const isAdmin = Boolean(user && user.role === 'ADMIN');
  const canManage = isOwner || isAdmin;
  const isLost = item?.reportType === 'LOST';
  const isReturned = item?.status === 'RETURNED';
  const canClaim = Boolean(item && !isLost && !isReturned && user && !isOwner);

  const submitClaim = async () => {
    if (!explanation.trim()) {
      setError('Write a short explanation that proves the item is yours.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/items/${id}/claims`, {
        method: 'POST',
        token,
        body: { explanation: explanation.trim() },
      });
      setExplanation('');
      setMessage('Your claim was submitted. The finder will review it.');
      await loadItem();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const markReturned = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/items/${id}/status`, {
        method: 'PATCH',
        token,
        body: { status: 'RETURNED' },
      });
      setMessage('Item marked as returned. Claims are now closed.');
      await loadItem();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete report', 'This removes the report and its claims. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError('');
          try {
            await apiRequest(`/api/items/${id}`, { method: 'DELETE', token });
            router.replace('/(tabs)');
          } catch (err) {
            setError(err.message);
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={common.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!item) {
    return (
      <View style={common.center}>
        <Text style={styles.emptyTitle}>Report not available</Text>
        <Text style={[common.muted, { textAlign: 'center', marginTop: 6 }]}>
          {error || 'This report may have been removed.'}
        </Text>
        <Pressable style={[common.secondaryButton, { alignSelf: 'stretch' }]} onPress={() => router.replace('/(tabs)')}>
          <Text style={common.secondaryButtonText}>Back to reports</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={common.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        {item.photo ? <Image source={{ uri: item.photo }} style={styles.photo} /> : null}

        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: isLost ? colors.lostBg : colors.foundBg }]}>
            <Text style={[styles.badgeText, { color: isLost ? colors.lost : colors.found }]}>
              {item.reportType}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              { backgroundColor: isReturned ? colors.returnedBg : colors.okBg },
            ]}
          >
            <Text style={[styles.badgeText, { color: isReturned ? colors.returned : colors.ok }]}>
              {item.status}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{item.itemName}</Text>
        <Text style={styles.subtitle}>
          {item.category} · {item.location}
        </Text>

        {message ? <Text style={common.success}>{message}</Text> : null}
        {error ? <Text style={common.error}>{error}</Text> : null}

        <View style={[common.card, { marginTop: 14 }]}>
          <Text style={styles.fieldLabel}>Description</Text>
          <Text style={styles.fieldValue}>{item.description}</Text>
          <Text style={styles.fieldLabel}>Report date</Text>
          <Text style={styles.fieldValue}>{item.reportDate}</Text>
          <Text style={styles.fieldLabel}>Location</Text>
          <Text style={styles.fieldValue}>{item.location}</Text>
          <Text style={styles.fieldLabel}>Reported by</Text>
          <Text style={styles.fieldValue}>
            {item.reportedBy || 'Student'}
            {isOwner ? ' (you)' : ''}
          </Text>
        </View>

        {/* Claim form for students who found someone else's FOUND item */}
        {canClaim ? (
          <View style={common.card}>
            <Text style={styles.sectionTitle}>Is this yours?</Text>
            <Text style={[common.muted, { marginBottom: 8 }]}>
              Explain why the item belongs to you. The finder or an administrator will review your
              claim before handover.
            </Text>
            <TextInput
              style={[common.input, common.inputMultiline]}
              value={explanation}
              onChangeText={setExplanation}
              placeholder="Example: It has my initials on the back."
              placeholderTextColor="#94A3B8"
              multiline
            />
            <Pressable
              style={[common.button, busy && common.buttonDisabled]}
              onPress={submitClaim}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={common.buttonText}>Submit Claim</Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {isLost && !canManage ? (
          <Text style={[common.muted, { marginTop: 10 }]}>
            This is a LOST report, so ownership claims are not available. The owner can be contacted
            through their report details.
          </Text>
        ) : null}

        {!isLost && isReturned && !canManage ? (
          <Text style={[common.muted, { marginTop: 10 }]}>
            This item was already marked as returned. Claims are closed.
          </Text>
        ) : null}

        {canManage ? (
          <View style={{ marginTop: 6 }}>
            {!isReturned ? (
              <Pressable
                style={[common.button, busy && common.buttonDisabled]}
                onPress={markReturned}
                disabled={busy}
              >
                <Text style={common.buttonText}>Mark as Returned</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={[common.dangerButton, busy && common.buttonDisabled]}
              onPress={confirmDelete}
              disabled={busy}
            >
              <Text style={common.dangerButtonText}>Delete Report</Text>
            </Pressable>
          </View>
        ) : null}

        {canManage ? (
          <View style={{ marginTop: 18 }}>
            <Text style={styles.sectionTitle}>
              Ownership claims ({Array.isArray(item.claims) ? item.claims.length : 0})
            </Text>
            {!Array.isArray(item.claims) || item.claims.length === 0 ? (
              <Text style={common.muted}>No student has claimed this item yet.</Text>
            ) : (
              item.claims.map((claim) => (
                <View key={claim.id} style={common.card}>
                  <View style={styles.claimHeader}>
                    <Text style={styles.claimant}>{claim.claimantName || 'Student'}</Text>
                    <Text style={styles.claimStatus}>{claim.status}</Text>
                  </View>
                  {claim.claimantEmail ? (
                    <Text style={common.muted}>{claim.claimantEmail}</Text>
                  ) : null}
                  <Text style={styles.claimText}>"{claim.explanation}"</Text>
                </View>
              ))
            )}
            <Text style={[common.muted, { marginTop: 6 }]}>
              Meet the claimant in person, confirm ownership, then mark the item as returned.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 220, borderRadius: 12, marginBottom: 12, backgroundColor: colors.border },
  badgeRow: { flexDirection: 'row', marginBottom: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginRight: 8 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.primary, fontWeight: '600', marginTop: 4 },
  fieldLabel: { fontSize: 12, color: colors.muted, fontWeight: '700', marginTop: 8 },
  fieldValue: { fontSize: 15, color: colors.text, marginTop: 2, lineHeight: 21 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 8 },
  claimHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  claimant: { fontSize: 15, fontWeight: '700', color: colors.text },
  claimStatus: { fontSize: 11, fontWeight: '800', color: colors.found },
  claimText: { fontSize: 14, color: colors.text, marginTop: 8, lineHeight: 20 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
});

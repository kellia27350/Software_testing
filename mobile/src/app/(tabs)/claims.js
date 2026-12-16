import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { colors, common } from '../../theme';

export default function ClaimsScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadClaims = useCallback(async () => {
    try {
      setError('');
      const data = await apiRequest('/api/claims/mine', { token });
      setClaims(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      loadClaims();
    }, [loadClaims])
  );

  if (loading) {
    return (
      <View style={common.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={common.screen}>
      <FlatList
        data={claims}
        keyExtractor={(claim) => String(claim.id)}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadClaims();
            }}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>My ownership claims</Text>
            <Text style={[common.muted, { marginBottom: 12 }]}>
              Track the claims you sent for found items.
            </Text>
            {error ? <Text style={common.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No claims yet</Text>
            <Text style={[common.muted, { textAlign: 'center' }]}>
              Open a FOUND report and submit an ownership explanation to claim your item.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={common.card} onPress={() => router.push(`/item/${item.itemId}`)}>
            <View style={styles.row}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor:
                      item.status === 'ACTIVE'
                        ? colors.foundBg
                        : item.status === 'APPROVED'
                          ? colors.okBg
                          : colors.dangerBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color:
                        item.status === 'ACTIVE'
                          ? colors.found
                          : item.status === 'APPROVED'
                            ? colors.ok
                            : colors.danger,
                    },
                  ]}
                >
                  {item.status}
                </Text>
              </View>
              <View style={{ flex: 1 }} />
              <Text style={common.muted}>Item #{item.itemId}</Text>
            </View>
            <Text style={styles.itemName}>{item.itemName || `Item #${item.itemId}`}</Text>
            <Text style={styles.explanation}>"{item.explanation}"</Text>
            <Text style={styles.hint}>Tap to view the report</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  itemName: { fontSize: 16, fontWeight: '700', color: colors.text },
  explanation: { fontSize: 14, color: colors.text, marginTop: 6, lineHeight: 20 },
  hint: { fontSize: 12, color: colors.primary, fontWeight: '600', marginTop: 8 },
  emptyBox: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 6 },
});

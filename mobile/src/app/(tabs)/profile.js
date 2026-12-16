import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { colors, common } from '../../theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { token, user, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    setError('');
    try {
      const data = await apiRequest('/api/admin/users', { token });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingUsers(false);
      setRefreshing(false);
    }
  }, [isAdmin, token]);

  useFocusEffect(
    useCallback(() => {
      loadUsers();
    }, [loadUsers])
  );

  const onLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ScrollView
      style={common.screen}
      contentContainerStyle={common.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadUsers();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{user?.name ? user.name.charAt(0).toUpperCase() : '?'}</Text>
      </View>
      <Text style={styles.name}>{user?.name}</Text>
      <View style={[styles.roleBadge, isAdmin && styles.adminBadge]}>
        <Text style={[styles.roleText, isAdmin && { color: colors.returned }]}>{user?.role}</Text>
      </View>

      <View style={[common.card, { marginTop: 18 }]}>
        <Text style={styles.fieldLabel}>Email</Text>
        <Text style={styles.fieldValue}>{user?.email}</Text>
        <Text style={styles.fieldLabel}>Student ID</Text>
        <Text style={styles.fieldValue}>{user?.studentId}</Text>
      </View>

      {isAdmin ? (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.sectionTitle}>Registered users ({users.length})</Text>
          {loadingUsers ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 14 }} />
          ) : null}
          {error ? <Text style={common.error}>{error}</Text> : null}
          {users.map((item) => (
            <View key={item.id} style={common.card}>
              <View style={styles.userRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={common.muted}>{item.email}</Text>
                  <Text style={[common.muted, { fontSize: 12, marginTop: 2 }]}>
                    {item.studentId}
                  </Text>
                </View>
                <Text style={styles.userRole}>{item.role}</Text>
              </View>
            </View>
          ))}
          {!loadingUsers && users.length === 0 && !error ? (
            <Text style={common.muted}>No users found.</Text>
          ) : null}
          <Text style={[common.muted, { marginTop: 6 }]}>
            As an administrator you can delete any report or mark any item as returned from its
            details screen.
          </Text>
        </View>
      ) : (
        <Text style={[common.muted, { marginTop: 14 }]}>
          You can edit or delete your own reports and mark them as returned from the report details
          screen.
        </Text>
      )}

      <Pressable style={common.dangerButton} onPress={onLogout}>
        <Text style={common.dangerButtonText}>Log Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignSelf: 'center',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  avatarText: { color: colors.white, fontSize: 30, fontWeight: '800' },
  name: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 10 },
  roleBadge: {
    alignSelf: 'center',
    backgroundColor: colors.foundBg,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 6,
  },
  adminBadge: { backgroundColor: colors.returnedBg },
  roleText: { fontSize: 11, fontWeight: '800', color: colors.found, letterSpacing: 0.5 },
  fieldLabel: { fontSize: 12, color: colors.muted, fontWeight: '700', marginTop: 6 },
  fieldValue: { fontSize: 15, color: colors.text, marginTop: 2, marginBottom: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 10 },
  userRow: { flexDirection: 'row', alignItems: 'center' },
  userName: { fontSize: 15, fontWeight: '700', color: colors.text },
  userRole: { fontSize: 11, fontWeight: '800', color: colors.primary },
});

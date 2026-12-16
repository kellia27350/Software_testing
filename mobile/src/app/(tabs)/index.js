import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import ItemCard from '../../components/ItemCard';
import { colors, common } from '../../theme';

const TYPE_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Lost', value: 'LOST' },
  { label: 'Found', value: 'FOUND' },
];

export default function BrowseScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    apiRequest('/api/categories', { token })
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]));
  }, [token]);

  const loadItems = useCallback(
    async (filters) => {
      const parts = [];
      if (filters.search) parts.push(`search=${encodeURIComponent(filters.search)}`);
      if (filters.type) parts.push(`type=${encodeURIComponent(filters.type)}`);
      if (filters.category) parts.push(`category=${encodeURIComponent(filters.category)}`);
      const query = parts.join('&');
      try {
        setError('');
        const data = await apiRequest(`/api/items${query ? `?${query}` : ''}`, { token });
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useFocusEffect(
    useCallback(() => {
      loadItems({ search, type, category });
    }, [loadItems, search, type, category])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadItems({ search, type, category });
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.hello}>Hello, {user?.name?.split(' ')[0] || 'Student'} 👋</Text>
      <Text style={styles.title}>Find what you lost. Return what you found.</Text>

      <TextInput
        style={[common.input, styles.searchInput]}
        value={searchInput}
        onChangeText={setSearchInput}
        placeholder="Search item name, description, or place"
        placeholderTextColor="#94A3B8"
        returnKeyType="search"
      />

      <Text style={styles.filterLabel}>Type</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {TYPE_OPTIONS.map((option) => {
          const active = type === option.value;
          return (
            <Pressable
              key={option.label}
              style={[common.chip, active && common.chipActive]}
              onPress={() => setType(option.value)}
            >
              <Text style={[common.chipText, active && common.chipTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.filterLabel}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Pressable
          style={[common.chip, category === '' && common.chipActive]}
          onPress={() => setCategory('')}
        >
          <Text style={[common.chipText, category === '' && common.chipTextActive]}>All</Text>
        </Pressable>
        {categories.map((cat) => {
          const active = category === cat.name;
          return (
            <Pressable
              key={cat.id}
              style={[common.chip, active && common.chipActive]}
              onPress={() => setCategory(active ? '' : cat.name)}
            >
              <Text style={[common.chipText, active && common.chipTextActive]}>{cat.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? <Text style={common.error}>{error}</Text> : null}
      <Text style={styles.count}>
        {items.length} report{items.length === 1 ? '' : 's'} found
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={common.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[common.muted, { marginTop: 10 }]}>Loading reports...</Text>
      </View>
    );
  }

  return (
    <View style={common.screen}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <ItemCard item={item} onPress={() => router.push(`/item/${item.id}`)} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No reports found</Text>
            <Text style={common.muted}>
              Try another keyword, or change the type and category filters.
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  header: { marginBottom: 6 },
  hello: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 4, marginBottom: 14 },
  searchInput: { marginBottom: 4 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 12, marginBottom: 8 },
  count: { fontSize: 13, color: colors.muted, marginTop: 8, marginBottom: 10, fontWeight: '600' },
  emptyBox: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 6 },
});

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export default function ItemCard({ item, onPress }) {
  const isLost = item.reportType === 'LOST';
  const isReturned = item.status === 'RETURNED';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: isLost ? colors.lostBg : colors.foundBg }]}>
          <Text style={[styles.badgeText, { color: isLost ? colors.lost : colors.found }]}>
            {item.reportType}
          </Text>
        </View>
        {isReturned ? (
          <View style={[styles.badge, { backgroundColor: colors.returnedBg }]}>
            <Text style={[styles.badgeText, { color: colors.returned }]}>RETURNED</Text>
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <Text style={styles.date}>{item.reportDate}</Text>
      </View>

      <Text style={styles.name} numberOfLines={1}>
        {item.itemName}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {item.category} · {item.location}
      </Text>
      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>
      {item.reportedBy ? <Text style={styles.reporter}>Reported by {item.reportedBy}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  pressed: { opacity: 0.85 },
  topRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, marginRight: 6 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  date: { fontSize: 12, color: colors.muted },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.primary, marginTop: 3, fontWeight: '600' },
  description: { fontSize: 13, color: colors.muted, marginTop: 5, lineHeight: 18 },
  reporter: { fontSize: 12, color: colors.muted, marginTop: 8 },
});

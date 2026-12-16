import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { colors, common } from '../../theme';

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function ReportScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [categories, setCategories] = useState([]);
  const [reportType, setReportType] = useState('FOUND');
  const [itemName, setItemName] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [reportDate, setReportDate] = useState(todayString());
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/categories', { token })
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]));
  }, [token]);

  const pickPhoto = async () => {
    setError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Photo permission is needed to attach an image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.4,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) setPhoto(`data:image/jpeg;base64,${asset.base64}`);
        else if (asset.uri) setPhoto(asset.uri);
      }
    } catch (err) {
      setError('Could not open the photo library.');
    }
  };

  const resetForm = () => {
    setReportType('FOUND');
    setItemName('');
    setCategoryId(null);
    setDescription('');
    setLocation('');
    setReportDate(todayString());
    setPhoto(null);
  };

  const onSubmit = async () => {
    if (!itemName.trim()) return setError('Item name is required.');
    if (!categoryId) return setError('Choose a category.');
    if (!description.trim()) return setError('Description is required.');
    if (!location.trim()) return setError('Location is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate.trim())) {
      return setError('Report date must use the format YYYY-MM-DD.');
    }

    setBusy(true);
    setError('');
    try {
      const created = await apiRequest('/api/items', {
        method: 'POST',
        token,
        body: {
          itemName: itemName.trim(),
          categoryId,
          description: description.trim(),
          location: location.trim(),
          reportDate: reportDate.trim(),
          reportType,
          photo,
        },
      });
      resetForm();
      router.push(`/item/${created.id}`);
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
        <Text style={common.label}>Report type</Text>
        <View style={styles.row}>
          {['FOUND', 'LOST'].map((type) => {
            const active = reportType === type;
            return (
              <Pressable
                key={type}
                style={[styles.typeButton, active && styles.typeButtonActive]}
                onPress={() => setReportType(type)}
              >
                <Text style={[styles.typeButtonText, active && styles.typeButtonTextActive]}>
                  {type === 'FOUND' ? "I found an item" : 'I lost an item'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={common.label}>Item name</Text>
        <TextInput
          style={common.input}
          value={itemName}
          onChangeText={setItemName}
          placeholder="Black wireless mouse"
          placeholderTextColor="#94A3B8"
        />

        <Text style={common.label}>Category</Text>
        <View style={styles.chipsWrap}>
          {categories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[common.chip, active && common.chipActive]}
                onPress={() => setCategoryId(cat.id)}
              >
                <Text style={[common.chipText, active && common.chipTextActive]}>{cat.name}</Text>
              </Pressable>
            );
          })}
        </View>
        {categories.length === 0 ? (
          <Text style={common.muted}>No categories loaded. Check the server connection.</Text>
        ) : null}

        <Text style={common.label}>Description</Text>
        <TextInput
          style={[common.input, common.inputMultiline]}
          value={description}
          onChangeText={setDescription}
          placeholder="Colour, brand, marks, or other details that help identify the item."
          placeholderTextColor="#94A3B8"
          multiline
        />

        <Text style={common.label}>Location</Text>
        <TextInput
          style={common.input}
          value={location}
          onChangeText={setLocation}
          placeholder="Library, Classroom B12, Cafeteria..."
          placeholderTextColor="#94A3B8"
        />

        <Text style={common.label}>Report date (YYYY-MM-DD)</Text>
        <TextInput
          style={common.input}
          value={reportDate}
          onChangeText={setReportDate}
          placeholder="2026-11-03"
          placeholderTextColor="#94A3B8"
        />

        <Text style={common.label}>Photo (optional)</Text>
        {photo ? <Image source={{ uri: photo }} style={styles.preview} /> : null}
        <View style={styles.row}>
          <Pressable style={[common.secondaryButton, styles.photoButton]} onPress={pickPhoto}>
            <Text style={common.secondaryButtonText}>
              {photo ? 'Change photo' : 'Choose photo'}
            </Text>
          </Pressable>
          {photo ? (
            <Pressable
              style={[common.secondaryButton, styles.photoButton, { marginLeft: 10 }]}
              onPress={() => setPhoto(null)}
            >
              <Text style={common.secondaryButtonText}>Remove</Text>
            </Pressable>
          ) : null}
        </View>

        {error ? <Text style={common.error}>{error}</Text> : null}

        <Pressable
          style={[common.button, busy && common.buttonDisabled]}
          onPress={onSubmit}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={common.buttonText}>Submit Report</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    marginRight: 8,
  },
  typeButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeButtonText: { fontSize: 14, fontWeight: '700', color: colors.text },
  typeButtonTextActive: { color: colors.white },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  preview: { width: '100%', height: 170, borderRadius: 10, marginBottom: 4, backgroundColor: colors.border },
  photoButton: { flex: 1, marginTop: 8 },
});

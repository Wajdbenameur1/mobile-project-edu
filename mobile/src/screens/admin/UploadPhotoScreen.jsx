// UploadPhotoScreen.jsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  TextInput, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api, { API_BASE_URL } from '../../services/api';

export default function UploadPhotoScreen({ route, navigation }) {
  const { student } = route.params;
  const queryClient = useQueryClient();

  const [photo, setPhoto] = useState(null);
  const [caption, setCaption] = useState('');

  // ─── Choisir une photo ─────────────────────────────────────
  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission refusée', 'Autorisez l\'accès à la caméra.');
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.8,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  // ─── Upload avec fetch (solution fiable pour FormData) ─────
  const mutation = useMutation({
    mutationFn: async () => {
      if (!photo) throw new Error('Veuillez sélectionner une photo.');

      const formData = new FormData();
      formData.append('photo', {
        uri: photo.uri,
        type: photo.mimeType || 'image/jpeg',
        name: `photo_${Date.now()}.jpg`,
      });
      formData.append('caption', caption.trim());

      const token = await AsyncStorage.getItem('token');

      const res = await fetch(`${API_BASE_URL}/api/photos/${student._id}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          // NE PAS mettre 'Content-Type' → fetch le gère automatiquement
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Erreur ${res.status}`);
      }

      return res.json();
    },

    onSuccess: () => {
      queryClient.invalidateQueries(['photos', student._id]);
      Toast.show({
        type: 'success',
        text1: '📸 Photo envoyée avec succès !',
        text2: `Visible uniquement par les parents de ${student.firstName}.`,
      });
      navigation.goBack();
    },

    onError: (err) => {
      Alert.alert('Erreur', err.message || 'Échec de l\'envoi de la photo.');
      console.error('Upload photo error:', err);
    },
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
      {/* Info élève */}
      <View style={styles.studentInfo}>
        <Text style={styles.studentLabel}>Élève concerné</Text>
        <Text style={styles.studentName}>{student.firstName} {student.lastName}</Text>
        <Text style={styles.privacyNote}>
          🔒 Cette photo sera visible uniquement par les parents de cet élève
        </Text>
      </View>

      {/* Zone de sélection photo */}
      {photo ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri: photo.uri }} style={styles.preview} />
          <TouchableOpacity style={styles.changeBtn} onPress={() => setPhoto(null)}>
            <Text style={styles.changeBtnText}>Changer la photo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.pickWrap}>
          <Text style={styles.pickIcon}>📷</Text>
          <Text style={styles.pickTitle}>Choisir une photo</Text>
          <View style={styles.pickButtons}>
            <TouchableOpacity style={styles.pickBtn} onPress={pickFromCamera}>
              <Text style={styles.pickBtnIcon}>📸</Text>
              <Text style={styles.pickBtnText}>Caméra</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.pickBtn, styles.pickBtnSecondary]} 
              onPress={pickFromLibrary}
            >
              <Text style={styles.pickBtnIcon}>🖼️</Text>
              <Text style={styles.pickBtnText}>Galerie</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Légende */}
      <Text style={styles.label}>Légende (optionnelle)</Text>
      <TextInput
        style={styles.input}
        value={caption}
        onChangeText={setCaption}
        placeholder="Ex: Activité peinture, sortie scolaire…"
        multiline
        numberOfLines={3}
        placeholderTextColor="#aaa"
      />

      {/* Bouton envoyer */}
      <TouchableOpacity
        style={[styles.sendBtn, (!photo || mutation.isPending) && styles.sendBtnDisabled]}
        onPress={() => mutation.mutate()}
        disabled={!photo || mutation.isPending}
      >
        {mutation.isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.sendBtnText}>Envoyer aux parents</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f8f7ff' },
  studentInfo:        { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 20, elevation: 2 },
  studentLabel:       { fontSize: 11, fontWeight: '600', color: '#888', textTransform: 'uppercase', marginBottom: 4 },
  studentName:        { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  privacyNote:        { fontSize: 13, color: '#666', backgroundColor: '#fff3cd', borderRadius: 8, padding: 8 },

  previewWrap:        { alignItems: 'center', marginBottom: 20 },
  preview:            { width: '100%', height: 260, borderRadius: 16, resizeMode: 'cover', marginBottom: 10 },
  changeBtn:          { backgroundColor: '#f0f0f0', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 8 },
  changeBtnText:      { color: '#555', fontWeight: '600' },

  pickWrap:           { backgroundColor: '#fff', borderRadius: 16, padding: 32, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#e0deff', borderStyle: 'dashed' },
  pickIcon:           { fontSize: 48, marginBottom: 10 },
  pickTitle:          { fontSize: 16, fontWeight: '600', color: '#555', marginBottom: 20 },
  pickButtons:        { flexDirection: 'row', gap: 14 },
  pickBtn:            { flex: 1, backgroundColor: '#6C63FF', borderRadius: 12, padding: 16, alignItems: 'center', gap: 6 },
  pickBtnSecondary:   { backgroundColor: '#e0deff' },
  pickBtnIcon:        { fontSize: 24 },
  pickBtnText:        { color: '#fff', fontWeight: '700', fontSize: 14 },

  label:              { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 8 },
  input:              { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 12, padding: 14, fontSize: 14, color: '#333', minHeight: 80, marginBottom: 24, textAlignVertical: 'top' },

  sendBtn:            { backgroundColor: '#6C63FF', borderRadius: 14, padding: 16, alignItems: 'center' },
  sendBtnDisabled:    { backgroundColor: '#c8c5f0' },
  sendBtnText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
});
import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api, { API_BASE_URL } from '../../services/api';

const SUBJECTS = ['Mathématiques', 'Français', 'Sciences', 'Histoire', 'Géographie', 'Anglais', 'Arts', 'Sport', 'Général'];
const CLASSES  = ['all', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'];

export default function UploadVideoScreen({ navigation }) {
  const queryClient = useQueryClient();

  const [video,      setVideo]      = useState(null);
  const [title,      setTitle]      = useState('');
  const [desc,       setDesc]       = useState('');
  const [subject,    setSubject]    = useState('Général');

  // Mode d'accès : 'classes' ou 'students'
  const [accessMode, setAccessMode] = useState('classes');
  const [classes,    setClasses]    = useState(['all']);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');

  // ─── Charger la liste des élèves ──────────────────────────
  const { data: studentsData, isLoading: studentsLoading, error: studentsError } = useQuery({
    queryKey: ['students-for-video'],
    queryFn: () => api.get('/students').then(r => r.data),
    enabled: accessMode === 'students',
  });

  // Extraction sécurisée de la liste des élèves
  const allStudents = useMemo(() => {
    if (!studentsData) return [];

    // Cas 1 : réponse directe = tableau
    if (Array.isArray(studentsData)) return studentsData;

    // Cas 2 : réponse = { students: [...] }
    if (Array.isArray(studentsData.students)) return studentsData.students;

    // Cas 3 : réponse = { data: [...] }
    if (Array.isArray(studentsData.data)) return studentsData.data;

    console.warn('Format de réponse /students inattendu :', studentsData);
    return [];
  }, [studentsData]);

  // Filtrer les élèves selon la recherche
  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return allStudents;

    const searchLower = studentSearch.toLowerCase();
    return allStudents.filter(s => {
      const fullName = `${s.firstName || ''} ${s.lastName || ''}`.toLowerCase();
      const studentClass = (s.class || '').toLowerCase();
      return fullName.includes(searchLower) || studentClass.includes(searchLower);
    });
  }, [allStudents, studentSearch]);

  // Grouper par classe
  const studentsByClass = useMemo(() => {
    return filteredStudents.reduce((acc, s) => {
      const cls = s.class || 'Autre';
      if (!acc[cls]) acc[cls] = [];
      acc[cls].push(s);
      return acc;
    }, {});
  }, [filteredStudents]);

  // Debug temporaire (à supprimer en production)
  useEffect(() => {
    if (studentsData && accessMode === 'students') {
      console.log('📊 Students response structure:', {
        isArray: Array.isArray(studentsData),
        hasStudents: !!studentsData.students,
        length: Array.isArray(studentsData) ? studentsData.length : studentsData.students?.length
      });
    }
  }, [studentsData, accessMode]);

  // ─── Sélection vidéo ──────────────────────────────────────
  const pickVideo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setVideo(result.assets[0]);
      }
    } catch (err) {
      Alert.alert('Erreur', "Impossible d'ouvrir la galerie vidéo.");
      console.error(err);
    }
  };

  // ─── Toggle classe ────────────────────────────────────────
  const toggleClass = (cls) => {
    if (cls === 'all') {
      setClasses(['all']);
      return;
    }
    setClasses(prev =>
      prev.includes(cls)
        ? prev.filter(c => c !== cls && c !== 'all')
        : [...prev.filter(c => c !== 'all'), cls]
    );
  };

  // ─── Toggle élève ─────────────────────────────────────────
  const toggleStudent = (id) => {
    setSelectedStudents(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  // ─── Toggle classe entière ────────────────────────────────
  const toggleClassStudents = (cls) => {
    const classIds = (studentsByClass[cls] || []).map(s => s._id);
    const allSelected = classIds.every(id => selectedStudents.includes(id));

    if (allSelected) {
      setSelectedStudents(prev => prev.filter(id => !classIds.includes(id)));
    } else {
      setSelectedStudents(prev => [...new Set([...prev, ...classIds])]);
    }
  };

  // ─── Upload ───────────────────────────────────────────────
  const mutation = useMutation({
    mutationFn: async () => {
      if (!video)        throw new Error('Sélectionnez une vidéo.');
      if (!title.trim()) throw new Error('Titre requis.');
      if (accessMode === 'students' && selectedStudents.length === 0)
        throw new Error('Sélectionnez au moins un élève.');

      const formData = new FormData();
      formData.append('video', {
        uri: video.uri,
        type: video.mimeType || 'video/mp4',
        name: `video_${Date.now()}.mp4`,
      });
      formData.append('title',       title.trim());
      formData.append('description', desc.trim());
      formData.append('subject',     subject);
      formData.append('accessMode',  accessMode);
      formData.append('duration',    String(Math.round((video.duration || 0) / 1000)));

      if (accessMode === 'classes') {
        formData.append('accessibleTo', JSON.stringify(classes));
      } else {
        formData.append('accessibleToStudents', JSON.stringify(selectedStudents));
      }

      const token = await AsyncStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/videos/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Erreur serveur ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['videos']);
      Toast.show({
        type: 'success',
        text1: '🎬 Vidéo publiée avec succès !',
        text2: 'Elle est maintenant visible pour les destinataires sélectionnés.'
      });
      navigation.goBack();
    },
    onError: (err) => {
      Alert.alert('Erreur', err.message || "Échec de l'upload de la vidéo.");
    },
  });

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">

      {/* Sélection fichier vidéo */}
      <TouchableOpacity style={styles.pickArea} onPress={pickVideo} activeOpacity={0.85}>
        {video ? (
          <View style={styles.videoSelected}>
            <Text style={styles.videoIcon}>🎬</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.videoName} numberOfLines={1}>
                {video.uri.split('/').pop()}
              </Text>
              <Text style={styles.videoDur}>
                {Math.round((video.duration || 0) / 1000)}s
              </Text>
            </View>
            <TouchableOpacity onPress={() => setVideo(null)}>
              <Text style={styles.removeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.pickIcon}>📹</Text>
            <Text style={styles.pickTitle}>Appuyer pour sélectionner une vidéo</Text>
            <Text style={styles.pickHint}>MP4, MOV · Max 500MB</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Détails */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Détails de la vidéo</Text>
        <Text style={styles.label}>Titre *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Ex: Leçon de multiplication"
          placeholderTextColor="#aaa"
        />
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          value={desc}
          onChangeText={setDesc}
          multiline
          placeholder="Résumé du contenu…"
          placeholderTextColor="#aaa"
        />
        <Text style={styles.label}>Matière</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {SUBJECTS.map(s => (
            <TouchableOpacity
              key={s}
              style={[styles.chip, subject === s && styles.chipActive]}
              onPress={() => setSubject(s)}
            >
              <Text style={[styles.chipText, subject === s && styles.chipTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Mode d'accès */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Qui peut voir cette vidéo ?</Text>

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeBtn, accessMode === 'classes' && styles.modeBtnActive]}
            onPress={() => setAccessMode('classes')}
          >
            <Text style={styles.modeIcon}>🏫</Text>
            <Text style={[styles.modeBtnText, accessMode === 'classes' && styles.modeBtnTextActive]}>Par classe</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, accessMode === 'students' && styles.modeBtnActive]}
            onPress={() => setAccessMode('students')}
          >
            <Text style={styles.modeIcon}>🎒</Text>
            <Text style={[styles.modeBtnText, accessMode === 'students' && styles.modeBtnTextActive]}>Élèves spécifiques</Text>
          </TouchableOpacity>
        </View>

        {/* Sélection par classe */}
        {accessMode === 'classes' && (
          <View style={styles.classesGrid}>
            {CLASSES.map(cls => (
              <TouchableOpacity
                key={cls}
                style={[styles.classBtn, classes.includes(cls) && styles.classBtnActive]}
                onPress={() => toggleClass(cls)}
              >
                <Text style={[styles.classBtnText, classes.includes(cls) && styles.classBtnTextActive]}>
                  {cls === 'all' ? '🌍 Toutes' : cls}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Sélection par élèves */}
        {accessMode === 'students' && (
          <View style={{ marginTop: 12 }}>
            <View style={styles.studentHeader}>
              <Text style={styles.studentCount}>
                {selectedStudents.length} élève{selectedStudents.length !== 1 ? 's' : ''} sélectionné{selectedStudents.length !== 1 ? 's' : ''}
              </Text>
              {selectedStudents.length > 0 && (
                <TouchableOpacity onPress={() => setSelectedStudents([])}>
                  <Text style={styles.clearBtn}>Tout désélectionner</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.searchWrap}>
              <Text style={{ fontSize: 14, marginRight: 6 }}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher un élève ou une classe…"
                placeholderTextColor="#bbb"
                value={studentSearch}
                onChangeText={setStudentSearch}
              />
            </View>

            {studentsLoading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color="#6C63FF" />
                <Text style={{ color: '#aaa', marginTop: 8, fontSize: 13 }}>Chargement des élèves…</Text>
              </View>
            ) : studentsError ? (
              <Text style={{ color: 'red', padding: 16 }}>Erreur lors du chargement des élèves.</Text>
            ) : allStudents.length === 0 ? (
              <View style={styles.loadingWrap}>
                <Text style={{ color: '#aaa', fontSize: 13 }}>Aucun élève disponible.</Text>
              </View>
            ) : (
              Object.keys(studentsByClass).sort().map(cls => {
                const classStudents = studentsByClass[cls];
                const allSelected = classStudents.every(s => selectedStudents.includes(s._id));

                return (
                  <View key={cls} style={styles.classGroup}>
                    <TouchableOpacity
                      style={styles.classGroupHeader}
                      onPress={() => toggleClassStudents(cls)}
                    >
                      <View style={[styles.classBulk, allSelected && styles.classBulkActive]}>
                        {allSelected && <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>✓</Text>}
                      </View>
                      <Text style={styles.classGroupTitle}>Classe {cls}</Text>
                      <Text style={styles.classGroupCount}>
                        {classStudents.filter(s => selectedStudents.includes(s._id)).length}/{classStudents.length}
                      </Text>
                    </TouchableOpacity>

                    {classStudents.map(student => {
                      const selected = selectedStudents.includes(student._id);
                      return (
                        <TouchableOpacity
                          key={student._id}
                          style={[styles.studentRow, selected && styles.studentRowSelected]}
                          onPress={() => toggleStudent(student._id)}
                          activeOpacity={0.8}
                        >
                          <View style={[styles.checkbox, selected && styles.checkboxChecked]}>
                            {selected && <Text style={styles.checkmark}>✓</Text>}
                          </View>
                          <View style={[styles.studentAvatar, selected && { backgroundColor: '#6C63FF' }]}>
                            <Text style={styles.studentAvatarText}>
                              {student.firstName?.charAt(0)?.toUpperCase() || '?'}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.studentName, selected && { color: '#6C63FF', fontWeight: '700' }]}>
                              {student.firstName} {student.lastName}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                );
              })
            )}
          </View>
        )}
      </View>

      {/* Bouton publier */}
      <TouchableOpacity
        style={[styles.uploadBtn, (!video || mutation.isPending) && styles.uploadBtnDisabled]}
        onPress={() => mutation.mutate()}
        disabled={!video || mutation.isPending}
      >
        {mutation.isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.uploadBtnText}>🚀 Publier la vidéo</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

// Styles (inchangés)
const styles = StyleSheet.create({
  container:            { flex: 1, backgroundColor: '#f8f7ff' },
  pickArea:             { borderWidth: 2, borderColor: '#e0deff', borderStyle: 'dashed', borderRadius: 16, margin: 14, padding: 32, alignItems: 'center', backgroundColor: '#fff' },
  pickIcon:             { fontSize: 48, marginBottom: 10 },
  pickTitle:            { fontSize: 15, fontWeight: '600', color: '#555', textAlign: 'center' },
  pickHint:             { fontSize: 12, color: '#aaa', marginTop: 6 },
  videoSelected:        { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
  videoIcon:            { fontSize: 30 },
  videoName:            { fontSize: 13, color: '#333', fontWeight: '600' },
  videoDur:             { fontSize: 12, color: '#888', marginTop: 2 },
  removeBtn:            { fontSize: 16, color: '#ff4d4d', fontWeight: '700', padding: 4 },

  section:              { backgroundColor: '#fff', margin: 14, marginTop: 0, borderRadius: 16, padding: 16, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6 },
  sectionTitle:         { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  label:                { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  input:                { borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#333', backgroundColor: '#fafafa' },

  chip:                 { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0', marginRight: 8, marginTop: 4 },
  chipActive:           { backgroundColor: '#6C63FF' },
  chipText:             { fontSize: 13, color: '#666' },
  chipTextActive:       { color: '#fff', fontWeight: '600' },

  modeRow:              { flexDirection: 'row', gap: 10, marginBottom: 16 },
  modeBtn:              { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#f0f0f0', borderWidth: 2, borderColor: 'transparent' },
  modeBtnActive:        { backgroundColor: '#f0eeff', borderColor: '#6C63FF' },
  modeIcon:             { fontSize: 18 },
  modeBtnText:          { fontSize: 13, fontWeight: '600', color: '#666' },
  modeBtnTextActive:    { color: '#6C63FF' },

  classesGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  classBtn:             { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: '#f0f0f0', minWidth: 70, alignItems: 'center' },
  classBtnActive:       { backgroundColor: '#6C63FF' },
  classBtnText:         { fontSize: 13, fontWeight: '600', color: '#555' },
  classBtnTextActive:   { color: '#fff' },

  studentHeader:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  studentCount:         { fontSize: 13, fontWeight: '700', color: '#1a1a2e' },
  clearBtn:             { fontSize: 12, color: '#6C63FF', fontWeight: '600' },

  searchWrap:           { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 14 },
  searchInput:          { flex: 1, fontSize: 13, color: '#333' },

  loadingWrap:          { alignItems: 'center', paddingVertical: 24 },

  classGroup:           { marginBottom: 12 },
  classGroupHeader:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderColor: '#f0f0f0', marginBottom: 6 },
  classBulk:            { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center' },
  classBulkActive:      { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  classGroupTitle:      { fontSize: 13, fontWeight: '700', color: '#555', flex: 1 },
  classGroupCount:      { fontSize: 12, color: '#aaa' },

  studentRow:           { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 10, marginBottom: 3 },
  studentRowSelected:   { backgroundColor: '#f0eeff' },
  checkbox:             { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked:      { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  checkmark:            { color: '#fff', fontSize: 12, fontWeight: '800' },
  studentAvatar:        { width: 34, height: 34, borderRadius: 17, backgroundColor: '#ddd', alignItems: 'center', justifyContent: 'center' },
  studentAvatarText:    { fontSize: 14, fontWeight: '800', color: '#fff' },
  studentName:          { fontSize: 14, color: '#1a1a2e', fontWeight: '500' },

  uploadBtn:            { backgroundColor: '#6C63FF', margin: 16, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 40 },
  uploadBtnDisabled:    { backgroundColor: '#c8c5f0' },
  uploadBtnText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
});
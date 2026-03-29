import React, { useState } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

const SUBJECTS_LIST = ['Mathématiques', 'Français', 'Sciences', 'Histoire', 'Géographie', 'Anglais'];
const BEHAVIORS = [
  { key: 'excellent', label: '⭐ Excellent' },
  { key: 'good',      label: '👍 Bien' },
  { key: 'average',   label: '😐 Moyen' },
  { key: 'poor',      label: '⚠️ À améliorer' },
];

export default function CreateReportScreen({ route, navigation }) {
  const { student } = route.params;
  const queryClient = useQueryClient();

  const [period, setPeriod]         = useState('Trimestre 1 - 2025');
  const [behavior, setBehavior]     = useState('good');
  const [attendance, setAttendance] = useState('100');
  const [generalComment, setGeneralComment] = useState('');
  const [teacherComment, setTeacherComment] = useState('');
  const [subjects, setSubjects] = useState(
    SUBJECTS_LIST.map(s => ({ subject: s, score: '', grade: 'B', comment: '' }))
  );

  const updateSubject = (index, field, value) => {
    const updated = [...subjects];
    updated[index] = { ...updated[index], [field]: value };
    setSubjects(updated);
  };

  const mutation = useMutation({
    mutationFn: () => {
      const filledSubjects = subjects.filter(s => s.score !== '');
      if (filledSubjects.length === 0) throw new Error('Renseignez au moins une matière.');
      return api.post('/reports', {
        studentId: student._id,
        period,
        subjects: JSON.stringify(filledSubjects.map(s => ({ ...s, score: parseFloat(s.score) }))),
        attendance: parseInt(attendance),
        behavior,
        generalComment,
        teacherComment,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['reports']);
      Toast.show({ type: 'success', text1: '📊 Rapport créé !', text2: 'Publiez-le pour le rendre visible aux parents.' });
      navigation.goBack();
    },
    onError: (err) => Alert.alert('Erreur', err.message || 'Échec.'),
  });

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {/* Élève */}
      <View style={styles.studentBanner}>
        <Text style={styles.bannerName}>{student.firstName} {student.lastName}</Text>
        <Text style={styles.bannerClass}>{student.class}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Informations générales</Text>

        <Text style={styles.label}>Période</Text>
        <TextInput style={styles.input} value={period} onChangeText={setPeriod} placeholderTextColor="#aaa" />

        <Text style={styles.label}>Présence (%)</Text>
        <TextInput
          style={styles.input} value={attendance} onChangeText={setAttendance}
          keyboardType="numeric" placeholder="100" placeholderTextColor="#aaa"
        />

        <Text style={styles.label}>Comportement</Text>
        <View style={styles.behaviorRow}>
          {BEHAVIORS.map(b => (
            <TouchableOpacity
              key={b.key}
              style={[styles.behaviorBtn, behavior === b.key && styles.behaviorBtnActive]}
              onPress={() => setBehavior(b.key)}
            >
              <Text style={[styles.behaviorText, behavior === b.key && styles.behaviorTextActive]}>
                {b.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Notes par matière */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notes par matière (sur 20)</Text>
        {subjects.map((s, i) => (
          <View key={s.subject} style={styles.subjectRow}>
            <Text style={styles.subjectName}>{s.subject}</Text>
            <TextInput
              style={styles.scoreInput}
              value={s.score}
              onChangeText={(v) => updateSubject(i, 'score', v)}
              placeholder="—"
              keyboardType="decimal-pad"
              placeholderTextColor="#aaa"
            />
            <TextInput
              style={styles.commentInput}
              value={s.comment}
              onChangeText={(v) => updateSubject(i, 'comment', v)}
              placeholder="Commentaire…"
              placeholderTextColor="#aaa"
            />
          </View>
        ))}
      </View>

      {/* Commentaires */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Commentaires</Text>

        <Text style={styles.label}>Commentaire général</Text>
        <TextInput
          style={[styles.input, { height: 90 }]}
          value={generalComment}
          onChangeText={setGeneralComment}
          multiline
          placeholder="Bilan de la période…"
          placeholderTextColor="#aaa"
        />

        <Text style={styles.label}>Commentaire de l'enseignant</Text>
        <TextInput
          style={[styles.input, { height: 90 }]}
          value={teacherComment}
          onChangeText={setTeacherComment}
          multiline
          placeholder="Conseils, points à améliorer…"
          placeholderTextColor="#aaa"
        />
      </View>

      <TouchableOpacity
        style={[styles.createBtn, mutation.isPending && styles.createBtnDisabled]}
        onPress={() => mutation.mutate()}
        disabled={mutation.isPending}
      >
        {mutation.isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.createBtnText}>Créer le rapport</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f8f7ff' },
  studentBanner:      { backgroundColor: '#6C63FF', padding: 20, alignItems: 'center' },
  bannerName:         { fontSize: 20, fontWeight: '700', color: '#fff' },
  bannerClass:        { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  section:            { backgroundColor: '#fff', margin: 14, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle:       { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  label:              { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  input:              { borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#333', backgroundColor: '#fafafa' },
  behaviorRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  behaviorBtn:        { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0' },
  behaviorBtnActive:  { backgroundColor: '#6C63FF' },
  behaviorText:       { fontSize: 12, color: '#555', fontWeight: '500' },
  behaviorTextActive: { color: '#fff' },
  subjectRow:         { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  subjectName:        { width: 110, fontSize: 13, fontWeight: '600', color: '#333' },
  scoreInput:         { width: 52, borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 8, fontSize: 14, textAlign: 'center', backgroundColor: '#fafafa', color: '#333' },
  commentInput:       { flex: 1, borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, backgroundColor: '#fafafa', color: '#333' },
  createBtn:          { backgroundColor: '#6C63FF', margin: 16, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 40 },
  createBtnDisabled:  { backgroundColor: '#bbb' },
  createBtnText:      { color: '#fff', fontSize: 16, fontWeight: '700' },
});

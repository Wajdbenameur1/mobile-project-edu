import React, { useState } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

const BEHAVIORS = [
  { key: 'excellent', label: '⭐ Excellent' },
  { key: 'good',      label: '👍 Good' },
  { key: 'average',   label: '😐 Average' },
  { key: 'poor',      label: '⚠️ Needs Improvement' },
];

export default function EditReportScreen({ route, navigation }) {
  const { report, student } = route.params;
  const queryClient = useQueryClient();

  const [period, setPeriod]               = useState(report.period || '');
  const [behavior, setBehavior]           = useState(report.behavior || 'good');
  const [attendance, setAttendance]       = useState(String(report.attendance ?? 100));
  const [generalComment, setGeneralComment] = useState(report.generalComment || '');
  const [teacherComment, setTeacherComment] = useState(report.teacherComment || '');
  const [subjects, setSubjects]           = useState(
    report.subjects?.length
      ? report.subjects.map(s => ({ ...s, score: String(s.score ?? '') }))
      : []
  );

  const updateSubject = (index, field, value) => {
    const updated = [...subjects];
    updated[index] = { ...updated[index], [field]: value };
    setSubjects(updated);
  };

  const mutation = useMutation({
    mutationFn: () => {
      const filledSubjects = subjects.filter(s => s.score !== '');
      return api.put(`/reports/${report._id}`, {
        period,
        attendance: parseInt(attendance),
        behavior,
        generalComment,
        teacherComment,
        subjects: JSON.stringify(filledSubjects.map(s => ({ ...s, score: parseFloat(s.score) }))),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['reports', student?._id]);
      Toast.show({ type: 'success', text1: '✅ Report updated!' });
      navigation.goBack();
    },
    onError: (err) => Alert.alert('Error', err.response?.data?.message || 'Failed.'),
  });

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        <Text style={styles.bannerName}>{student?.firstName} {student?.lastName}</Text>
        <Text style={styles.bannerClass}>{student?.class}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>General Information</Text>

        <Text style={styles.label}>Period</Text>
        <TextInput style={styles.input} value={period} onChangeText={setPeriod} placeholderTextColor="#aaa" />

        <Text style={styles.label}>Attendance (%)</Text>
        <TextInput style={styles.input} value={attendance} onChangeText={setAttendance} keyboardType="numeric" placeholderTextColor="#aaa" />

        <Text style={styles.label}>Behavior</Text>
        <View style={styles.behaviorRow}>
          {BEHAVIORS.map(b => (
            <TouchableOpacity
              key={b.key}
              style={[styles.behaviorBtn, behavior === b.key && styles.behaviorBtnActive]}
              onPress={() => setBehavior(b.key)}
            >
              <Text style={[styles.behaviorText, behavior === b.key && styles.behaviorTextActive]}>{b.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {subjects.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Grades by Subject (out of 20)</Text>
          {subjects.map((s, i) => (
            <View key={i} style={styles.subjectRow}>
              <Text style={styles.subjectName}>{s.subject}</Text>
              <TextInput
                style={styles.scoreInput}
                value={s.score}
                onChangeText={v => updateSubject(i, 'score', v)}
                placeholder="—"
                keyboardType="decimal-pad"
                placeholderTextColor="#aaa"
              />
              <TextInput
                style={styles.commentInput}
                value={s.comment}
                onChangeText={v => updateSubject(i, 'comment', v)}
                placeholder="Comment…"
                placeholderTextColor="#aaa"
              />
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments</Text>

        <Text style={styles.label}>General Comment</Text>
        <TextInput style={[styles.input, { height: 90 }]} value={generalComment} onChangeText={setGeneralComment} multiline placeholderTextColor="#aaa" />

        <Text style={styles.label}>Teacher's Comment</Text>
        <TextInput style={[styles.input, { height: 90 }]} value={teacherComment} onChangeText={setTeacherComment} multiline placeholderTextColor="#aaa" />
      </View>

      <TouchableOpacity
        style={[styles.saveBtn, mutation.isPending && { backgroundColor: '#bbb' }]}
        onPress={() => mutation.mutate()}
        disabled={mutation.isPending}
      >
        {mutation.isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>💾 Save Changes</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f8f7ff' },
  banner:             { backgroundColor: '#28a745', padding: 20, alignItems: 'center' },
  bannerName:         { fontSize: 20, fontWeight: '700', color: '#fff' },
  bannerClass:        { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  section:            { backgroundColor: '#fff', margin: 14, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle:       { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  label:              { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  input:              { borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#333', backgroundColor: '#fafafa' },
  behaviorRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  behaviorBtn:        { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0' },
  behaviorBtnActive:  { backgroundColor: '#28a745' },
  behaviorText:       { fontSize: 12, color: '#555', fontWeight: '500' },
  behaviorTextActive: { color: '#fff' },
  subjectRow:         { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  subjectName:        { width: 110, fontSize: 13, fontWeight: '600', color: '#333' },
  scoreInput:         { width: 52, borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 8, fontSize: 14, textAlign: 'center', backgroundColor: '#fafafa', color: '#333' },
  commentInput:       { flex: 1, borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, backgroundColor: '#fafafa', color: '#333' },
  saveBtn:            { backgroundColor: '#28a745', margin: 16, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 40 },
  saveBtnText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
});

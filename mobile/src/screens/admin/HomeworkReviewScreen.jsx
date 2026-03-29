import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

export default function HomeworkReviewScreen({ route, navigation }) {
  const { homework } = route.params;
  const queryClient = useQueryClient();

  // Soumissions en attente de correction
  const pendingSubmissions = homework.submissions?.filter(s => s.status === 'pending') || [];

  const [selected, setSelected] = useState(pendingSubmissions[0] || null);
  const [score, setScore] = useState('');
  const [comment, setComment] = useState('');

  const maxScore = homework.questions?.reduce((s, q) => s + (q.points || 1), 0) || 0;

  const reviewMutation = useMutation({
    mutationFn: () => api.put(
      `/homework/${homework._id}/submissions/${selected._id}/review`,
      { score: parseFloat(score), teacherComment: comment }
    ).then(r => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries(['homeworks']);
      Toast.show({ type: 'success', text1: '✅ Review saved' });
      const remaining = pendingSubmissions.filter(s => s._id !== selected._id);
      if (remaining.length > 0) {
        setSelected(remaining[0]);
        setScore('');
        setComment('');
      } else {
        navigation.goBack();
      }
    },
    onError: (err) => {
      Alert.alert('Error', err.response?.data?.message || 'Review failed.');
    },
  });

  if (pendingSubmissions.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyIcon}>✅</Text>
        <Text style={styles.emptyText}>All submissions have been reviewed</Text>
      </View>
    );
  }

  if (!selected) return null;

  const remaining = pendingSubmissions.filter(s => s._id !== selected._id).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.hwTitle}>{homework.title}</Text>
        <Text style={styles.hwMeta}>{homework.subject} · {remaining + 1} submission{remaining + 1 !== 1 ? 's' : ''} remaining</Text>
      </View>

      {pendingSubmissions.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsWrap}>
          {pendingSubmissions.map((s, i) => (
            <TouchableOpacity
              key={s._id}
              style={[styles.tab, selected._id === s._id && styles.tabActive]}
              onPress={() => { setSelected(s); setScore(''); setComment(''); }}
            >
              <Text style={[styles.tabText, selected._id === s._id && styles.tabTextActive]}>
                Student {i + 1}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <Text style={styles.sectionTitle}>Student's Answers</Text>
      {homework.questions?.map((q, i) => {
        const ans = selected.answers?.[i];
        return (
          <View key={i} style={styles.answerCard}>
            <Text style={styles.qNum}>Q{i + 1} · {q.points} pt{q.points > 1 ? 's' : ''}</Text>
            <Text style={styles.qText}>{q.text}</Text>
            <View style={styles.answerBox}>
              <Text style={styles.answerLabel}>Answer:</Text>
              <Text style={styles.answerText}>{ans?.answer || '—'}</Text>
            </View>
          </View>
        );
      })}

      <View style={styles.correctionCard}>
        <Text style={styles.sectionTitle}>Review</Text>

        <Text style={styles.label}>Score (out of {maxScore})</Text>
        <TextInput
          style={styles.input}
          value={score}
          onChangeText={setScore}
          keyboardType="decimal-pad"
          placeholder={`0 - ${maxScore}`}
          placeholderTextColor="#bbb"
        />

        <Text style={styles.label}>Comment</Text>
        <TextInput
          style={[styles.input, { minHeight: 80 }]}
          value={comment}
          onChangeText={setComment}
          multiline
          placeholder="Feedback for the student..."
          placeholderTextColor="#bbb"
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[styles.submitBtn, reviewMutation.isPending && { backgroundColor: '#bbb' }]}
          onPress={() => {
            if (!score) return Alert.alert('Score required', 'Please enter a score.');
            reviewMutation.mutate();
          }}
          disabled={reviewMutation.isPending}
        >
          {reviewMutation.isPending
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitBtnText}>
                ✅ Save Review {remaining > 0 ? `(${remaining} remaining)` : ''}
              </Text>
          }
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#f8f7ff' },
  center:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyIcon:      { fontSize: 48, marginBottom: 12 },
  emptyText:      { fontSize: 16, color: '#999' },
  header:         { backgroundColor: '#28a745', borderRadius: 14, padding: 16, marginBottom: 14 },
  hwTitle:        { fontSize: 18, fontWeight: '700', color: '#fff' },
  hwMeta:         { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  tabsWrap:       { marginBottom: 14 },
  tab:            { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f0f0f0', marginRight: 8 },
  tabActive:      { backgroundColor: '#28a745' },
  tabText:        { fontSize: 13, color: '#666', fontWeight: '600' },
  tabTextActive:  { color: '#fff' },
  sectionTitle:   { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 10 },
  answerCard:     { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 1 },
  qNum:           { fontSize: 11, fontWeight: '700', color: '#28a745', marginBottom: 4 },
  qText:          { fontSize: 14, fontWeight: '600', color: '#1a1a2e', marginBottom: 8 },
  answerBox:      { backgroundColor: '#f8f8f8', borderRadius: 8, padding: 10 },
  answerLabel:    { fontSize: 11, color: '#888', marginBottom: 4 },
  answerText:     { fontSize: 14, color: '#333' },
  correctionCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginTop: 4, elevation: 2 },
  label:          { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  input:          { borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#333', backgroundColor: '#fafafa' },
  submitBtn:      { backgroundColor: '#28a745', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 16 },
  submitBtnText:  { color: '#fff', fontSize: 15, fontWeight: '700' },
});

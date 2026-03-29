import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';

const STATUS_COLORS = {
  pending:          { bg: '#FFF3CD', text: '#856404', label: 'To Do' },
  auto_corrected:   { bg: '#D4EDDA', text: '#155724', label: 'Graded ✓' },
  teacher_reviewed: { bg: '#CCE5FF', text: '#004085', label: 'Reviewed ✓' },
};

function HomeworkCard({ item, onPress }) {
  const dueDate = new Date(item.dueDate);
  const isOverdue = dueDate < new Date() && !item.mySubmission;
  const submission = item.submissions?.[0];
  const statusKey = submission?.status || 'pending';
  const status = STATUS_COLORS[statusKey] || STATUS_COLORS.pending;

  return (
    <TouchableOpacity style={[styles.card, isOverdue && styles.cardOverdue]} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.cardHeader}>
        <View style={styles.subjectBadge}>
          <Text style={styles.subjectText}>{item.subject || 'Général'}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
          <Text style={[styles.statusText, { color: status.text }]}>{status.label}</Text>
        </View>
      </View>

      <Text style={styles.cardTitle}>{item.title}</Text>
      {item.description ? <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text> : null}

      {/* Élève assigné */}
      {item.assignedTo?.length > 0 && (
        <Text style={styles.studentName}>
          👤 {item.assignedTo.map(s => `${s.firstName} ${s.lastName}`).join(', ')}
        </Text>
      )}

      <View style={styles.cardFooter}>
        <Text style={styles.cardMeta}>📚 {item.questions?.length || 0} question(s)</Text>
        <Text style={[styles.cardMeta, isOverdue && { color: '#dc3545' }]}>
          📅 {isOverdue ? '⚠️ ' : ''}{dueDate.toLocaleDateString('en-US')}
        </Text>
      </View>

      {submission?.score !== null && submission?.score !== undefined && (
        <View style={styles.scoreRow}>
          <Text style={styles.scoreText}>
            Grade: {submission.score}/{submission.maxScore} ({submission.percentage}%)
            {submission.status === 'teacher_reviewed' ? ' ✅ Reviewed' : ' ⚡ Auto'}
          </Text>
          {submission.teacherComment ? (
            <Text style={styles.commentText}>💬 {submission.teacherComment}</Text>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function HomeworkListScreen({ navigation }) {
  const [filter, setFilter] = useState('all');

  const { data: homeworks = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['homeworks'],
    queryFn: () => api.get('/homework').then(r => r.data),
  });

  const filtered = filter === 'all'
    ? homeworks
    : homeworks.filter(h => {
        const sub = h.submissions?.[0];
        if (filter === 'pending')  return !sub || sub.status === 'pending';
        if (filter === 'done')     return sub && sub.status !== 'pending';
        return true;
      });

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      {/* Filtres */}
      <View style={styles.filters}>
        {[['all', 'All'], ['pending', 'To Do'], ['done', 'Done']].map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={[styles.filterBtn, filter === key && styles.filterBtnActive]}
            onPress={() => setFilter(key)}
          >
            <Text style={[styles.filterText, filter === key && styles.filterTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <HomeworkCard
            item={item}
            onPress={() => navigation.navigate('HomeworkDetail', { homework: item })}
          />
        )}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6C63FF" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyText}>No homework yet</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#f8f7ff' },
  filters:         { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  filterBtn:       { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0' },
  filterBtnActive: { backgroundColor: '#6C63FF' },
  filterText:      { fontSize: 13, color: '#666', fontWeight: '500' },
  filterTextActive:{ color: '#fff' },
  card:            { backgroundColor: '#fff', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  cardOverdue:     { borderLeftWidth: 4, borderLeftColor: '#dc3545' },
  cardHeader:      { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  subjectBadge:    { backgroundColor: '#f0eeff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  subjectText:     { color: '#6C63FF', fontSize: 12, fontWeight: '600' },
  statusBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText:      { fontSize: 12, fontWeight: '600' },
  cardTitle:       { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  cardDesc:        { fontSize: 13, color: '#666', marginBottom: 8 },
  cardFooter:      { flexDirection: 'row', justifyContent: 'space-between' },
  cardMeta:        { fontSize: 12, color: '#888' },
  scoreRow:        { marginTop: 8, backgroundColor: '#f0fff4', borderRadius: 8, padding: 8 },
  scoreText:       { fontSize: 13, fontWeight: '600', color: '#155724', textAlign: 'center' },
  commentText:     { fontSize: 12, color: '#555', marginTop: 4, textAlign: 'center' },
  studentName:     { fontSize: 12, color: '#17a2b8', marginBottom: 6, fontWeight: '600' },
  empty:           { alignItems: 'center', paddingTop: 60 },
  emptyIcon:       { fontSize: 48, marginBottom: 12 },
  emptyText:       { fontSize: 16, color: '#999' },
});

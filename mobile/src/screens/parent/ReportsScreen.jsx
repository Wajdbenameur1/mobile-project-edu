import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';

const BEHAVIOR_LABELS = { excellent: '⭐ Excellent', good: '👍 Good', average: '😐 Average', poor: '⚠️ Needs Improvement' };
const BEHAVIOR_COLORS = { excellent: '#28a745', good: '#17a2b8', average: '#ffc107', poor: '#dc3545' };

export default function ReportsScreen({ navigation }) {
  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: () => api.get('/reports').then(r => r.data),
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      <FlatList
        data={reports}
        keyExtractor={(r) => r._id}
        contentContainerStyle={{ padding: 16, gap: 14 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('ReportDetail', { report: item })}
            activeOpacity={0.85}
          >
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.studentName}>{item.student?.firstName} {item.student?.lastName}</Text>
                <Text style={styles.period}>{item.period}</Text>
              </View>
              <View style={styles.avgCircle}>
                <Text style={styles.avgNumber}>{item.averageScore?.toFixed(1)}</Text>
                <Text style={styles.avgLabel}>/20</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{item.attendance}%</Text>
                <Text style={styles.statLabel}>Attendance</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{item.subjects?.length}</Text>
                <Text style={styles.statLabel}>Subjects</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: BEHAVIOR_COLORS[item.behavior] }]}>
                  {BEHAVIOR_LABELS[item.behavior]}
                </Text>
                <Text style={styles.statLabel}>Behavior</Text>
              </View>
            </View>

            <Text style={styles.viewMore}>View details →</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyText}>No reports available</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f7ff' },
  card:         { backgroundColor: '#fff', borderRadius: 18, padding: 18, elevation: 3, shadowColor: '#6C63FF', shadowOpacity: 0.08, shadowRadius: 10 },
  cardTop:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  studentName:  { fontSize: 18, fontWeight: '700', color: '#1a1a2e' },
  period:       { fontSize: 13, color: '#888', marginTop: 2 },
  avgCircle:    { alignItems: 'center', backgroundColor: '#f0eeff', borderRadius: 40, width: 64, height: 64, justifyContent: 'center' },
  avgNumber:    { fontSize: 22, fontWeight: '800', color: '#6C63FF', lineHeight: 26 },
  avgLabel:     { fontSize: 11, color: '#9b8fe0' },
  divider:      { height: 1, backgroundColor: '#f0f0f0', marginVertical: 14 },
  statsRow:     { flexDirection: 'row', justifyContent: 'space-around' },
  statItem:     { alignItems: 'center', flex: 1 },
  statValue:    { fontSize: 14, fontWeight: '700', color: '#1a1a2e' },
  statLabel:    { fontSize: 11, color: '#aaa', marginTop: 2 },
  viewMore:     { textAlign: 'right', color: '#6C63FF', fontSize: 13, fontWeight: '600', marginTop: 12 },
  empty:        { alignItems: 'center', paddingTop: 60 },
  emptyIcon:    { fontSize: 48, marginBottom: 12 },
  emptyText:    { fontSize: 16, color: '#999' },
});

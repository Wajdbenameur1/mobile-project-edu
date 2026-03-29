import React from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

function StatCard({ icon, value, label, color }) {
  return (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={[styles.statValue, { color }]}>{value ?? '—'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function QuickAction({ icon, label, color, onPress }) {
  return (
    <TouchableOpacity style={styles.quickBtn} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.quickIcon, { backgroundColor: color + '22' }]}>
        <Text style={styles.quickIconText}>{icon}</Text>
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function TeacherDashboardScreen({ navigation }) {
  const { user } = useAuthStore();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['teacher-stats'],
    queryFn: () => api.get('/users/stats/teacher').then(r => r.data),
    refetchInterval: 60000,
  });

  const { data: students = [] } = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get('/students').then(r => r.data),
  });

  // Les 3 derniers élèves affectés à cet enseignant
  const myStudents = students
    .filter(s => {
      const tid = typeof s.teacher === 'object' ? s.teacher?._id : s.teacher;
      return tid === user?._id;
    })
    .slice(0, 3);

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#28a745" />;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.role}>Teacher{user?.assignedClass ? ` · Class ${user.assignedClass}` : ''}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase()}</Text>
        </View>
      </View>

      {/* Stats */}
      <Text style={styles.sectionTitle}>Overview</Text>
      <View style={styles.statsGrid}>
        <StatCard icon="👨‍🎓" value={stats?.totalStudents}       label="My Students"  color="#28a745" />
        <StatCard icon="📝"  value={stats?.totalHomeworks}      label="Homework"     color="#6C63FF" />
        <StatCard icon="⏳"  value={stats?.pendingSubmissions}  label="To Review"    color="#dc3545" />
        <StatCard icon="📊"  value={stats?.totalReports}        label="Reports"      color="#fd7e14" />
        <StatCard icon="📝"  value={stats?.draftReports}        label="Drafts"       color="#ffc107" />
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickGrid}>
        <QuickAction icon="➕" label="New Homework"   color="#6C63FF" onPress={() => navigation.navigate('Homework',  { screen: 'CreateHomework' })} />
        <QuickAction icon="📸" label="Send Photo"     color="#20c997" onPress={() => navigation.navigate('Students')} />
        <QuickAction icon="📊" label="Create Report"  color="#fd7e14" onPress={() => navigation.navigate('Students')} />
        <QuickAction icon="🎬" label="Upload Video"   color="#e83e8c" onPress={() => navigation.navigate('Videos',  { screen: 'UploadVideo' })} />
        <QuickAction icon="💬" label="Messages"       color="#17a2b8" onPress={() => navigation.navigate('Messages')} />
        <QuickAction icon="👨‍🎓" label="My Students"   color="#28a745" onPress={() => navigation.navigate('Students')} />
      </View>

      {/* Mes derniers élèves */}
      {myStudents.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Recent Students</Text>
          <View style={styles.studentsList}>
            {myStudents.map(s => (
              <TouchableOpacity
                key={s._id}
                style={styles.studentRow}
                onPress={() => navigation.navigate('Students', { screen: 'StudentDetail', params: { student: s } })}
                activeOpacity={0.85}
              >
                <View style={styles.studentAvatar}>
                  <Text style={styles.studentAvatarText}>{s.firstName?.[0]}{s.lastName?.[0]}</Text>
                </View>
                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{s.firstName} {s.lastName}</Text>
                  <Text style={styles.studentMeta}>🏫 {s.class}  ·  📊 {s.averageScore?.toFixed(1) || '—'}/20</Text>
                </View>
                <Text style={styles.studentArrow}>›</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.seeAllBtn}
              onPress={() => navigation.navigate('Students')}
            >
              <Text style={styles.seeAllText}>See all my students →</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f8f7ff' },
  header:           { backgroundColor: '#28a745', padding: 24, paddingTop: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting:         { fontSize: 22, fontWeight: '700', color: '#fff' },
  role:             { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  avatar:           { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  avatarText:       { color: '#fff', fontSize: 20, fontWeight: '700' },
  sectionTitle:     { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginLeft: 16, marginTop: 24, marginBottom: 12 },
  statsGrid:        { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10 },
  statCard:         { backgroundColor: '#fff', borderRadius: 14, padding: 16, flex: 1, minWidth: '28%', alignItems: 'center', borderTopWidth: 3, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  statIcon:         { fontSize: 22, marginBottom: 6 },
  statValue:        { fontSize: 24, fontWeight: '800' },
  statLabel:        { fontSize: 11, color: '#888', marginTop: 2, textAlign: 'center' },
  quickGrid:        { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 12 },
  quickBtn:         { backgroundColor: '#fff', borderRadius: 14, padding: 16, flex: 1, minWidth: '28%', alignItems: 'center', elevation: 2 },
  quickIcon:        { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  quickIconText:    { fontSize: 22 },
  quickLabel:       { fontSize: 11, color: '#444', fontWeight: '600', textAlign: 'center' },
  studentsList:     { backgroundColor: '#fff', marginHorizontal: 16, borderRadius: 16, overflow: 'hidden', elevation: 2, marginBottom: 30 },
  studentRow:       { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12, borderBottomWidth: 1, borderColor: '#f5f5f5' },
  studentAvatar:    { width: 42, height: 42, borderRadius: 21, backgroundColor: '#28a745', alignItems: 'center', justifyContent: 'center' },
  studentAvatarText:{ color: '#fff', fontWeight: '700', fontSize: 14 },
  studentInfo:      { flex: 1 },
  studentName:      { fontSize: 14, fontWeight: '700', color: '#1a1a2e' },
  studentMeta:      { fontSize: 12, color: '#888', marginTop: 2 },
  studentArrow:     { fontSize: 20, color: '#ccc' },
  seeAllBtn:        { padding: 14, alignItems: 'center' },
  seeAllText:       { fontSize: 13, color: '#28a745', fontWeight: '700' },
});

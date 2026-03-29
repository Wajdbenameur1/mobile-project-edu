import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

function StatCard({ icon, value, label, color }) {
  return (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress, color }) {
  return (
    <TouchableOpacity style={styles.quickBtn} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.quickIcon, { backgroundColor: color + '22' }]}>
        <Text style={styles.quickIconText}>{icon}</Text>
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function AdminDashboardScreen({ navigation }) {
  const { user } = useAuthStore();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get('/users/stats/dashboard').then(r => r.data),
    refetchInterval: 60000, // Rafraîchir toutes les minutes
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* En-tête */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.role}>{user?.role === 'superadmin' ? 'Super Administrator' : user?.role === 'admin' ? 'Administrator' : 'Teacher'}</Text>
        </View>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>{user?.name?.[0]?.toUpperCase()}</Text>
        </View>
      </View>

      {/* Stats */}
      <Text style={styles.sectionTitle}>Overview</Text>
      <View style={styles.statsGrid}>
        <StatCard icon="👨‍🎓" value={stats?.totalStudents}  label="Students"     color="#6C63FF" />
        <StatCard icon="👨‍👩‍👧" value={stats?.totalParents}   label="Parents"      color="#20c997" />
        <StatCard icon="👨‍🏫" value={stats?.totalTeachers}  label="Teachers"     color="#fd7e14" />
        <StatCard icon="📝"  value={stats?.totalHomeworks} label="Homework"     color="#e83e8c" />
        <StatCard icon="⏳"  value={stats?.pendingSubmissions} label="To Review" color="#dc3545" />
        <StatCard icon="✅"  value={stats?.activeUsers}    label="Active / 7d"  color="#28a745" />
      </View>

      {/* Actions rapides */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickGrid}>
        <QuickAction icon="➕" label="New Homework"   color="#6C63FF" onPress={() => navigation.navigate('Homework', { screen: 'CreateHomework' })} />
        <QuickAction icon="📸" label="Send Photo"     color="#20c997" onPress={() => navigation.navigate('Students')} />
        <QuickAction icon="📊" label="Create Report"  color="#fd7e14" onPress={() => navigation.navigate('Students')} />
        <QuickAction icon="🎬" label="Upload Video"   color="#e83e8c" onPress={() => {}} />
        <QuickAction icon="👤" label="New Student"    color="#17a2b8" onPress={() => navigation.navigate('Students')} />
        <QuickAction icon="💬" label="Message"        color="#6f42c1" onPress={() => navigation.navigate('Messages')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#f8f7ff' },
  header:          { backgroundColor: '#6C63FF', padding: 24, paddingTop: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting:        { fontSize: 22, fontWeight: '700', color: '#fff' },
  role:            { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  headerAvatar:    { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  headerAvatarText:{ color: '#fff', fontSize: 20, fontWeight: '700' },
  sectionTitle:    { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginLeft: 16, marginTop: 24, marginBottom: 12 },
  statsGrid:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10 },
  statCard:        { backgroundColor: '#fff', borderRadius: 14, padding: 16, width: '30%', flex: 1, alignItems: 'center', borderTopWidth: 3, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  statIcon:        { fontSize: 22, marginBottom: 6 },
  statValue:       { fontSize: 24, fontWeight: '800' },
  statLabel:       { fontSize: 11, color: '#888', marginTop: 2, textAlign: 'center' },
  quickGrid:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 12, paddingBottom: 30 },
  quickBtn:        { backgroundColor: '#fff', borderRadius: 14, padding: 16, width: '30%', flex: 1, alignItems: 'center', elevation: 2 },
  quickIcon:       { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  quickIconText:   { fontSize: 22 },
  quickLabel:      { fontSize: 11, color: '#444', fontWeight: '600', textAlign: 'center' },
});

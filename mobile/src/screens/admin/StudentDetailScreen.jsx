// StudentDetailScreen.jsx
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { API_BASE_URL } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const API_URL = API_BASE_URL;

export default function StudentDetailScreen({ route, navigation }) {
  const { student: initial } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: student = initial, isLoading } = useQuery({
    queryKey: ['student', initial._id],
    queryFn: () => api.get(`/students/${initial._id}`).then(r => r.data),
  });

  // Récupération des devoirs (inchangé)
  const { data: homeworks = [] } = useQuery({
    queryKey: ['homeworks-student', initial._id],
    queryFn: () => api.get('/homework').then(r =>
      r.data.filter(h => h.assignedTo?.some(s => (s._id || s) === initial._id))
    ),
  });

  // Mutation pour créer ou récupérer une conversation avec un parent
  const startConversationMutation = useMutation({
    mutationFn: (parentId) =>
      api.post('/messages/conversations', { participantId: parentId }).then(r => r.data),
    onSuccess: (conversation) => {
      navigation.navigate('Messages', {
        screen: 'Chat',
        params: { conversation },
      });
    },
    onError: (err) => {
      Alert.alert(
        'Erreur',
        err.response?.data?.message || "Impossible d'ouvrir la conversation"
      );
    },
  });

  const handleContactParent = () => {
    const parents = student.parents || [];

    if (parents.length === 0) {
      Alert.alert('Information', "Cet élève n'a pas de parent enregistré.");
      return;
    }

    if (parents.length === 1) {
      // Un seul parent → ouvrir directement la conversation
      startConversationMutation.mutate(parents[0]._id);
    } else {
      // Plusieurs parents → afficher un choix
      Alert.alert(
        'Contacter les parents',
        'Avec quel parent souhaitez-vous discuter ?',
        [
          ...parents.map(parent => ({
            text: parent.name,
            onPress: () => startConversationMutation.mutate(parent._id),
          })),
          { text: 'Annuler', style: 'cancel' },
        ]
      );
    }
  };

  const doneCount = homeworks.filter(h =>
    h.submissions?.some(s => (s.student?._id || s.student) === initial._id)
  ).length;

  if (isLoading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatarWrap}>
          {student.profilePhoto ? (
            <Image
              source={{ uri: `${API_URL}${student.profilePhoto}` }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {student.firstName?.[0]}
                {student.lastName?.[0]}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.name}>
          {student.firstName} {student.lastName}
        </Text>
        <Text style={styles.class}>Class: {student.class}</Text>
        <View style={styles.avgRow}>
          <Text style={styles.avgLabel}>Overall Average</Text>
          <Text style={styles.avgValue}>
            {student.averageScore?.toFixed(1) || '—'}/20
          </Text>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{student.attendance || 0}%</Text>
          <Text style={styles.statLbl}>Attendance</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>
            {doneCount}/{homeworks.length}
          </Text>
          <Text style={styles.statLbl}>Homework done</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{student.parents?.length || 0}</Text>
          <Text style={styles.statLbl}>Parents</Text>
        </View>
      </View>

      {/* Parents */}
      {student.parents?.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👨‍👩‍👧 Parents</Text>          {student.parents.map(parent => (
            <View key={parent._id} style={styles.parentRow}>
              <View style={styles.parentAvatar}>
                <Text style={styles.parentAvatarText}>
                  {parent.name?.[0] || '?'}
                </Text>
              </View>
              <View>
                <Text style={styles.parentName}>{parent.name}</Text>
                <Text style={styles.parentEmail}>{parent.email}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Enseignant */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>👨‍🏫 Teacher</Text>
        <Text style={styles.teacherName}>
          {student.teacher?.name || 'Not assigned'}
        </Text>
      </View>

      {/* Actions */}
      <View style={styles.actionsWrap}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navigation.navigate('UploadPhoto', { student })}
        >
          <Text style={styles.actionIcon}>📸</Text>
          <Text style={styles.actionText}>Send Photo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#e8f5e9' }]}
          onPress={() => navigation.navigate('ReportsList', { student })}
        >
          <Text style={styles.actionIcon}>📊</Text>
          <Text style={styles.actionText}>Reports</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#fff3e0' }]}
          onPress={handleContactParent}
          disabled={startConversationMutation.isPending}
        >
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>
            {startConversationMutation.isPending
              ? 'Opening chat...'
              : 'Contact Parents'}
          </Text>
          {student.parents?.length > 1 && (
            <Text style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
              ({student.parents.length} parents)
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f7ff' },
  header: {
    backgroundColor: '#6C63FF',
    paddingTop: 30,
    paddingBottom: 28,
    alignItems: 'center',
  },
  avatarWrap: { marginBottom: 12 },
  avatar: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: '#fff' },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '700' },
  name: { fontSize: 22, fontWeight: '800', color: '#fff' },
  class: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  avgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  avgLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 13 },
  avgValue: { color: '#fff', fontSize: 18, fontWeight: '800' },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: -20,
    borderRadius: 16,
    padding: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 20, fontWeight: '800', color: '#6C63FF' },
  statLbl: { fontSize: 11, color: '#888', marginTop: 2, textAlign: 'center' },
  section: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 14,
    borderRadius: 14,
    padding: 16,
    elevation: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 12 },
  parentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  parentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  parentAvatarText: { color: '#fff', fontWeight: '700' },
  parentName: { fontSize: 14, fontWeight: '600', color: '#1a1a2e' },
  parentEmail: { fontSize: 12, color: '#888' },
  teacherName: { fontSize: 15, color: '#444' },
  actionsWrap: { padding: 16, paddingTop: 0, gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0eeff',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  actionIcon: { fontSize: 22 },
  actionText: { fontSize: 15, fontWeight: '600', color: '#1a1a2e' },
});
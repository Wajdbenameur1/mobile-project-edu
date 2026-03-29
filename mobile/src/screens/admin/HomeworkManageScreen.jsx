import React from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

export default function HomeworkManageScreen({ navigation }) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canCreateHomework = ['teacher', 'admin', 'superadmin'].includes(user?.role);

  const { data: homeworks = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['homeworks'],
    queryFn: () => api.get('/homework').then(r => r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/homework/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['homeworks']);
      // Optionnel : Toast si tu utilises react-native-toast-message
      // Toast.show({ type: 'success', text1: 'Devoir supprimé avec succès' });
    },
    onError: (err) => {
      Alert.alert('Error', err.response?.data?.message || 'Cannot delete homework.');
    },
  });

  const confirmDelete = (id, title) => {
    Alert.alert(
      'Supprimer définitivement',
      `Voulez-vous vraiment supprimer le devoir "${title}" ?\n\nCette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => deleteMutation.mutate(id)
        },
      ]
    );
  };

  if (isLoading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;
  }

  return (
    <View style={styles.container}>
      {canCreateHomework ? (
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => navigation.navigate('CreateHomework')}
        >
          <Text style={styles.newBtnText}>+ New Homework</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Your role does not allow creating homework.</Text>
        </View>
      )}

      <FlatList
        data={homeworks}
        keyExtractor={(h) => h._id}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6C63FF" />
        }
        contentContainerStyle={{ padding: 14, gap: 12 }}
        renderItem={({ item }) => {
          const pending = item.submissions?.filter(s => s.status === 'pending').length || 0;
          const done    = item.submissions?.length || 0;
          const total   = item.assignedTo?.length || 0;

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardLeft}>
                  <View style={styles.subjectBadge}>
                    <Text style={styles.subjectText}>{item.subject}</Text>
                  </View>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDate}>
                    📅 {new Date(item.dueDate).toLocaleDateString('fr-FR')}
                    {item.type === 'auto_corrected' ? '  ⚡ Auto' : '  ✏️ Manual'}
                  </Text>
                </View>
                <View style={styles.submissionCircle}>
                  <Text style={styles.submissionNum}>{done}</Text>
                  <Text style={styles.submissionTotal}>/{total}</Text>
                </View>
              </View>

              {pending > 0 && (
                <View style={styles.pendingBanner}>
                  <Text style={styles.pendingText}>⏳ {pending} soumission(s) à corriger</Text>
                </View>
              )}

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => navigation.navigate('HomeworkDetail', { homework: item })}
                >
                  <Text style={styles.actionBtnText}>👁 Voir</Text>
                </TouchableOpacity>

                {pending > 0 && item.type === 'manual' && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.reviewBtn]}
                    onPress={() => navigation.navigate('HomeworkReview', { homework: item })}
                  >
                    <Text style={[styles.actionBtnText, { color: '#856404' }]}>✏️ Corriger ({pending})</Text>
                  </TouchableOpacity>
                )}

                {canCreateHomework && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={() => confirmDelete(item._id, item.title)}
                  >
                    <Text style={[styles.actionBtnText, styles.deleteBtnText]}>🗑</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyText}>Aucun devoir créé</Text>
          </View>
        }
      />
    </View>
  );
}

// Styles (inchangés)
const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f8f7ff' },
  newBtn:           { backgroundColor: '#6C63FF', margin: 14, borderRadius: 14, padding: 14, alignItems: 'center' },
  newBtnText:       { color: '#fff', fontSize: 15, fontWeight: '700' },
  card:             { backgroundColor: '#fff', borderRadius: 16, padding: 16, elevation: 2 },
  cardTop:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLeft:         { flex: 1 },
  subjectBadge:     { alignSelf: 'flex-start', backgroundColor: '#f0eeff', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, marginBottom: 6 },
  subjectText:      { color: '#6C63FF', fontSize: 11, fontWeight: '700' },
  cardTitle:        { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  cardDate:         { fontSize: 12, color: '#888' },
  submissionCircle: { alignItems: 'center', backgroundColor: '#f0eeff', borderRadius: 30, width: 56, height: 56, justifyContent: 'center' },
  submissionNum:    { fontSize: 20, fontWeight: '800', color: '#6C63FF', lineHeight: 24 },
  submissionTotal:  { fontSize: 11, color: '#9b8fe0' },
  pendingBanner:    { backgroundColor: '#fff3cd', borderRadius: 8, padding: 8, marginTop: 10 },
  pendingText:      { fontSize: 12, color: '#856404', fontWeight: '600' },
  cardActions:      { flexDirection: 'row', gap: 10, marginTop: 12 },
  infoBox:          { marginHorizontal: 14, marginBottom: 10, padding: 10, borderRadius: 12, backgroundColor: '#fff4f4', borderWidth: 1, borderColor: '#f5c6cb' },
  infoText:         { color: '#cc0000', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  actionBtnText:    { fontSize: 13, fontWeight: '600', color: '#333' },
  reviewBtn:        { backgroundColor: '#fff3cd' },
  deleteBtn:        { backgroundColor: '#fff0f0' },
  deleteBtnText:    { color: '#dc3545' },
  empty:            { alignItems: 'center', paddingTop: 60 },
  emptyIcon:        { fontSize: 48, marginBottom: 12 },
  emptyText:        { fontSize: 16, color: '#999' },
});
// ReportsListScreen.jsx
import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function ReportsListScreen({ route, navigation }) {
  const { student } = route.params;
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const canCreateReport = ['teacher', 'admin', 'superadmin'].includes(user?.role);

  // Query corrigée : on filtre directement côté serveur
  const {
    data: reports = [],
    isLoading,
    refetch,
    isRefetching,
    error,
  } = useQuery({
    queryKey: ['reports', student?._id],           // Clé unique par élève
    queryFn: () => {
      if (!student?._id) throw new Error('Aucun élève sélectionné');
      return api.get(`/reports?student=${student._id}`).then((r) => r.data);
    },
    enabled: !!student?._id,   // Ne lance pas la requête si pas d'ID
  });

  // Mutation pour publier un rapport
  const publishMutation = useMutation({
    mutationFn: (reportId) => api.put(`/reports/${reportId}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries(['reports', student?._id]);
      Alert.alert('Succès', 'Le rapport est maintenant visible par les parents.');
    },
    onError: (err) => {
      Alert.alert(
        'Erreur',
        err.response?.data?.message || "Impossible de publier le rapport"
      );
    },
  });

  const handleCreateNew = () => {
    navigation.navigate('CreateReport', { student });
  };

  const handlePublish = (reportId, period) => {
    Alert.alert(
      'Publier le rapport',
      `Rendre le rapport "${period}" visible aux parents ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Publier', onPress: () => publishMutation.mutate(reportId) },
      ]
    );
  };

  if (!student?._id) {
    return (
      <View style={styles.center}>
        <Text>Erreur : Aucun élève sélectionné</Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ color: 'red' }}>Erreur de chargement des rapports</Text>
        <TouchableOpacity onPress={refetch} style={styles.retryBtn}>
          <Text style={{ color: '#6C63FF' }}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.studentName}>
          Rapports de {student.firstName} {student.lastName}
        </Text>
        <Text style={styles.studentClass}>{student.class}</Text>
      </View>

      {/* Bouton Nouveau rapport */}
      {canCreateReport && (
        <TouchableOpacity style={styles.newBtn} onPress={handleCreateNew}>
          <Text style={styles.newBtnText}>+ Nouveau rapport</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={reports}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#6C63FF"
          />
        }
        contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.reportCard}
            onPress={() => navigation.navigate('ReportDetail', { report: item })}
          >
            <View style={styles.reportHeader}>
              <Text style={styles.period}>{item.period}</Text>
              <Text
                style={[
                  styles.status,
                  item.isPublished ? styles.published : styles.draft,
                ]}
              >
                {item.isPublished ? '✅ Publié' : '📝 Brouillon'}
              </Text>
            </View>

            <Text style={styles.average}>
              Moyenne :{' '}
              <Text style={styles.averageValue}>
                {item.averageScore?.toFixed(1) || '—'}/20
              </Text>
            </Text>

            <Text style={styles.date}>
              Créé le {new Date(item.createdAt).toLocaleDateString('fr-FR')}
            </Text>

            {!item.isPublished && canCreateReport && (
              <View style={styles.draftActions}>
                <TouchableOpacity
                  style={[styles.publishBtn, { flex: 1 }]}
                  onPress={() => handlePublish(item._id, item.period)}
                >
                  <Text style={styles.publishBtnText}>📢 Publier</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.editBtn]}
                  onPress={() => navigation.navigate('EditReport', { report: item, student })}
                >
                  <Text style={styles.editBtnText}>✏️ Modifier</Text>
                </TouchableOpacity>
              </View>
            )}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyText}>Aucun rapport pour cet élève</Text>
            {canCreateReport && (
              <Text style={styles.emptySubtext}>
                Appuyez sur "+ Nouveau rapport" pour en créer un
              </Text>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f7ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#6C63FF',
    padding: 20,
    alignItems: 'center',
  },
  studentName: { fontSize: 20, fontWeight: '700', color: '#fff' },
  studentClass: { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: 4 },

  newBtn: {
    backgroundColor: '#6C63FF',
    margin: 14,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  newBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  reportCard: {
    backgroundColor: '#fff',
    marginHorizontal: 14,
    marginVertical: 7,
    borderRadius: 16,
    padding: 16,
    elevation: 2,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  period: { fontSize: 16, fontWeight: '700', color: '#1a1a2e' },
  status: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  published: { backgroundColor: '#d4edda', color: '#155724' },
  draft: { backgroundColor: '#fff3cd', color: '#856404' },

  average: { fontSize: 15, color: '#555', marginBottom: 6 },
  averageValue: { fontWeight: '700', color: '#6C63FF', fontSize: 18 },

  date: { fontSize: 12, color: '#888', marginTop: 4 },

  publishBtn: {
    marginTop: 12,
    backgroundColor: '#6C63FF',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  publishBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
  draftActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  editBtn: {
    backgroundColor: '#fff3cd',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  editBtnText: {
    color: '#856404',
    fontWeight: '600',
    fontSize: 13,
  },

  empty: { alignItems: 'center', paddingTop: 100 },
  emptyIcon: { fontSize: 60, marginBottom: 16 },
  emptyText: { fontSize: 18, color: '#666', fontWeight: '600' },
  emptySubtext: { fontSize: 14, color: '#999', marginTop: 8, textAlign: 'center' },

  retryBtn: {
    marginTop: 20,
    padding: 10,
  },
});
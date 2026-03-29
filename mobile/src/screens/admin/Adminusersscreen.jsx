import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl, TextInput, Alert,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

const ROLES = [
  { key: 'all',        label: 'Tous',        color: '#6C63FF', bg: '#f0eeff' },
  { key: 'parent',     label: 'Parents',     color: '#17a2b8', bg: '#e0f7fa' },
  { key: 'teacher',    label: 'Enseignants', color: '#28a745', bg: '#e8f5e9' },
  { key: 'student',    label: 'Élèves',      color: '#fd7e14', bg: '#fff3e0' },
  { key: 'admin',      label: 'Admins',      color: '#dc3545', bg: '#fdecea' },
];

const ROLE_ICONS = {
  parent: '👪', teacher: '👨‍🏫', student: '🎒', admin: '🛡️', superadmin: '👑',
};

function RoleTag({ role }) {
  const r = ROLES.find(r => r.key === role) || { label: role, color: '#888', bg: '#f0f0f0' };
  return (
    <View style={[styles.roleTag, { backgroundColor: r.bg }]}>
      <Text style={[styles.roleTagText, { color: r.color }]}>
        {ROLE_ICONS[role] || '👤'} {r.label}
      </Text>
    </View>
  );
}

function UserCard({ item, onToggle, onEdit, onAssign, onAssignTeacher, onMessage, onDelete, isSuperAdmin }) {
  const isParent = item.role === 'parent';
  const isTeacher = item.role === 'teacher';
  const canMessage = item.role !== 'student';
  const isFromStudent = item.fromStudent;

  return (
    <View style={[styles.card, !item.isActive && styles.cardInactive]}>
      <TouchableOpacity style={styles.cardMain} onPress={() => onEdit(item)} activeOpacity={0.85}>
        <View style={[styles.avatar, !item.isActive && styles.avatarInactive]}>
          <Text style={styles.avatarText}>{item.name?.charAt(0)?.toUpperCase()}</Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={[styles.cardName, !item.isActive && styles.textMuted]}>
            {item.name} {isFromStudent && <Text style={styles.studentBadge}>🎒</Text>}
          </Text>
          <Text style={styles.cardEmail} numberOfLines={1}>{item.email}</Text>
          {item.phone ? <Text style={styles.cardPhone}>{item.phone}</Text> : null}
          {isParent && (
            <Text style={styles.childrenCount}>
              🎒 {item.children?.length || 0} enfant{(item.children?.length || 0) > 1 ? 's' : ''} affecté{(item.children?.length || 0) > 1 ? 's' : ''}
            </Text>
          )}
          {item.assignedClass ? (
            <Text style={styles.classTag}>🏫 Classe {item.assignedClass}</Text>
          ) : null}
        </View>
        <View style={styles.cardRight}>
          <RoleTag role={item.role} />
          <TouchableOpacity
            style={[styles.toggleBtn, item.isActive ? styles.toggleActive : styles.toggleInactive]}
            onPress={() => onToggle(item)}
          >
            <Text style={styles.toggleText}>{item.isActive ? 'Actif' : 'Inactif'}</Text>
          </TouchableOpacity>
          {isSuperAdmin && item.role !== 'superadmin' && !item.fromStudent && (
            <TouchableOpacity style={styles.deleteBtn} onPress={() => onDelete(item)}>
              <Text style={styles.deleteText}>🗑️</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>

      {(isParent || isTeacher || canMessage) && (
        <View style={styles.actions}>
          {isParent && (
            <TouchableOpacity style={[styles.actionBtn, styles.actionAssign]} onPress={onAssign}>
              <Text style={styles.actionText}>🎒 Affecter élèves</Text>
            </TouchableOpacity>
          )}
          {isTeacher && (
            <TouchableOpacity style={[styles.actionBtn, styles.actionAssign]} onPress={onAssignTeacher}>
              <Text style={styles.actionText}>🎒 Affecter élèves</Text>
            </TouchableOpacity>
          )}
          {canMessage && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionMsg, !isParent && !isTeacher && { flex: 1 }]}
              onPress={onMessage}
            >
              <Text style={styles.actionText}>💬 Message</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

export default function AdminUsersScreen({ navigation }) {
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isSuperAdmin = user?.role === 'superadmin';

  const { data: usersData = {}, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get('/users').then(r => r.data),
  });

  const { data: stats = {} } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get('/users/stats/dashboard').then(r => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: (user) => api.put(`/users/${user._id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries(['admin-users']),
    onError: (err) => Alert.alert('Erreur', err.response?.data?.message || 'Échec'),
  });

  const deleteMutation = useMutation({
    mutationFn: (userId) => api.delete(`/users/${userId}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-users']);
      Alert.alert('Succès', 'Utilisateur supprimé.');
    },
    onError: (err) => Alert.alert('Erreur', err.response?.data?.message || 'Échec de suppression'),
  });

  const handleToggle = (user) => {
    if (user.fromStudent) {
      // Pour les étudiants, toggle le Student
      Alert.alert(
        user.isActive ? 'Désactiver' : 'Activer',
        `${user.isActive ? 'Désactiver' : 'Activer'} l'élève ${user.name} ?`,
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Confirmer', onPress: () => {
            api.put(`/students/${user.studentProfile}`, { isActive: !user.isActive })
              .then(() => queryClient.invalidateQueries(['admin-users']))
              .catch(err => Alert.alert('Erreur', err.response?.data?.message || 'Échec'));
          }},
        ]
      );
      return;
    }

    Alert.alert(
      user.isActive ? 'Désactiver' : 'Activer',
      `${user.isActive ? 'Désactiver' : 'Activer'} le compte de ${user.name} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Confirmer', onPress: () => toggleMutation.mutate(user) },
      ]
    );
  };

  const handleDelete = (user) => {
    Alert.alert(
      'Supprimer utilisateur',
      `Êtes-vous sûr de vouloir supprimer ${user.name} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => deleteMutation.mutate(user._id) },
      ]
    );
  };

  const startConvMutation = useMutation({
    mutationFn: (participantId) =>
      api.post('/messages/conversations', { participantId }).then(r => r.data),
    onSuccess: (conversation) => {
      navigation.navigate('Messages', { screen: 'Chat', params: { conversation } });
    },
    onError: () => Alert.alert('Erreur', "Impossible d'ouvrir la conversation."),
  });

  const handleEdit = (user) => {
    if (user.fromStudent) {
      Alert.alert('Élève', 'Les élèves sont gérés via la section Élèves.', [
        { text: 'OK' },
      ]);
      return;
    }
    navigation.navigate('AddUser', { editUser: user });
  };

  const handleMessage = (user) => {
    Alert.alert('💬 Discussion', `Ouvrir une discussion avec ${user.name} ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Ouvrir', onPress: () => startConvMutation.mutate(user._id) },
    ]);
  };

  const users = (usersData.users || []).filter(u => !u.fromStudent);
  const filtered = users
    .filter(u => roleFilter === 'all' || u.role === roleFilter)
    .filter(u =>
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
    );

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      {/* Stats */}
      <View style={styles.statsRow}>
        {[
          { label: 'Élèves',       val: stats.totalStudents },
          { label: 'Parents',      val: stats.totalParents  },
          { label: 'Enseignants',  val: stats.totalTeachers },
          { label: 'Actifs (7j)',  val: stats.activeUsers, green: true },
        ].map((s, i) => (
          <View key={i} style={styles.statBox}>
            <Text style={[styles.statNum, s.green && { color: '#28a745' }]}>{s.val ?? '—'}</Text>
            <Text style={styles.statLbl}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Recherche */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un utilisateur..."
          placeholderTextColor="#aaa"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ color: '#aaa', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filtres */}
      <View style={styles.filtersWrap}>
        {ROLES.map(r => (
          <TouchableOpacity
            key={r.key}
            style={[styles.filterBtn, roleFilter === r.key && { backgroundColor: r.color }]}
            onPress={() => setRoleFilter(r.key)}
          >
            <Text style={[styles.filterText, roleFilter === r.key && { color: '#fff' }]}>{r.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={u => u._id}
        renderItem={({ item }) => (
          <UserCard
            item={item}
            onToggle={handleToggle}
            onEdit={handleEdit}
            onAssign={() => navigation.navigate('AssignStudent', { parent: item })}
            onAssignTeacher={() => navigation.navigate('AssignStudentToTeacher', { teacher: item })}
            onMessage={() => handleMessage(item)}
            onDelete={handleDelete}
            isSuperAdmin={isSuperAdmin}
          />
        )}
        contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6C63FF" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>Aucun utilisateur trouvé</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddUser', {})}
        activeOpacity={0.85}
      >
        <Text style={styles.fabText}>+ Ajouter</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f8f7ff' },
  statsRow:         { flexDirection: 'row', backgroundColor: '#fff', paddingVertical: 14, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: '#eee' },
  statBox:          { flex: 1, alignItems: 'center' },
  statNum:          { fontSize: 20, fontWeight: '800', color: '#6C63FF' },
  statLbl:          { fontSize: 10, color: '#aaa', marginTop: 2, textAlign: 'center' },
  searchWrap:       { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, marginTop: 12, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#eee' },
  searchIcon:       { fontSize: 16, marginRight: 8 },
  searchInput:      { flex: 1, paddingVertical: 11, fontSize: 14, color: '#333' },
  filtersWrap:      { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, gap: 6, flexWrap: 'wrap' },
  filterBtn:        { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#f0f0f0' },
  filterText:       { fontSize: 12, color: '#666', fontWeight: '600' },
  card:             { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6 },
  cardInactive:     { opacity: 0.55 },
  cardMain:         { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  avatar:           { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  avatarInactive:   { backgroundColor: '#ccc' },
  avatarText:       { fontSize: 18, fontWeight: '800', color: '#fff' },
  cardInfo:         { flex: 1 },
  cardName:         { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  cardEmail:        { fontSize: 12, color: '#888', marginTop: 1 },
  cardPhone:        { fontSize: 11, color: '#aaa', marginTop: 1 },
  childrenCount:    { fontSize: 11, color: '#17a2b8', marginTop: 3, fontWeight: '600' },
  classTag:         { fontSize: 11, color: '#28a745', marginTop: 3, fontWeight: '600' },
  textMuted:        { color: '#bbb' },
  studentBadge:     { fontSize: 12, color: '#fd7e14' },
  cardRight:        { alignItems: 'flex-end', gap: 6 },
  roleTag:          { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  roleTagText:      { fontSize: 11, fontWeight: '700' },
  toggleBtn:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  toggleActive:     { backgroundColor: '#e8f5e9' },
  toggleInactive:   { backgroundColor: '#fdecea' },
  toggleText:       { fontSize: 11, fontWeight: '700', color: '#555' },
  actions:          { flexDirection: 'row', borderTopWidth: 1, borderColor: '#f5f5f5' },
  actionBtn:        { flex: 1, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  actionAssign:     { backgroundColor: '#f0f9ff', borderRightWidth: 1, borderColor: '#f5f5f5' },
  actionMsg:        { backgroundColor: '#f8f7ff' },
  actionText:       { fontSize: 12, fontWeight: '700', color: '#555' },
  empty:            { alignItems: 'center', paddingTop: 60 },
  emptyIcon:        { fontSize: 48, marginBottom: 12 },
  emptyText:        { fontSize: 16, color: '#999' },
  fab:              { position: 'absolute', bottom: 24, right: 20, backgroundColor: '#6C63FF', borderRadius: 28, paddingHorizontal: 22, paddingVertical: 14, elevation: 6, shadowColor: '#6C63FF', shadowOpacity: 0.4, shadowRadius: 12 },
  fabText:          { color: '#fff', fontSize: 15, fontWeight: '800' },
});
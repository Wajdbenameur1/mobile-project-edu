import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, TextInput,
} from 'react-native';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

const ROLE_CONFIG = {
  parent:     { label: 'Parent',      icon: '👪', color: '#17a2b8', bg: '#e0f7fa' },
  teacher:    { label: 'Teacher',     icon: '👨‍🏫', color: '#28a745', bg: '#e8f5e9' },
  admin:      { label: 'Admin',       icon: '🛡️', color: '#fd7e14', bg: '#fff3e0' },
  superadmin: { label: 'Super Admin', icon: '👑', color: '#6C63FF', bg: '#f0eeff' },
  student:    { label: 'Student',     icon: '🎒', color: '#888',    bg: '#f0f0f0' },
};

const FILTERS = [
  { key: 'all',     label: 'All'      },
  { key: 'teacher', label: 'Teachers' },
  { key: 'parent',  label: 'Parents'  },
  { key: 'admin',   label: 'Admins'   },
];

export default function NewConversationScreen({ navigation, route }) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const currentUser = useAuthStore(s => s.user);
  const allowedRoles = route.params?.allowedRoles || null;

  const { data: usersData = {}, isLoading } = useQuery({
    queryKey: ['chat-users-list'],
    queryFn: () => api.get('/users/chat/list').then(r => r.data),
  });

  const startMutation = useMutation({
    mutationFn: (participantId) =>
      api.post('/messages/conversations', { participantId }).then(r => r.data),
    onSuccess: (conversation) => {
      navigation.navigate('Chat', { conversation });
    },
  });

  const users = (usersData.users || []).filter(u => {
    if (allowedRoles && !allowedRoles.includes(u.role)) return false;
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchSearch = !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      {/* Recherche */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search a user..."
          placeholderTextColor="#bbb"
          value={search}
          onChangeText={setSearch}
          autoFocus
        />
      </View>

      {/* Filtres */}
      <View style={styles.filtersRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterBtn, roleFilter === f.key && styles.filterBtnActive]}
            onPress={() => setRoleFilter(f.key)}
          >
            <Text style={[styles.filterText, roleFilter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.count}>{users.length} user{users.length !== 1 ? 's' : ''}</Text>

      <FlatList
        data={users}
        keyExtractor={u => u._id}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 30, gap: 10 }}
        renderItem={({ item }) => {
          const rc = ROLE_CONFIG[item.role] || ROLE_CONFIG.admin;
          const isLoading = startMutation.isPending && startMutation.variables === item._id;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => startMutation.mutate(item._id)}
              activeOpacity={0.85}
              disabled={startMutation.isPending}
            >
              <View style={styles.avatarWrap}>
                <View style={[styles.avatar, { backgroundColor: rc.color }]}>
                  <Text style={styles.avatarText}>{item.name?.charAt(0)?.toUpperCase()}</Text>
                </View>
                <View style={styles.onlineDot} />
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.email} numberOfLines={1}>{item.email}</Text>
                {item.assignedClass ? (
                  <Text style={styles.meta}>🏫 Class {item.assignedClass}</Text>
                ) : null}
              </View>
              <View style={styles.right}>
                <View style={[styles.roleBadge, { backgroundColor: rc.bg }]}>
                  <Text style={[styles.roleText, { color: rc.color }]}>{rc.icon} {rc.label}</Text>
                </View>
                {isLoading
                  ? <ActivityIndicator size="small" color="#6C63FF" style={{ marginTop: 8 }} />
                  : <Text style={styles.arrow}>💬</Text>
                }
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>No users found</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#f8f7ff' },

  searchWrap:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 14, marginBottom: 8, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#eee' },
  searchIcon:     { fontSize: 15, marginRight: 8 },
  searchInput:    { flex: 1, paddingVertical: 12, fontSize: 14, color: '#333' },

  filtersRow:     { flexDirection: 'row', paddingHorizontal: 14, gap: 8, flexWrap: 'wrap', marginBottom: 6 },
  filterBtn:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#f0f0f0' },
  filterBtnActive:{ backgroundColor: '#6C63FF' },
  filterText:     { fontSize: 12, color: '#666', fontWeight: '600' },
  filterTextActive:{ color: '#fff' },

  count:          { fontSize: 12, color: '#aaa', paddingHorizontal: 16, marginBottom: 8 },

  card:           { backgroundColor: '#fff', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6 },
  avatarWrap:     { position: 'relative' },
  avatar:         { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText:     { fontSize: 19, fontWeight: '800', color: '#fff' },
  onlineDot:      { position: 'absolute', bottom: 1, right: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: '#28a745', borderWidth: 2, borderColor: '#fff' },
  info:           { flex: 1 },
  name:           { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  email:          { fontSize: 12, color: '#888', marginTop: 1 },
  meta:           { fontSize: 11, color: '#aaa', marginTop: 2 },
  right:          { alignItems: 'flex-end', gap: 6 },
  roleBadge:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  roleText:       { fontSize: 11, fontWeight: '700' },
  arrow:          { fontSize: 18, marginTop: 4 },

  empty:          { alignItems: 'center', paddingTop: 60 },
  emptyIcon:      { fontSize: 48, marginBottom: 12 },
  emptyText:      { fontSize: 16, color: '#999' },
});
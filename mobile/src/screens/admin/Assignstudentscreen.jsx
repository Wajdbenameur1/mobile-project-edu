// AssignStudentScreen.jsx
import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

export default function AssignStudentScreen({ route, navigation }) {
  const { parent } = route.params;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['all-students'],
    queryFn: () => api.get('/students').then(r => r.data),
  });

  const existingIds = (parent.children || []).map(c =>
    typeof c === 'object' ? c._id : c
  );

  const [selected, setSelected] = useState(new Set(existingIds));

  const toggle = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // Mutation avec synchronisation complète
  const saveMutation = useMutation({
    mutationFn: async () => {
      const selectedArray = Array.from(selected);

      const response = await api.post('/students/sync-parents', {
        parentId: parent._id,
        studentIds: selectedArray,
      });

      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['admin-users']);
      queryClient.invalidateQueries(['all-students']);
      queryClient.invalidateQueries(['student']);

      Toast.show({
        type: 'success',
        text1: '✅ Succès',
        text2: `${data.studentCount} élève(s) ont été affectés à ${parent.name}`,
      });
      navigation.goBack();
    },
    onError: (err) => {
      console.error(err);
      Toast.show({
        type: 'error',
        text1: 'Erreur',
        text2: err.response?.data?.message || 'Impossible d’enregistrer les affectations',
      });
    },
  });

  const filtered = students.filter(s =>
    !search ||
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
    s.class?.toLowerCase().includes(search.toLowerCase())
  );

  const hasChanged = selected.size !== existingIds.length ||
    existingIds.some(id => !selected.has(id)) ||
    [...selected].some(id => !existingIds.includes(id));

  if (isLoading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.parentBanner}>
        <View style={styles.parentAvatar}>
          <Text style={styles.parentAvatarText}>{parent.name?.charAt(0)?.toUpperCase()}</Text>
        </View>
        <View>
          <Text style={styles.parentLabel}>Affecter des élèves à</Text>
          <Text style={styles.parentName}>{parent.name}</Text>
          <Text style={styles.parentSub}>
            {selected.size} élève{selected.size !== 1 ? 's' : ''} sélectionné{selected.size !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par nom ou classe..."
          placeholderTextColor="#bbb"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ fontSize: 16, color: '#aaa', marginLeft: 8 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={s => s._id}
        contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 110 }}
        renderItem={({ item }) => {
          const isSelected = selected.has(item._id);
          return (
            <TouchableOpacity
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => toggle(item._id)}
              activeOpacity={0.8}
            >
              <View style={[styles.avatar, isSelected && styles.avatarSelected]}>
                <Text style={styles.avatarText}>{item.gender === 'female' ? '👧' : '👦'}</Text>
              </View>
              <View style={styles.info}>
                <Text style={[styles.name, isSelected && styles.nameSelected]}>
                  {item.firstName} {item.lastName}
                </Text>
                <View style={styles.tags}>
                  <View style={styles.tag}><Text style={styles.tagText}>🏫 {item.class}</Text></View>
                  {item.teacher?.name && (
                    <View style={styles.tag}><Text style={styles.tagText}>👨‍🏫 {item.teacher.name}</Text></View>
                  )}
                </View>
              </View>
              <View style={[styles.checkbox, isSelected && styles.checkboxOn]}>
                {isSelected && <Text style={styles.checkMark}>✓</Text>}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Aucun résultat pour "{search}"</Text>
          </View>
        }
      />

      {hasChanged && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveBtn, saveMutation.isPending && styles.saveBtnDisabled]}
            onPress={() => {
              Alert.alert(
                'Confirmer',
                `Affecter ${selected.size} élève(s) à ${parent.name} ?`,
                [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Enregistrer', onPress: () => saveMutation.mutate() },
                ]
              );
            }}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>
                💾 Enregistrer ({selected.size} élève{selected.size !== 1 ? 's' : ''})
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f7ff' },
  parentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6C63FF',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 14,
  },
  parentAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  parentAvatarText: { fontSize: 24, fontWeight: '800', color: '#fff' },
  parentLabel: { fontSize: 11, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase', letterSpacing: 0.5 },
  parentName: { fontSize: 18, fontWeight: '800', color: '#fff' },
  parentSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 14,
    marginVertical: 12,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#eee',
  },
  searchIcon: { fontSize: 15, marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: '#333' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 2,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardSelected: { borderColor: '#6C63FF', backgroundColor: '#f0eeff' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' },
  avatarSelected: { backgroundColor: '#e0dbff' },
  avatarText: { fontSize: 22 },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  nameSelected: { color: '#6C63FF' },
  tags: { flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  tag: { backgroundColor: '#f5f5f5', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 11, color: '#666' },
  checkbox: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ddd', alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  checkMark: { color: '#fff', fontSize: 13, fontWeight: '800' },

  empty: { alignItems: 'center', paddingTop: 80 },
  emptyText: { fontSize: 16, color: '#999' },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 14,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#eee',
  },
  saveBtn: { backgroundColor: '#6C63FF', borderRadius: 14, padding: 16, alignItems: 'center' },
  saveBtnDisabled: { backgroundColor: '#bbb' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
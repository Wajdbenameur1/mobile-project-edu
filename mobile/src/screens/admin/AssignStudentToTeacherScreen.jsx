import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, TextInput,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

export default function AssignStudentToTeacherScreen({ route, navigation }) {
  const { teacher } = route.params;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['all-students'],
    queryFn: () => api.get('/students').then(r => r.data),
  });

  // Élèves déjà assignés à cet enseignant
  const existingIds = students
    .filter(s => {
      const tid = typeof s.teacher === 'object' ? s.teacher?._id : s.teacher;
      return tid === teacher._id;
    })
    .map(s => s._id);

  const [selected, setSelected] = useState(new Set(existingIds));

  const toggle = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      api.post('/students/sync-teacher', {
        teacherId: teacher._id,
        studentIds: Array.from(selected),
      }).then(r => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries(['all-students']);
      queryClient.invalidateQueries(['admin-users']);
      Toast.show({
        type: 'success',
        text1: '✅ Success',
        text2: `${data.studentCount} student(s) assigned to ${teacher.name}`,
      });
      navigation.goBack();
    },
    onError: (err) => {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: err.response?.data?.message || 'Could not save',
      });
    },
  });

  const filtered = students.filter(s =>
    !search ||
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
    s.class?.toLowerCase().includes(search.toLowerCase())
  );

  const hasChanged =
    selected.size !== existingIds.length ||
    existingIds.some(id => !selected.has(id)) ||
    [...selected].some(id => !existingIds.includes(id));

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#28a745" />;

  return (
    <View style={styles.container}>
      <View style={styles.banner}>
        <View style={styles.bannerAvatar}>
          <Text style={styles.bannerAvatarText}>{teacher.name?.charAt(0)?.toUpperCase()}</Text>
        </View>
        <View>
          <Text style={styles.bannerLabel}>Assign students to</Text>
          <Text style={styles.bannerName}>{teacher.name}</Text>
          {teacher.assignedClass && (
            <Text style={styles.bannerSub}>🏫 Class {teacher.assignedClass}</Text>
          )}
          <Text style={styles.bannerSub}>
            {selected.size} student{selected.size !== 1 ? 's' : ''} selected
          </Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Text>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or class..."
          placeholderTextColor="#bbb"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ color: '#aaa' }}>✕</Text>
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
                  {item.parents?.length > 0 && (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>👪 {item.parents.length} parent{item.parents.length > 1 ? 's' : ''}</Text>
                    </View>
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
          <View style={{ alignItems: 'center', paddingTop: 80 }}>
            <Text style={{ color: '#999' }}>No results</Text>
          </View>
        }
      />

      {hasChanged && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveBtn, saveMutation.isPending && { backgroundColor: '#bbb' }]}
            onPress={() => Alert.alert(
              'Confirm',
              `Assign ${selected.size} student(s) to ${teacher.name}?`,
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Save', onPress: () => saveMutation.mutate() },
              ]
            )}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.saveBtnText}>💾 Save ({selected.size} student{selected.size !== 1 ? 's' : ''})</Text>
            }
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#f8f7ff' },
  banner:         { flexDirection: 'row', alignItems: 'center', backgroundColor: '#28a745', paddingHorizontal: 18, paddingVertical: 16, gap: 14 },
  bannerAvatar:   { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  bannerAvatarText: { fontSize: 24, fontWeight: '800', color: '#fff' },
  bannerLabel:    { fontSize: 11, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase' },
  bannerName:     { fontSize: 18, fontWeight: '800', color: '#fff' },
  bannerSub:      { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  searchWrap:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 14, marginVertical: 12, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#eee', gap: 8 },
  searchInput:    { flex: 1, paddingVertical: 11, fontSize: 14, color: '#333' },
  card:           { backgroundColor: '#fff', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 2, borderWidth: 1.5, borderColor: 'transparent' },
  cardSelected:   { borderColor: '#28a745', backgroundColor: '#f0fff4' },
  avatar:         { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' },
  avatarSelected: { backgroundColor: '#d4edda' },
  avatarText:     { fontSize: 22 },
  info:           { flex: 1 },
  name:           { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  nameSelected:   { color: '#28a745' },
  tags:           { flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  tag:            { backgroundColor: '#f5f5f5', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  tagText:        { fontSize: 11, color: '#666' },
  checkbox:       { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#ddd', alignItems: 'center', justifyContent: 'center' },
  checkboxOn:     { backgroundColor: '#28a745', borderColor: '#28a745' },
  checkMark:      { color: '#fff', fontSize: 13, fontWeight: '800' },
  footer:         { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#eee' },
  saveBtn:        { backgroundColor: '#28a745', borderRadius: 14, padding: 16, alignItems: 'center' },
  saveBtnText:    { color: '#fff', fontSize: 16, fontWeight: '700' },
});

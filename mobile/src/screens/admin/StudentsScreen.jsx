import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api, { API_BASE_URL } from '../../services/api';

const API_URL = API_BASE_URL;

function StudentItem({ student, onPress }) {
  return (
    <TouchableOpacity style={styles.item} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.avatar}>
        {student.profilePhoto
          ? <Image source={{ uri: `${API_URL}${student.profilePhoto}` }} style={styles.avatarImg} />
          : <Text style={styles.avatarInitial}>{student.firstName[0]}{student.lastName[0]}</Text>
        }
      </View>
      <View style={styles.info}>
        <Text style={styles.name}>{student.firstName} {student.lastName}</Text>
        <Text style={styles.meta}>🏫 {student.class}  ·  📊 Avg. {student.averageScore?.toFixed(1) || '—'}/20</Text>
        <Text style={styles.teacher}>👨‍🏫 {student.teacher?.name || 'Not assigned'}</Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );
}

export default function StudentsScreen({ navigation }) {
  const [search, setSearch] = useState('');
  const authUser = useAuthStore(s => s.user);
  const isTeacher = authUser?.role === 'teacher';

  const { data: students = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get('/students').then(r => r.data),
  });

  // L'enseignant ne voit que ses élèves affectés
  const myStudents = isTeacher
    ? students.filter(s => {
        const tid = typeof s.teacher === 'object' ? s.teacher?._id : s.teacher;
        return tid === authUser._id;
      })
    : students;

  const filtered = search
    ? myStudents.filter(s =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
        s.class?.toLowerCase().includes(search.toLowerCase())
      )
    : myStudents;

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      {/* Barre de recherche */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search a student or class…"
          placeholderTextColor="#aaa"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <Text style={styles.count}>{filtered.length} student{filtered.length !== 1 ? 's' : ''}</Text>

      <FlatList
        data={filtered}
        keyExtractor={(s) => s._id}
        renderItem={({ item }) => (
          <StudentItem
            student={item}
            onPress={() => navigation.navigate('StudentDetail', { student: item })}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6C63FF" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👨‍🎓</Text>
            <Text style={styles.emptyText}>No students found</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f7ff' },
  searchBar:    { flexDirection: 'row', alignItems: 'center', margin: 12, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, elevation: 2, gap: 8 },
  searchIcon:   { fontSize: 16 },
  searchInput:  { flex: 1, fontSize: 14, color: '#333' },
  clearBtn:     { fontSize: 16, color: '#aaa', padding: 4 },
  count:        { fontSize: 12, color: '#888', marginLeft: 16, marginBottom: 6 },
  item:         { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 14, gap: 12 },
  avatar:       { width: 50, height: 50, borderRadius: 25, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  avatarImg:    { width: 50, height: 50, borderRadius: 25 },
  avatarInitial:{ color: '#fff', fontSize: 16, fontWeight: '700' },
  info:         { flex: 1 },
  name:         { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  meta:         { fontSize: 12, color: '#888', marginTop: 2 },
  teacher:      { fontSize: 12, color: '#6C63FF', marginTop: 2 },
  arrow:        { fontSize: 22, color: '#ccc' },
  separator:    { height: 1, backgroundColor: '#f0f0f0', marginLeft: 76 },
  empty:        { alignItems: 'center', paddingTop: 60 },
  emptyIcon:    { fontSize: 48, marginBottom: 12 },
  emptyText:    { fontSize: 16, color: '#999' },
});

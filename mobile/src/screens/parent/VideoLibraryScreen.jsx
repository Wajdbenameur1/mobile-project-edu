import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';

function VideoCard({ item, onPress }) {
  const duration = item.duration
    ? `${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, '0')}`
    : '—';
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.thumbnail}>
        {item.thumbnailUrl
          ? <Image source={{ uri: item.thumbnailUrl }} style={styles.thumbnailImg} />
          : <View style={styles.thumbnailPlaceholder}><Text style={styles.thumbnailIcon}>▶</Text></View>
        }
        <View style={styles.durationBadge}>
          <Text style={styles.durationText}>{duration}</Text>
        </View>
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.subject}>{item.subject}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>👁 {item.views} vues</Text>
          <Text style={styles.metaText}>
            {new Date(item.createdAt).toLocaleDateString('fr-FR')}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function VideoLibraryScreen({ navigation }) {
  const [selectedSubject, setSelectedSubject] = useState('Tous');

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ['videos'],
    queryFn: () => api.get('/videos').then(r => r.data),
  });

  const subjects = ['Tous', ...new Set(videos.map(v => v.subject).filter(Boolean))];
  const filtered = selectedSubject === 'Tous'
    ? videos
    : videos.filter(v => v.subject === selectedSubject);

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      {/* Filtre matières */}
      <View style={styles.subjectsWrap}>
        <FlatList
          horizontal showsHorizontalScrollIndicator={false}
          data={subjects}
          keyExtractor={(s) => s}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.subjectBtn, selectedSubject === item && styles.subjectBtnActive]}
              onPress={() => setSelectedSubject(item)}
            >
              <Text style={[styles.subjectBtnText, selectedSubject === item && styles.subjectBtnTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(v) => v._id}
        renderItem={({ item }) => (
          <VideoCard
            item={item}
            onPress={() => navigation.navigate('VideoPlayer', { video: item })}
          />
        )}
        contentContainerStyle={{ padding: 14, gap: 14 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🎬</Text>
            <Text style={styles.emptyText}>Aucune vidéo disponible</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:           { flex: 1, backgroundColor: '#f8f7ff' },
  subjectsWrap:        { backgroundColor: '#fff', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#eee' },
  subjectBtn:          { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0' },
  subjectBtnActive:    { backgroundColor: '#6C63FF' },
  subjectBtnText:      { fontSize: 13, color: '#666', fontWeight: '500' },
  subjectBtnTextActive:{ color: '#fff' },
  card:                { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8 },
  thumbnail:           { width: '100%', height: 180, backgroundColor: '#1a1a2e', position: 'relative' },
  thumbnailImg:        { width: '100%', height: '100%', resizeMode: 'cover' },
  thumbnailPlaceholder:{ flex: 1, alignItems: 'center', justifyContent: 'center' },
  thumbnailIcon:       { fontSize: 48, color: '#6C63FF' },
  durationBadge:       { position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  durationText:        { color: '#fff', fontSize: 12, fontWeight: '600' },
  info:                { padding: 14 },
  title:               { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  subject:             { fontSize: 12, color: '#6C63FF', fontWeight: '600', marginBottom: 8 },
  meta:                { flexDirection: 'row', justifyContent: 'space-between' },
  metaText:            { fontSize: 12, color: '#888' },
  empty:               { alignItems: 'center', paddingTop: 60 },
  emptyIcon:           { fontSize: 48, marginBottom: 12 },
  emptyText:           { fontSize: 16, color: '#999' },
});

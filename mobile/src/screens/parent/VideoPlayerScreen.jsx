import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import api, { API_BASE_URL } from '../../services/api';

const API_URL = API_BASE_URL;

export default function VideoPlayerScreen({ route }) {
  const { video } = route.params;
  const videoUrl = video.videoUrl.startsWith('http')
    ? video.videoUrl
    : `${API_URL}${video.videoUrl}`;

  const player = useVideoPlayer(videoUrl, (p) => {
    p.loop = false;
  });

  // Incrémenter les vues une seule fois à l'ouverture
  useEffect(() => {
    api.post(`/videos/${video._id}/view`).catch(() => {});
  }, [video._id]);

  return (
    <ScrollView style={styles.container}>
      <VideoView
        style={styles.player}
        player={player}
        allowsFullscreen
        allowsPictureInPicture
      />
      <View style={styles.info}>
        <View style={styles.subjectBadge}>
          <Text style={styles.subjectText}>{video.subject}</Text>
        </View>
        <Text style={styles.title}>{video.title}</Text>
        {video.description ? <Text style={styles.desc}>{video.description}</Text> : null}
        <View style={styles.meta}>
          <Text style={styles.metaText}>👤 {video.uploadedBy?.name}</Text>
          <Text style={styles.metaText}>👁 {video.views} vues</Text>
          <Text style={styles.metaText}>📅 {new Date(video.createdAt).toLocaleDateString('fr-FR')}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#000' },
  player:      { width: '100%', height: 240, backgroundColor: '#000' },
  info:        { backgroundColor: '#fff', padding: 18 },
  subjectBadge:{ alignSelf: 'flex-start', backgroundColor: '#f0eeff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginBottom: 10 },
  subjectText: { color: '#6C63FF', fontSize: 12, fontWeight: '700' },
  title:       { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  desc:        { fontSize: 14, color: '#555', lineHeight: 20, marginBottom: 12 },
  meta:        { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metaText:    { fontSize: 13, color: '#888' },
});

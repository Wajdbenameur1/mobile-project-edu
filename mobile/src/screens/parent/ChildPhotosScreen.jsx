import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, Image, StyleSheet, TouchableOpacity,
  Modal, Dimensions, ActivityIndicator, StatusBar, ScrollView,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api, { API_BASE_URL } from '../../services/api';

const { width, height } = Dimensions.get('window');
const COLS = 2;
const GAP = 12;
const CARD_W = (width - GAP * 3) / COLS;

function photoUrl(url) {
  if (!url) return null;
  return url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function ChildPhotosScreen() {
  const { user } = useAuthStore();
  const [selectedChild, setSelectedChild] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  const { data: children = [], isLoading: loadingChildren } = useQuery({
    queryKey: ['my-students'],
    queryFn: () => api.get('/students').then(r => r.data),
  });

  useEffect(() => {
    if (children.length > 0 && !selectedChild) {
      setSelectedChild(children[0]._id);
    }
  }, [children]);

  const { data: photos = [], isLoading: loadingPhotos } = useQuery({
    queryKey: ['photos', selectedChild],
    queryFn: () => api.get(`/photos/${selectedChild}`).then(r => r.data),
    enabled: !!selectedChild,
  });

  const activeChild = children.find(c => c._id === selectedChild);

  if (loadingChildren) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>📸 Photos</Text>
        {activeChild && (
          <Text style={styles.headerSub}>{activeChild.firstName} {activeChild.lastName}</Text>
        )}
      </View>

      {/* Child selector */}
      {children.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.childBar}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingVertical: 10 }}
        >
          {children.map(child => {
            const active = selectedChild === child._id;
            return (
              <TouchableOpacity
                key={child._id}
                style={[styles.childChip, active && styles.childChipActive]}
                onPress={() => setSelectedChild(child._id)}
                activeOpacity={0.8}
              >
                <View style={[styles.childAvatar, active && styles.childAvatarActive]}>
                  <Text style={styles.childAvatarText}>
                    {child.firstName?.[0]}{child.lastName?.[0]}
                  </Text>
                </View>
                <Text style={[styles.childName, active && styles.childNameActive]}>
                  {child.firstName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Photo count */}
      {!loadingPhotos && photos.length > 0 && (
        <Text style={styles.photoCount}>{photos.length} photo{photos.length > 1 ? 's' : ''}</Text>
      )}

      {/* Grid */}
      {loadingPhotos ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6C63FF" />
        </View>
      ) : (
        <FlatList
          data={photos}
          keyExtractor={p => p._id}
          numColumns={COLS}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={{ gap: GAP }}
          ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setLightbox(item)}
              activeOpacity={0.9}
            >
              <Image
                source={{ uri: photoUrl(item.photoUrl) }}
                style={styles.cardImg}
                resizeMode="cover"
              />
              <View style={styles.cardOverlay}>
                {item.caption ? (
                  <Text style={styles.cardCaption} numberOfLines={1}>{item.caption}</Text>
                ) : null}
                <Text style={styles.cardDate}>{formatDate(item.takenAt || item.createdAt)}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🖼️</Text>
              <Text style={styles.emptyTitle}>No photos yet</Text>
              <Text style={styles.emptySub}>Photos sent by the teacher will appear here</Text>
            </View>
          }
        />
      )}

      {/* Lightbox */}
      <Modal
        visible={!!lightbox}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLightbox(null)}
      >
        <View style={styles.lbBg}>
          <TouchableOpacity style={styles.lbClose} onPress={() => setLightbox(null)}>
            <Text style={styles.lbCloseText}>✕</Text>
          </TouchableOpacity>

          {lightbox && (
            <>
              <Image
                source={{ uri: photoUrl(lightbox.photoUrl) }}
                style={styles.lbImg}
                resizeMode="contain"
              />
              <View style={styles.lbInfo}>
                {lightbox.caption ? (
                  <Text style={styles.lbCaption}>{lightbox.caption}</Text>
                ) : null}
                <View style={styles.lbMeta}>
                  <Text style={styles.lbDate}>📅 {formatDate(lightbox.takenAt || lightbox.createdAt)}</Text>
                  {lightbox.uploadedBy?.name && (
                    <Text style={styles.lbTeacher}>👨‍🏫 {lightbox.uploadedBy.name}</Text>
                  )}
                </View>
              </View>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f8f7ff' },
  center:           { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header:           { backgroundColor: '#6C63FF', paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20 },
  headerTitle:      { fontSize: 24, fontWeight: '800', color: '#fff' },
  headerSub:        { fontSize: 14, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  childBar:         { backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#f0f0f0', maxHeight: 80 },
  childChip:        { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 30, backgroundColor: '#f5f5f5' },
  childChipActive:  { backgroundColor: '#f0eeff' },
  childAvatar:      { width: 32, height: 32, borderRadius: 16, backgroundColor: '#ddd', alignItems: 'center', justifyContent: 'center' },
  childAvatarActive:{ backgroundColor: '#6C63FF' },
  childAvatarText:  { fontSize: 12, fontWeight: '700', color: '#fff' },
  childName:        { fontSize: 13, fontWeight: '600', color: '#666' },
  childNameActive:  { color: '#6C63FF' },

  photoCount:       { fontSize: 12, color: '#aaa', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },

  grid:             { padding: GAP, paddingBottom: 40 },
  card:             { width: CARD_W, height: CARD_W * 1.15, borderRadius: 16, overflow: 'hidden', backgroundColor: '#eee', elevation: 4, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  cardImg:          { width: '100%', height: '100%' },
  cardOverlay:      { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 8 },
  cardCaption:      { fontSize: 12, fontWeight: '600', color: '#fff', marginBottom: 2 },
  cardDate:         { fontSize: 10, color: 'rgba(255,255,255,0.8)' },

  empty:            { alignItems: 'center', paddingTop: 80, paddingHorizontal: 40 },
  emptyEmoji:       { fontSize: 56, marginBottom: 16 },
  emptyTitle:       { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  emptySub:         { fontSize: 14, color: '#aaa', textAlign: 'center', lineHeight: 20 },

  lbBg:            { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  lbClose:         { position: 'absolute', top: 52, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  lbCloseText:     { color: '#fff', fontSize: 18, fontWeight: '700' },
  lbImg:           { width: width, height: height * 0.65 },
  lbInfo:          { position: 'absolute', bottom: 60, left: 0, right: 0, paddingHorizontal: 24 },
  lbCaption:       { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 10, textAlign: 'center' },
  lbMeta:          { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  lbDate:          { fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  lbTeacher:       { fontSize: 13, color: 'rgba(255,255,255,0.7)' },
});

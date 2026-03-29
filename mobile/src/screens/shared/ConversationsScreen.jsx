import React, { useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { getSocket } from '../../services/socket';

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(dateStr).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

function ConvCard({ item, currentUserId, onPress }) {
  const other = item.participants?.find(p => p._id !== currentUserId) || item.participants?.[0];
  const lastMsg = item.lastMessage;
  const unread = lastMsg && !lastMsg.readBy?.includes(currentUserId) && lastMsg.sender?._id !== currentUserId;

  const roleColors = {
    parent: '#17a2b8', teacher: '#28a745', admin: '#fd7e14', superadmin: '#6C63FF',
  };
  const roleColor = roleColors[other?.role] || '#aaa';

  return (
    <TouchableOpacity style={[styles.card, unread && styles.cardUnread]} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.avatar, { backgroundColor: roleColor }]}>
        <Text style={styles.avatarText}>{other?.name?.charAt(0)?.toUpperCase() || '?'}</Text>
        {unread && <View style={styles.unreadDot} />}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardName, unread && styles.cardNameBold]} numberOfLines={1}>
            {item.isGroup ? (item.title || 'Group') : other?.name}
          </Text>
          <Text style={styles.cardTime}>{timeAgo(item.lastMessageAt)}</Text>
        </View>
        <Text style={[styles.cardPreview, unread && styles.cardPreviewBold]} numberOfLines={1}>
          {lastMsg
            ? (lastMsg.type === 'image' ? '📷 Photo' : lastMsg.content || '...')
            : 'No messages'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function ConversationsScreen({ navigation }) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: conversations = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get('/messages/conversations').then(r => r.data),
  });

  // Écouter les nouveaux messages pour rafraîchir la liste
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handler = () => {
      queryClient.invalidateQueries(['conversations']);
    };
    socket.on('new_message', handler);
    return () => socket.off('new_message', handler);
  }, []);

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={c => c._id}
        renderItem={({ item }) => (
          <ConvCard
            item={item}
            currentUserId={user?._id}
            onPress={() => navigation.navigate('Chat', { conversation: item })}
          />
        )}
        contentContainerStyle={{ paddingVertical: 8 }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6C63FF" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyText}>No conversations</Text>
            <Text style={styles.emptySubtext}>Start a chat from the users list</Text>
          </View>
        }
      />

      {/* Bouton email enseignant pour les students */}
      {user?.role === 'student' && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('EmailTeacher')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabText}>📧</Text>
        </TouchableOpacity>
      )}

      {/* Bouton nouvelle conversation — masqué pour les students */}
      {user?.role !== 'student' && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('NewConversation')}
          activeOpacity={0.85}
        >
          <Text style={styles.fabText}>✏️</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1, backgroundColor: '#fff' },
  card:              { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 13 },
  cardUnread:        { backgroundColor: '#fafaff' },
  avatar:            { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  avatarText:        { fontSize: 20, fontWeight: '800', color: '#fff' },
  unreadDot:         { position: 'absolute', top: 1, right: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: '#6C63FF', borderWidth: 2, borderColor: '#fff' },
  cardBody:          { flex: 1 },
  cardTop:           { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  cardName:          { fontSize: 15, fontWeight: '500', color: '#1a1a2e', flex: 1 },
  cardNameBold:      { fontWeight: '800' },
  cardTime:          { fontSize: 12, color: '#aaa', marginLeft: 8 },
  cardPreview:       { fontSize: 13, color: '#aaa' },
  cardPreviewBold:   { color: '#555', fontWeight: '600' },
  separator:         { height: 1, backgroundColor: '#f5f5f5', marginLeft: 79 },
  empty:             { alignItems: 'center', paddingTop: 80, paddingHorizontal: 40 },
  emptyIcon:         { fontSize: 56, marginBottom: 14 },
  emptyText:         { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 8 },
  emptySubtext:      { fontSize: 14, color: '#aaa', textAlign: 'center', lineHeight: 20 },
  fab:               { position: 'absolute', bottom: 24, right: 20, width: 54, height: 54, borderRadius: 27, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#6C63FF', shadowOpacity: 0.4, shadowRadius: 12 },
  fabText:           { fontSize: 22 },
});
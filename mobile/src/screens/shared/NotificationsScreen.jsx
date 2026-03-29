import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
} from 'react-native';
import { getSocket } from '../../services/socket';

const TYPE_CONFIG = {
  new_homework:       { icon: '📝', color: '#6C63FF', bg: '#f0eeff' },
  new_video:          { icon: '🎬', color: '#fd7e14', bg: '#fff3e0' },
  new_report:         { icon: '📊', color: '#28a745', bg: '#e8f5e9' },
  homework_submitted: { icon: '📬', color: '#17a2b8', bg: '#e0f7fa' },
  homework_reviewed:  { icon: '✅', color: '#28a745', bg: '#e8f5e9' },
};

export default function NotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handler = (notif) => {
      setNotifications(prev => [{ ...notif, id: Date.now(), readAt: null }, ...prev]);
    };

    socket.on('notification', handler);
    return () => socket.off('notification', handler);
  }, []);

  const markRead = (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, readAt: new Date() } : n));
  };

  const unreadCount = notifications.filter(n => !n.readAt).length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notifications</Text>
        {unreadCount > 0 && (
          <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount}</Text></View>
        )}
      </View>

      <FlatList
        data={notifications}
        keyExtractor={n => String(n.id)}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => {
          const cfg = TYPE_CONFIG[item.type] || { icon: '🔔', color: '#6C63FF', bg: '#f0eeff' };
          return (
            <TouchableOpacity
              style={[styles.card, !item.readAt && styles.cardUnread]}
              onPress={() => markRead(item.id)}
              activeOpacity={0.85}
            >
              <View style={[styles.iconWrap, { backgroundColor: cfg.bg }]}>
                <Text style={styles.icon}>{cfg.icon}</Text>
              </View>
              <View style={styles.content}>
                <Text style={[styles.title, !item.readAt && styles.titleBold]}>{item.title}</Text>
                <Text style={styles.message}>{item.message}</Text>
              </View>
              {!item.readAt && <View style={[styles.dot, { backgroundColor: cfg.color }]} />}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔔</Text>
            <Text style={styles.emptyText}>No notifications</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#f8f7ff' },
  header:      { flexDirection: 'row', alignItems: 'center', backgroundColor: '#6C63FF', padding: 20, paddingTop: 50, gap: 10 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#fff', flex: 1 },
  badge:       { backgroundColor: '#dc3545', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText:   { color: '#fff', fontSize: 12, fontWeight: '700' },
  card:        { backgroundColor: '#fff', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 1 },
  cardUnread:  { borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  iconWrap:    { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  icon:        { fontSize: 20 },
  content:     { flex: 1 },
  title:       { fontSize: 14, color: '#1a1a2e', fontWeight: '500' },
  titleBold:   { fontWeight: '700' },
  message:     { fontSize: 12, color: '#888', marginTop: 2 },
  dot:         { width: 10, height: 10, borderRadius: 5 },
  empty:       { alignItems: 'center', paddingTop: 80 },
  emptyIcon:   { fontSize: 48, marginBottom: 12 },
  emptyText:   { fontSize: 16, color: '#999' },
});

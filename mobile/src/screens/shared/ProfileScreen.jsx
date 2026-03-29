import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Image, Alert, ScrollView, Switch,
} from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { API_BASE_URL } from '../../services/api';

const API_URL = API_BASE_URL;

const ROLE_LABELS = {
  parent:     '👨‍👩‍👧 Parent',
  teacher:    '👨‍🏫 Teacher',
  admin:      '🏫 Administrator',
  superadmin: '⭐ Super Administrator',
};

export default function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const [notifs, setNotifs] = useState(true);

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatarWrap}>
          {user?.avatar
            ? <Image source={{ uri: `${API_URL}${user.avatar}` }} style={styles.avatar} />
            : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase()}</Text>
              </View>
            )
          }
        </View>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.role}>{ROLE_LABELS[user?.role] || user?.role}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      {/* Infos */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Phone</Text>
          <Text style={styles.infoValue}>{user?.phone || 'Not provided'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Member since</Text>
          <Text style={styles.infoValue}>
            {new Date(user?.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
        </View>
        {user?.role === 'parent' && (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Children</Text>
            <Text style={styles.infoValue}>{user?.children?.length || 0}</Text>
          </View>
        )}
      </View>

      {/* Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>🔔 Push Notifications</Text>
          <Switch
            value={notifs}
            onValueChange={setNotifs}
            trackColor={{ true: '#6C63FF' }}
          />
        </View>
      </View>

      {/* Actions */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuIcon}>🔑</Text>
          <Text style={styles.menuText}>Change Password</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuIcon}>📋</Text>
          <Text style={styles.menuText}>Terms of Use</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuIcon}>🛡️</Text>
          <Text style={styles.menuText}>Privacy Policy</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>

      <Text style={styles.version}>EduApp v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f8f7ff' },
  header:             { backgroundColor: '#6C63FF', paddingTop: 40, paddingBottom: 30, alignItems: 'center' },
  avatarWrap:         { marginBottom: 12 },
  avatar:             { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: '#fff' },
  avatarPlaceholder:  { width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  avatarText:         { color: '#fff', fontSize: 34, fontWeight: '700' },
  name:               { fontSize: 22, fontWeight: '700', color: '#fff' },
  role:               { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  email:              { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  section:            { backgroundColor: '#fff', margin: 14, marginTop: 14, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle:       { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 12 },
  infoRow:            { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f5f5f5' },
  infoLabel:          { fontSize: 14, color: '#888' },
  infoValue:          { fontSize: 14, fontWeight: '600', color: '#1a1a2e' },
  settingRow:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  settingLabel:       { fontSize: 14, color: '#333' },
  menuItem:           { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderBottomWidth: 1, borderColor: '#f5f5f5' },
  menuIcon:           { fontSize: 18, width: 28 },
  menuText:           { flex: 1, fontSize: 14, color: '#333' },
  menuArrow:          { fontSize: 20, color: '#ccc' },
  logoutBtn:          { backgroundColor: '#fff0f0', margin: 14, borderRadius: 14, padding: 16, alignItems: 'center' },
  logoutText:         { color: '#dc3545', fontSize: 15, fontWeight: '700' },
  version:            { textAlign: 'center', fontSize: 12, color: '#ccc', marginBottom: 30 },
});

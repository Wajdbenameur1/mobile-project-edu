import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Image,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '../store/authStore';

export default function LoginScreen() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPwd, setShowPwd]   = useState(false);
  const login = useAuthStore((s) => s.login);

  const handleLogin = async () => {
    if (!email || !password) {
      return Toast.show({ type: 'error', text1: 'Champs requis', text2: 'Remplissez email et mot de passe.' });
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: 'Connexion échouée',
        text2: err.response?.data?.message || 'Vérifiez vos identifiants.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <View style={styles.inner}>
        {/* Logo / titre */}
        <View style={styles.logoWrap}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoIcon}>🎓</Text>
          </View>
          <Text style={styles.appName}>EduApp</Text>
          <Text style={styles.appSub}>Espace parents & enseignants</Text>
        </View>

        {/* Formulaire */}
        <View style={styles.form}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="votre@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#aaa"
          />

          <Text style={styles.label}>Mot de passe</Text>
          <View style={styles.pwdRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPwd}
              placeholderTextColor="#aaa"
            />
            <TouchableOpacity onPress={() => setShowPwd(!showPwd)} style={styles.eyeBtn}>
              <Text style={styles.eyeIcon}>{showPwd ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginText}>Se connecter</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>Contactez l'administration pour créer un compte.</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#f4f3ff' },
  inner:       { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  logoWrap:    { alignItems: 'center', marginBottom: 36 },
  logoCircle:  { width: 80, height: 80, borderRadius: 40, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  logoIcon:    { fontSize: 38 },
  appName:     { fontSize: 28, fontWeight: '700', color: '#1a1a2e' },
  appSub:      { fontSize: 14, color: '#666', marginTop: 4 },
  form:        { backgroundColor: '#fff', borderRadius: 20, padding: 24, shadowColor: '#6C63FF', shadowOpacity: 0.1, shadowRadius: 20, elevation: 4 },
  label:       { fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 6, marginTop: 14 },
  input:       { borderWidth: 1.5, borderColor: '#e0e0e0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#333', backgroundColor: '#fafafa', marginBottom: 4 },
  pwdRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  eyeBtn:      { padding: 10 },
  eyeIcon:     { fontSize: 18 },
  loginBtn:    { backgroundColor: '#6C63FF', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 22 },
  loginText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer:      { textAlign: 'center', color: '#999', fontSize: 12, marginTop: 24 },
});
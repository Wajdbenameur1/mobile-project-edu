import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useMutation } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

export default function EmailTeacherScreen({ navigation }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const sendMutation = useMutation({
    mutationFn: () => api.post('/users/email/teacher', { subject, message }).then(r => r.data),
    onSuccess: (data) => {
      Toast.show({ type: 'success', text1: '✅ Email envoyé', text2: data.message });
      navigation.goBack();
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Échec de l\'envoi.';
      console.error('[EMAIL ERROR]', msg);
      Alert.alert('Erreur', msg);
    },
  });

  const handleSend = () => {
    if (!subject.trim() || !message.trim()) {
      return Alert.alert('Champs requis', 'Remplissez le sujet et le message.');
    }
    Alert.alert('Confirmer', `Envoyer cet email à votre enseignant ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Envoyer', onPress: () => sendMutation.mutate() },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.headerIcon}>📧</Text>
        <Text style={styles.headerTitle}>Contacter mon enseignant</Text>
        <Text style={styles.headerSub}>Votre email sera envoyé directement à votre enseignant</Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Sujet *</Text>
        <TextInput
          style={styles.input}
          value={subject}
          onChangeText={setSubject}
          placeholder="Ex: Question sur le devoir de maths"
          placeholderTextColor="#bbb"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Message *</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          value={message}
          onChangeText={setMessage}
          placeholder="Écrivez votre message ici..."
          placeholderTextColor="#bbb"
          multiline
          textAlignVertical="top"
        />
      </View>

      <TouchableOpacity
        style={[styles.sendBtn, sendMutation.isPending && { backgroundColor: '#bbb' }]}
        onPress={handleSend}
        disabled={sendMutation.isPending}
      >
        {sendMutation.isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.sendBtnText}>📤 Envoyer l'email</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#f8f7ff' },
  header:       { backgroundColor: '#6C63FF', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 20 },
  headerIcon:   { fontSize: 40, marginBottom: 8 },
  headerTitle:  { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 4 },
  headerSub:    { fontSize: 13, color: 'rgba(255,255,255,0.8)', textAlign: 'center' },
  field:        { marginBottom: 16 },
  label:        { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6 },
  input:        { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1.5, borderColor: '#e0e0e0', paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#333' },
  textarea:     { minHeight: 140, textAlignVertical: 'top' },
  sendBtn:      { backgroundColor: '#6C63FF', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8 },
  sendBtnText:  { color: '#fff', fontSize: 16, fontWeight: '700' },
});

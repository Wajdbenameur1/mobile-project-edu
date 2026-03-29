import React, { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api, { API_URL } from '../../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUBJECTS = ['Mathématiques', 'Français', 'Sciences', 'Histoire', 'Géographie', 'Anglais', 'Arts', 'Sport', 'Général'];

function QuestionEditor({ question, index, onChange, onRemove, isAutoCorrected }) {
  const availableTypes = isAutoCorrected
    ? ['multiple_choice', 'text']
    : ['multiple_choice', 'text', 'photo'];

  return (
    <View style={styles.questionBox}>
      <View style={styles.qHeader}>
        <Text style={styles.qNum}>Question {index + 1}</Text>
        <TouchableOpacity onPress={onRemove}>
          <Text style={styles.removeBtn}>🗑️</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.input}
        value={question.text}
        onChangeText={(v) => onChange({ ...question, text: v })}
        placeholder="Texte de la question…"
        multiline
        placeholderTextColor="#aaa"
      />

      <View style={styles.typeRow}>
        {availableTypes.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.typeBtn, question.type === t && styles.typeBtnActive]}
            onPress={() =>
              onChange({
                ...question,
                type: t,
                options: t === 'multiple_choice' ? ['', ''] : [],
                correctAnswer: t === 'multiple_choice' || t === 'text' ? [] : undefined,
              })
            }
          >
            <Text style={[styles.typeBtnText, question.type === t && styles.typeBtnTextActive]}>
              {t === 'multiple_choice' ? 'QCM' : t === 'text' ? 'Texte' : 'Photo'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {question.type === 'multiple_choice' && (
        <View style={styles.optionsSection}>
          <Text style={styles.optLabel}>Options :</Text>
          {(question.options || []).map((opt, j) => {
            const isCorrect = Array.isArray(question.correctAnswer)
              ? question.correctAnswer.includes(opt)
              : false;

            return (
              <View key={j} style={styles.optRow}>
                {isAutoCorrected ? (
                  <TouchableOpacity
                    style={[styles.correctDot, isCorrect && styles.correctDotActive]}
                    onPress={() => {
                      const current = Array.isArray(question.correctAnswer) ? question.correctAnswer : [];
                      const newCorrect = isCorrect
                        ? current.filter((c) => c !== opt)
                        : [...current, opt];
                      onChange({ ...question, correctAnswer: newCorrect });
                    }}
                  />
                ) : (
                  <View style={styles.placeholderDot} />
                )}
                <TextInput
                  style={[styles.optInput, isCorrect && styles.optInputCorrect]}
                  value={opt}
                  onChangeText={(v) => {
                    const opts = [...(question.options || [])];
                    opts[j] = v;
                    const currentCorrect = Array.isArray(question.correctAnswer) ? [...question.correctAnswer] : [];
                    const newCorrect = currentCorrect.map((c) => (c === opt ? v : c));
                    onChange({ ...question, options: opts, correctAnswer: newCorrect });
                  }}
                  placeholder={`Option ${j + 1}`}
                  placeholderTextColor="#aaa"
                />
                {question.options.length > 2 && (
                  <TouchableOpacity
                    onPress={() => {
                      const opts = question.options.filter((_, i) => i !== j);
                      const currentCorrect = Array.isArray(question.correctAnswer) ? question.correctAnswer : [];
                      const newCorrect = currentCorrect.filter((c) => c !== opt);
                      onChange({ ...question, options: opts, correctAnswer: newCorrect });
                    }}
                  >
                    <Text style={{ color: '#dc3545', fontSize: 18 }}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
          <TouchableOpacity
            style={styles.addOptBtn}
            onPress={() => onChange({ ...question, options: [...(question.options || []), ''] })}
          >
            <Text style={styles.addOptText}>+ Ajouter une option</Text>
          </TouchableOpacity>
        </View>
      )}

      {question.type === 'text' && isAutoCorrected && (
        <View style={styles.textAnswerSection}>
          <Text style={styles.optLabel}>Réponse attendue (séparées par virgule)</Text>
          <TextInput
            style={[styles.input, { marginTop: 8 }]}
            value={Array.isArray(question.correctAnswer) ? question.correctAnswer.join(', ') : ''}
            onChangeText={(v) =>
              onChange({
                ...question,
                correctAnswer: v.split(',').map((s) => s.trim()).filter(Boolean),
              })
            }
            placeholder="Ex : Napoleon, Napoléon Bonaparte"
            placeholderTextColor="#aaa"
          />
        </View>
      )}

      <View style={styles.pointsRow}>
        <Text style={styles.ptLabel}>Points :</Text>
        {[1, 2, 3, 5].map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.ptBtn, question.points === p && styles.ptBtnActive]}
            onPress={() => onChange({ ...question, points: p })}
          >
            <Text style={[styles.ptBtnText, question.points === p && styles.ptBtnTextActive]}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default function CreateHomeworkScreen({ navigation }) {
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: 'Général',
    type: 'auto_corrected',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    questions: [],
    selectedStudents: [],
    attachments: [],
  });

  const { data: students = [] } = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get('/students').then((r) => r.data),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error('Titre requis');
      if (form.questions.length === 0) throw new Error('Ajoutez au moins une question');
      if (form.selectedStudents.length === 0) throw new Error('Sélectionnez au moins un élève');

      // Préparer les données JSON
      const formData = {
        title: form.title,
        description: form.description || '',
        subject: form.subject,
        type: form.type,
        dueDate: form.dueDate,
        questions: form.questions,
        assignedTo: form.selectedStudents,
      };

      console.log(`📤 Préparation upload - ${form.attachments.length} fichier(s)`);

      try {
        // Si pas de fichier → envoi JSON normal
        if (form.attachments.length === 0) {
          const res = await api.post('/homework', formData);
          return res.data;
        }

        // Avec fichier(s) → fetch natif (plus fiable qu'axios pour multipart sur Android)
        // axios + FormData + fichiers est connu pour échouer silencieusement sur Android.
        const fd = new FormData();

        fd.append('title', form.title);
        fd.append('description', form.description || '');
        fd.append('subject', form.subject);
        fd.append('type', form.type);
        fd.append('dueDate', form.dueDate);
        fd.append('questions', JSON.stringify(form.questions));
        fd.append('assignedTo', JSON.stringify(form.selectedStudents));

        for (const file of form.attachments) {
          console.log(`📎 Ajout fichier: ${file.name}`);

          fd.append('attachments', {
            uri: file.uri,
            name: file.name,
            type: file.type || 'application/pdf',
          });
        }

        const token = await AsyncStorage.getItem('token');
        const fetchRes = await fetch(`${API_URL}/homework`, {
          method: 'POST',
          headers: {
            // Ne PAS mettre Content-Type : le runtime natif le génère avec le bon boundary
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            Accept: 'application/json',
          },
          body: fd,
        });

        const json = await fetchRes.json();
        if (!fetchRes.ok) throw new Error(json.message || `Erreur serveur (${fetchRes.status})`);
        return json;
      } catch (err) {
        console.error('Upload error details:', err);
        throw err;
      }
    },

    onSuccess: () => {
      queryClient.invalidateQueries(['homeworks']);
      Toast.show({
        type: 'success',
        text1: '✅ Devoir créé avec succès !',
      });
      navigation.goBack();
    },

    onError: (err) => {
      console.error('❌ Create homework error:', err);
      Alert.alert(
        'Erreur',
        err.message || 
        'Impossible d’uploader le devoir.\n\nConseils :\n• Vérifiez que le serveur est lancé\n• Utilisez la même WiFi\n• Essayez d’abord sans PDF'
      );
    },
  });

  const addQuestion = () => {
    setForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          text: '',
          type: 'multiple_choice',
          options: ['', ''],
          correctAnswer: [],
          points: 1,
        },
      ],
    }));
  };

  const toggleStudent = (id) => {
    setForm((prev) => ({
      ...prev,
      selectedStudents: prev.selectedStudents.includes(id)
        ? prev.selectedStudents.filter((s) => s !== id)
        : [...prev.selectedStudents, id],
    }));
  };

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {/* Informations générales */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Informations générales</Text>

        <Text style={styles.label}>Titre *</Text>
        <TextInput
          style={styles.input}
          value={form.title}
          onChangeText={(v) => setForm((p) => ({ ...p, title: v }))}
          placeholder="Ex: Exercices de multiplication"
          placeholderTextColor="#aaa"
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          value={form.description}
          onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
          placeholder="Instructions pour les parents…"
          multiline
          placeholderTextColor="#aaa"
        />

        <Text style={styles.label}>Matière</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {SUBJECTS.map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.subjectChip, form.subject === s && styles.subjectChipActive]}
              onPress={() => setForm((p) => ({ ...p, subject: s }))}
            >
              <Text style={[styles.subjectChipText, form.subject === s && styles.subjectChipTextActive]}>
                {s}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.label}>Date limite (AAAA-MM-JJ)</Text>
        <TextInput
          style={styles.input}
          value={form.dueDate}
          onChangeText={(v) => setForm((p) => ({ ...p, dueDate: v }))}
          placeholder="2025-06-30"
          placeholderTextColor="#aaa"
        />

        <View style={styles.typeToggle}>
          <Text style={styles.label}>Correction automatique</Text>
          <Switch
            value={form.type === 'auto_corrected'}
            onValueChange={(v) =>
              setForm((p) => ({
                ...p,
                type: v ? 'auto_corrected' : 'manual',
                questions: v
                  ? p.questions.map((q) =>
                      q.type === 'photo' ? { ...q, type: 'text', correctAnswer: [] } : q
                    )
                  : p.questions,
              }))
            }
            trackColor={{ true: '#6C63FF' }}
          />
        </View>
        <Text style={styles.hint}>
          {form.type === 'auto_corrected'
            ? '⚡ Les QCM et les textes seront corrigés automatiquement.'
            : '✏️ Mode manuel : correction par enseignant.'}
        </Text>

        {form.type === 'manual' && (
          <View style={styles.attachmentSection}>
            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={async () => {
                const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
                if (result.assets && result.assets[0]) {
                  const file = result.assets[0];
                  setForm((p) => ({
                    ...p,
                    attachments: [...p.attachments, { uri: file.uri, name: file.name, type: 'application/pdf' }],
                  }));
                }
              }}
            >
              <Text style={styles.uploadText}>📄 Importer un PDF de devoir</Text>
            </TouchableOpacity>

            {form.attachments.map((file, i) => (
              <View key={i} style={styles.attachmentItem}>
                <Text style={styles.attachmentName}>{file.name}</Text>
                <TouchableOpacity
                  onPress={() =>
                    setForm((p) => ({
                      ...p,
                      attachments: p.attachments.filter((_, idx) => idx !== i),
                    }))
                  }
                >
                  <Text style={styles.removeAttachment}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Questions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Questions ({form.questions.length})</Text>
        {form.questions.map((q, i) => (
          <QuestionEditor
            key={i}
            question={q}
            index={i}
            isAutoCorrected={form.type === 'auto_corrected'}
            onChange={(updated) => {
              const qs = [...form.questions];
              qs[i] = updated;
              setForm((p) => ({ ...p, questions: qs }));
            }}
            onRemove={() =>
              setForm((p) => ({
                ...p,
                questions: p.questions.filter((_, qi) => qi !== i),
              }))
            }
          />
        ))}
        <TouchableOpacity style={styles.addQBtn} onPress={addQuestion}>
          <Text style={styles.addQText}>+ Ajouter une question</Text>
        </TouchableOpacity>
      </View>

      {/* Sélection élèves */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Assigner aux élèves ({form.selectedStudents.length} sélectionné(s))
        </Text>
        <TouchableOpacity
          style={styles.selectAllBtn}
          onPress={() =>
            setForm((p) => ({
              ...p,
              selectedStudents:
                p.selectedStudents.length === students.length ? [] : students.map((s) => s._id),
            }))
          }
        >
          <Text style={styles.selectAllText}>
            {form.selectedStudents.length === students.length ? 'Désélectionner tout' : 'Sélectionner tout'}
          </Text>
        </TouchableOpacity>

        {students.map((s) => (
          <TouchableOpacity
            key={s._id}
            style={[styles.studentChk, form.selectedStudents.includes(s._id) && styles.studentChkActive]}
            onPress={() => toggleStudent(s._id)}
          >
            <View
              style={[
                styles.checkbox,
                form.selectedStudents.includes(s._id) && styles.checkboxActive,
              ]}
            >
              {form.selectedStudents.includes(s._id) && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={styles.studentChkName}>
              {s.firstName} {s.lastName}
            </Text>
            <Text style={styles.studentChkClass}>{s.class}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Bouton créer */}
      <TouchableOpacity
        style={[styles.createBtn, mutation.isPending && styles.createBtnDisabled]}
        onPress={() => mutation.mutate()}
        disabled={mutation.isPending}
      >
        {mutation.isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.createBtnText}>Créer le devoir</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f7ff' },
  section: { backgroundColor: '#fff', margin: 14, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#fafafa',
  },
  hint: { fontSize: 12, color: '#888', marginTop: 4, fontStyle: 'italic' },
  subjectChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f0f0f0', marginRight: 8 },
  subjectChipActive: { backgroundColor: '#6C63FF' },
  subjectChipText: { fontSize: 13, color: '#666' },
  subjectChipTextActive: { color: '#fff', fontWeight: '600' },
  typeToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  questionBox: { backgroundColor: '#f8f7ff', borderRadius: 12, padding: 14, marginBottom: 12 },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  qNum: { fontSize: 13, fontWeight: '700', color: '#6C63FF' },
  removeBtn: { fontSize: 16 },
  typeRow: { flexDirection: 'row', gap: 8, marginVertical: 10 },
  typeBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#e8e8e8' },
  typeBtnActive: { backgroundColor: '#6C63FF' },
  typeBtnText: { fontSize: 12, color: '#666', fontWeight: '500' },
  typeBtnTextActive: { color: '#fff' },
  optionsSection: { marginTop: 8 },
  optLabel: { fontSize: 12, fontWeight: '600', color: '#555', marginBottom: 6 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  correctDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#ccc' },
  correctDotActive: { backgroundColor: '#28a745', borderColor: '#28a745' },
  optInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#333',
    backgroundColor: '#fff',
  },
  optInputCorrect: { borderColor: '#28a745', backgroundColor: '#f0fff4' },
  placeholderDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: 'transparent' },
  textAnswerSection: { marginTop: 8 },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  ptLabel: { fontSize: 12, color: '#555', fontWeight: '600' },
  ptBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  ptBtnActive: { backgroundColor: '#6C63FF' },
  ptBtnText: { fontSize: 13, fontWeight: '700', color: '#555' },
  ptBtnTextActive: { color: '#fff' },
  addOptBtn: { paddingVertical: 8 },
  addOptText: { color: '#6C63FF', fontSize: 13, fontWeight: '600' },
  attachmentSection: { marginTop: 12, padding: 12, backgroundColor: '#f0f0ff', borderRadius: 12 },
  uploadBtn: { padding: 14, backgroundColor: '#6C63FF', borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  uploadText: { color: '#fff', fontWeight: '700' },
  attachmentItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  attachmentName: { flex: 1, color: '#333', fontSize: 13 },
  removeAttachment: { color: '#dc3545', fontWeight: '700' },
  addQBtn: {
    backgroundColor: '#f0eeff',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#6C63FF',
    borderStyle: 'dashed',
  },
  addQText: { color: '#6C63FF', fontWeight: '700', fontSize: 15 },
  selectAllBtn: { alignSelf: 'flex-end', marginBottom: 8 },
  selectAllText: { color: '#6C63FF', fontSize: 13, fontWeight: '600' },
  studentChk: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: '#f9f9f9',
    gap: 10,
  },
  studentChkActive: { backgroundColor: '#f0eeff' },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  studentChkName: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1a1a2e' },
  studentChkClass: { fontSize: 12, color: '#888' },
  createBtn: { backgroundColor: '#6C63FF', margin: 16, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 40 },
  createBtnDisabled: { backgroundColor: '#bbb' },
  createBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
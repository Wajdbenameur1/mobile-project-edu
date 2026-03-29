import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, Switch,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import api from '../../services/api';

const ROLES = [
  { key: 'parent',     label: 'Parent',      icon: '👪', color: '#17a2b8', desc: 'Accès aux infos de ses enfants' },
  { key: 'teacher',    label: 'Enseignant',  icon: '👨‍🏫', color: '#28a745', desc: 'Gestion devoirs, photos, bulletins' },
  { key: 'student',    label: 'Élève',       icon: '🎒', color: '#fd7e14', desc: 'Accès à son espace personnel' },
  { key: 'admin',      label: 'Admin',       icon: '🛡️', color: '#dc3545', desc: 'Gestion complète de l\'application' },
];

const CLASSES = ['PS', 'MS', 'GS', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'];

function Field({ label, required, children }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}{required && <Text style={styles.required}> *</Text>}</Text>
      {children}
    </View>
  );
}

function InputBox({ value, onChangeText, placeholder, keyboardType, secureTextEntry, multiline }) {
  return (
    <TextInput
      style={[styles.input, multiline && styles.inputMulti]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#bbb"
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      autoCapitalize="none"
      multiline={multiline}
    />
  );
}

export default function AddUserScreen({ route, navigation }) {
  const editUser = route.params?.editUser;
  const isEdit = !!editUser;
  const queryClient = useQueryClient();

  // Champs communs
  const [name, setName]       = useState(editUser?.name || '');
  const [email, setEmail]     = useState(editUser?.email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone]     = useState(editUser?.phone || '');
  const [role, setRole]       = useState(editUser?.role || 'parent');
  const [isActive, setIsActive] = useState(editUser?.isActive ?? true);

  // Champs spécifiques
  const [assignedClass, setAssignedClass] = useState(editUser?.assignedClass || '');
  // Pour les parents : sélection des enfants
  const [selectedChildren, setSelectedChildren] = useState(
    editUser?.children?.map(c => (typeof c === 'object' ? c._id : c)) || []
  );
  // Pour les élèves (Student model)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName]   = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [dateOfBirth, setDateOfBirth]   = useState('');
  const [gender, setGender]             = useState('male');

  // Charger les élèves disponibles pour les parents
  const { data: students = [] } = useQuery({
    queryKey: ['all-students-admin'],
    queryFn: () => api.get('/students').then(r => r.data),
    enabled: role === 'parent',
  });

  const toggleChild = (id) => {
    setSelectedChildren(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      if (role === 'student') {
        const userPayload = {
          name: `${firstName} ${lastName}`.trim(),
          email: email.trim().toLowerCase(),
          password: password || 'default123',
          role: 'student',
          phone: phone.trim(),
        };
        const userResponse = await api.post('/auth/register', userPayload);
        const user = userResponse.data.user;

        const studentPayload = {
          firstName,
          lastName,
          dateOfBirth,
          gender,
          class: studentClass,
          parentIds: JSON.stringify([]),
          teacherId: null,
          userId: user._id,
        };
        await api.post('/students', studentPayload);
        return userResponse;
      }

      if (role === 'parent') {
        // Créer le parent + affecter les enfants en une seule requête
        return api.post('/users', {
          name: payload.name,
          email: payload.email,
          password: payload.password,
          phone: payload.phone,
          role: 'parent',
          children: selectedChildren,
        });
      }

      return api.post('/auth/register', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-users']);
      queryClient.invalidateQueries(['all-students-admin']);
      Toast.show({ type: 'success', text1: '✅ Utilisateur créé !' });
      navigation.goBack();
    },
    onError: (err) => {
      Toast.show({ type: 'error', text1: 'Erreur', text2: err.response?.data?.message || 'Échec de la création.' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => api.put(`/users/${editUser._id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-users']);
      Toast.show({ type: 'success', text1: '✅ Mis à jour !' });
      navigation.goBack();
    },
    onError: (err) => {
      Toast.show({ type: 'error', text1: 'Erreur', text2: err.response?.data?.message || 'Échec.' });
    },
  });

  const handleSubmit = () => {
    if (role === 'student') {
      if (!firstName.trim() || !lastName.trim() || !studentClass || !email.trim() || !password) {
        return Alert.alert('Champs requis', 'Tous les champs sont obligatoires pour un élève.');
      }
      createMutation.mutate({});
      return;
    }

    if (!name.trim() || !email.trim()) {
      return Alert.alert('Champs requis', 'Nom et email sont obligatoires.');
    }
    if (!isEdit && !password) {
      return Alert.alert('Mot de passe requis', 'Définissez un mot de passe pour ce compte.');
    }

    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role,
    };
    if (password) payload.password = password;
    if (role === 'teacher') payload.assignedClass = assignedClass;
    if (role === 'parent') payload.children = selectedChildren;

    if (isEdit) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
      {/* Titre */}
      <Text style={styles.pageTitle}>{isEdit ? '✏️ Modifier l\'utilisateur' : '➕ Nouvel utilisateur'}</Text>

      {/* Sélecteur de rôle */}
      {!isEdit && (
        <Field label="Rôle" required>
          <View style={styles.rolesGrid}>
            {ROLES.map(r => (
              <TouchableOpacity
                key={r.key}
                style={[styles.roleCard, role === r.key && { borderColor: r.color, backgroundColor: r.color + '12' }]}
                onPress={() => setRole(r.key)}
                activeOpacity={0.8}
              >
                <Text style={styles.roleIcon}>{r.icon}</Text>
                <Text style={[styles.roleLabel, role === r.key && { color: r.color }]}>{r.label}</Text>
                <Text style={styles.roleDesc}>{r.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>
      )}

      {/* Formulaire Élève */}
      {role === 'student' && !isEdit && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎒 Informations de l'élève</Text>

          <Field label="Prénom" required>
            <InputBox value={firstName} onChangeText={setFirstName} placeholder="Ex: Ahmed" />
          </Field>
          <Field label="Nom" required>
            <InputBox value={lastName} onChangeText={setLastName} placeholder="Ex: Ben Ali" />
          </Field>
          <Field label="Email" required>
            <InputBox value={email} onChangeText={setEmail} placeholder="eleve@email.com" keyboardType="email-address" />
          </Field>
          <Field label="Mot de passe" required>
            <InputBox value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
          </Field>
          <Field label="Date de naissance">
            <InputBox value={dateOfBirth} onChangeText={setDateOfBirth} placeholder="YYYY-MM-DD" />
          </Field>

          <Field label="Genre" required>
            <View style={styles.genderRow}>
              {[['male', '👦 Garçon'], ['female', '👧 Fille']].map(([val, lbl]) => (
                <TouchableOpacity
                  key={val}
                  style={[styles.genderBtn, gender === val && styles.genderBtnActive]}
                  onPress={() => setGender(val)}
                >
                  <Text style={[styles.genderText, gender === val && styles.genderTextActive]}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Field>

          <Field label="Classe" required>
            <View style={styles.classGrid}>
              {CLASSES.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[styles.classBtn, studentClass === c && styles.classBtnActive]}
                  onPress={() => setStudentClass(c)}
                >
                  <Text style={[styles.classBtnText, studentClass === c && styles.classBtnTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Field>
        </View>
      )}

      {/* Formulaire Utilisateur (tous sauf élève) */}
      {role !== 'student' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👤 Informations du compte</Text>

          <Field label="Nom complet" required>
            <InputBox value={name} onChangeText={setName} placeholder="Ex: Marie Dupont" />
          </Field>
          <Field label="Email" required>
            <InputBox value={email} onChangeText={setEmail} placeholder="exemple@email.com" keyboardType="email-address" />
          </Field>
          <Field label={isEdit ? 'Nouveau mot de passe (laisser vide = inchangé)' : 'Mot de passe'} required={!isEdit}>
            <InputBox value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
          </Field>
          <Field label="Téléphone">
            <InputBox value={phone} onChangeText={setPhone} placeholder="+216 XX XXX XXX" keyboardType="phone-pad" />
          </Field>
        </View>
      )}

      {/* Classe assignée pour enseignant */}
      {role === 'teacher' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🏫 Classe assignée</Text>
          <View style={styles.classGrid}>
            {CLASSES.map(c => (
              <TouchableOpacity
                key={c}
                style={[styles.classBtn, assignedClass === c && styles.classBtnActive]}
                onPress={() => setAssignedClass(c)}
              >
                <Text style={[styles.classBtnText, assignedClass === c && styles.classBtnTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Sélection des enfants pour parent */}
      {role === 'parent' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👶 Associer des enfants ({selectedChildren.length} sélectionné(s))</Text>
          {students.length === 0 ? (
            <Text style={styles.noStudents}>Aucun élève disponible. Créez d'abord des élèves.</Text>
          ) : (
            students.map(s => (
              <TouchableOpacity
                key={s._id}
                style={[styles.studentRow, selectedChildren.includes(s._id) && styles.studentRowSelected]}
                onPress={() => toggleChild(s._id)}
                activeOpacity={0.8}
              >
                <View style={styles.studentAvatar}>
                  <Text style={styles.studentAvatarText}>{s.firstName?.charAt(0)}</Text>
                </View>
                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{s.firstName} {s.lastName}</Text>
                  <Text style={styles.studentClass}>Classe : {s.class}</Text>
                </View>
                <View style={[styles.checkbox, selectedChildren.includes(s._id) && styles.checkboxChecked]}>
                  {selectedChildren.includes(s._id) && <Text style={styles.checkMark}>✓</Text>}
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* Statut actif/inactif en mode édition */}
      {isEdit && role !== 'student' && (
        <View style={styles.section}>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Compte actif</Text>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: '#ddd', true: '#6C63FF' }}
              thumbColor={isActive ? '#fff' : '#fff'}
            />
          </View>
        </View>
      )}

      {/* Bouton soumettre */}
      <TouchableOpacity
        style={[styles.submitBtn, isPending && styles.submitBtnDisabled]}
        onPress={handleSubmit}
        disabled={isPending}
        activeOpacity={0.85}
      >
        {isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.submitText}>{isEdit ? '💾 Enregistrer les modifications' : '✅ Créer le compte'}</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f8f7ff' },
  pageTitle:          { fontSize: 20, fontWeight: '800', color: '#1a1a2e', marginBottom: 18 },

  section:            { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8 },
  sectionTitle:       { fontSize: 13, fontWeight: '700', color: '#6C63FF', marginBottom: 14, textTransform: 'uppercase', letterSpacing: 0.5 },

  field:              { marginBottom: 14 },
  label:              { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6 },
  required:           { color: '#dc3545' },
  input:              { backgroundColor: '#f8f8f8', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#333', borderWidth: 1, borderColor: '#eee' },
  inputMulti:         { minHeight: 80, textAlignVertical: 'top' },

  rolesGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  roleCard:           { width: '47%', borderRadius: 14, padding: 14, borderWidth: 2, borderColor: '#eee', backgroundColor: '#fafafa' },
  roleIcon:           { fontSize: 26, marginBottom: 6 },
  roleLabel:          { fontSize: 14, fontWeight: '700', color: '#333', marginBottom: 3 },
  roleDesc:           { fontSize: 11, color: '#aaa', lineHeight: 15 },

  genderRow:          { flexDirection: 'row', gap: 10 },
  genderBtn:          { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#eee', alignItems: 'center' },
  genderBtnActive:    { borderColor: '#6C63FF', backgroundColor: '#f0eeff' },
  genderText:         { fontSize: 14, fontWeight: '600', color: '#666' },
  genderTextActive:   { color: '#6C63FF' },

  classGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  classBtn:           { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10, backgroundColor: '#f0f0f0', borderWidth: 1.5, borderColor: 'transparent' },
  classBtnActive:     { backgroundColor: '#f0eeff', borderColor: '#6C63FF' },
  classBtnText:       { fontSize: 13, fontWeight: '600', color: '#666' },
  classBtnTextActive: { color: '#6C63FF' },

  noStudents:         { fontSize: 14, color: '#aaa', textAlign: 'center', paddingVertical: 10 },
  studentRow:         { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: '#eee', marginBottom: 8, gap: 12 },
  studentRowSelected: { borderColor: '#6C63FF', backgroundColor: '#f0eeff' },
  studentAvatar:      { width: 36, height: 36, borderRadius: 18, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  studentAvatarText:  { color: '#fff', fontWeight: '700', fontSize: 15 },
  studentInfo:        { flex: 1 },
  studentName:        { fontSize: 14, fontWeight: '700', color: '#1a1a2e' },
  studentClass:       { fontSize: 12, color: '#888', marginTop: 1 },
  checkbox:           { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked:    { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  checkMark:          { color: '#fff', fontSize: 13, fontWeight: '800' },

  switchRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchLabel:        { fontSize: 15, fontWeight: '600', color: '#333' },

  submitBtn:          { backgroundColor: '#6C63FF', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8 },
  submitBtnDisabled:  { backgroundColor: '#bbb' },
  submitText:         { color: '#fff', fontSize: 16, fontWeight: '700' },
});
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Alert, ActivityIndicator, Image, Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '../../store/authStore';
import api, { API_BASE_URL } from '../../services/api';

export default function HomeworkDetailScreen({ route }) {
  const { homework } = route.params;
  const queryClient  = useQueryClient();
  const currentUser  = useAuthStore(s => s.user);
  const [answers, setAnswers] = useState({});
  const [photos, setPhotos]   = useState({});

  const alreadySubmitted = homework.submissions?.length > 0;
  const submission = homework.submissions?.[0];
  const isParent = currentUser?.role === 'parent';

  const submitMutation = useMutation({
    mutationFn: async () => {
      const studentId = currentUser?.role === 'student'
        ? currentUser.studentProfile
        : (homework.assignedTo[0]?._id || homework.assignedTo[0]);

      console.log('[SUBMIT] studentId:', studentId, '| homework._id:', homework._id);

      const hasPhotos = Object.keys(photos).length > 0;

      const answersArr = homework.questions.map((q, i) => {
        let answerValue = '';
        if (q.type === 'multiple_choice') answerValue = JSON.stringify(answers[i] || []);
        else if (q.type === 'text') answerValue = (answers[i] || '').trim();
        else answerValue = answers[i] || '';
        return { questionIndex: i, answer: answerValue };
      });

      console.log('[SUBMIT] answers:', JSON.stringify(answersArr));

      if (hasPhotos) {
        // With photos → FormData
        const formData = new FormData();
        if (studentId) formData.append('studentId', studentId);
        formData.append('answers', JSON.stringify(answersArr));
        Object.entries(photos).forEach(([idx, asset]) => {
          formData.append('photos', { uri: asset.uri, type: 'image/jpeg', name: `photo_q${idx}.jpg` });
        });
        return api.post(`/homework/${homework._id}/submit`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        // Without photos → simple JSON
        return api.post(`/homework/${homework._id}/submit`, {
          studentId,
          answers: answersArr,
        });
      }
    },
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries(['homeworks']);
      if (data.submission?.score !== null && data.submission?.score !== undefined) {
        Alert.alert('✅ Graded!', `Score: ${data.submission.score}/${data.submission.maxScore} (${data.submission.percentage}%)`);
      } else {
        Alert.alert('✅ Submitted!', "The homework is waiting for the teacher's review.");
      }
    },
    onError: (err) => {
      const msg = err.response?.data?.message || err.message || 'Submission failed.';
      console.error('[SUBMIT ERROR] status:', err.response?.status);
      console.error('[SUBMIT ERROR] data:', JSON.stringify(err.response?.data));
      console.error('[SUBMIT ERROR] message:', msg);
      Toast.show({ type: 'error', text1: 'Error', text2: msg });
    },
  });

  const pickPhoto = async (questionIndex) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission Denied', 'Allow camera access.');

    const result = await ImagePicker.launchCameraAsync({ quality: 0.75, allowsEditing: true });
    if (!result.canceled) {
      setPhotos(prev => ({ ...prev, [questionIndex]: result.assets[0] }));
    }
  };

  const pickFromLibrary = async (questionIndex) => {
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.75 });
    if (!result.canceled) {
      setPhotos(prev => ({ ...prev, [questionIndex]: result.assets[0] }));
    }
  };

  const getFileUrl = (path) => {
    if (!path) return null;
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `${API_BASE_URL}${path}`;
  };

  const openAttachment = async (path) => {
    const url = getFileUrl(path);
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert('Error', 'Unable to open the file.');
    }
  };

  // Affichage si déjà soumis
  if (alreadySubmitted) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
        <View style={styles.submittedBanner}>
          <Text style={styles.submittedIcon}>✅</Text>
          <Text style={styles.submittedTitle}>Homework Submitted</Text>
          {submission.score !== null && (
            <Text style={styles.submittedScore}>
              {submission.score}/{submission.maxScore} ({submission.percentage}%)
            </Text>
          )}
          {homework.attachments?.length > 0 && (
            <View style={styles.attachmentsBlock}>
              <Text style={styles.attachmentsTitle}>📎 Attached files:</Text>
              {homework.attachments.map((att, idx) => (
                <TouchableOpacity key={idx} onPress={() => openAttachment(att)}>
                  <Text style={styles.attachmentLink}>Download: {att.split('/').pop()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={styles.submittedStatus}>
            Status: {submission.status === 'pending' ? 'Awaiting review' :
              submission.status === 'auto_corrected' ? 'Auto-graded' : 'Reviewed by teacher'}
          </Text>
          {submission.teacherComment ? (
            <View style={styles.commentBox}>
              <Text style={styles.commentLabel}>💬 Comment:</Text>
              <Text style={styles.commentText}>{submission.teacherComment}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Your Answers</Text>
        {homework.questions.map((q, i) => {
          const ans = submission.answers?.[i];
          let studentAnswer = ans?.answer || '—';
          let correctAnswers = q.correctAnswer || [];

          // Parser les réponses si c'est du JSON (pour QCM multiple)
          try {
            if (q.type === 'multiple_choice' && studentAnswer !== '—') {
              const parsed = JSON.parse(studentAnswer);
              studentAnswer = Array.isArray(parsed) ? parsed.join(', ') : parsed;
            }
            if (Array.isArray(correctAnswers)) {
              correctAnswers = correctAnswers.join(', ');
            }
          } catch (e) {
            // Garder tel quel si pas du JSON
          }

          return (
            <View key={i} style={[styles.questionCard, ans?.isCorrect === false && styles.wrongCard, ans?.isCorrect && styles.correctCard]}>
              <Text style={styles.qNum}>Question {i + 1}</Text>
              <Text style={styles.qText}>{q.text}</Text>
              <Text style={styles.myAnswer}>📝 Your answer: {studentAnswer}</Text>
              {correctAnswers && (
                <Text style={styles.correctAnswer}>✅ Correct answer: {correctAnswers}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      {/* En-tête */}
      <View style={styles.header}>
        <Text style={styles.subject}>{homework.subject}</Text>
        <Text style={styles.title}>{homework.title}</Text>
        <Text style={styles.desc}>{homework.description}</Text>
        <Text style={styles.due}>📅 Due on {new Date(homework.dueDate).toLocaleDateString('en-US')}</Text>
        {homework.type === 'auto_corrected' && (
          <View style={styles.autoBadge}><Text style={styles.autoText}>⚡ Auto-graded</Text></View>
        )}
      </View>

      {/* Attachements */}
      {homework.attachments?.length > 0 && (
        <View style={styles.attachmentsBlock}>
          <Text style={styles.attachmentsTitle}>📎 Attached files:</Text>
          {homework.attachments.map((att, idx) => (
            <TouchableOpacity key={idx} onPress={() => openAttachment(att)}>
              <Text style={styles.attachmentLink}>Download: {att.split('/').pop()}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Questions */}
      <Text style={styles.sectionTitle}>Questions ({homework.questions.length})</Text>
      {homework.questions.map((q, i) => (
        <View key={i} style={styles.questionCard}>
          <Text style={styles.qNum}>Question {i + 1} · {q.points} pt{q.points > 1 ? 's' : ''}</Text>
          <Text style={styles.qText}>{q.text}</Text>

          {/* QCM */}
          {q.type === 'multiple_choice' && (
            <View style={styles.optionsWrap}>
              {q.options.map((opt, j) => {
                const isSelected = answers[i]?.includes(opt);
                return (
                  <TouchableOpacity
                    key={j}
                    style={[styles.option, isSelected && styles.optionSelected]}
                    onPress={() => {
                      setAnswers(prev => {
                        const current = prev[i] || [];
                        const newAnswers = isSelected
                          ? current.filter(a => a !== opt) // Retirer
                          : [...current, opt]; // Ajouter
                        return { ...prev, [i]: newAnswers };
                      });
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]} />
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Free text */}
          {q.type === 'text' && (
            <TextInput
              style={[styles.textAnswerWrap, styles.textInput]}
              value={answers[i] || ''}
              onChangeText={(v) => setAnswers(prev => ({ ...prev, [i]: v }))}
              placeholder="Type your answer here..."
              placeholderTextColor="#aaa"
              multiline
            />
          )}

          {/* Photo */}
          {q.type === 'photo' && (
            <View style={styles.photoSection}>
              {photos[i] ? (
                <Image source={{ uri: photos[i].uri }} style={styles.photoPreview} />
              ) : null}
              <View style={styles.photoButtons}>
                <TouchableOpacity style={styles.photoBtn} onPress={() => pickPhoto(i)}>
                  <Text style={styles.photoBtnText}>📷 Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.photoBtn, styles.photoBtnSecondary]} onPress={() => pickFromLibrary(i)}>
                  <Text style={styles.photoBtnText}>🖼️ Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      ))}

      {/* Submit button — hidden for parents */}
      {!isParent && (
        <TouchableOpacity
          style={[styles.submitBtn, submitMutation.isPending && styles.submitBtnDisabled]}
          onPress={() => {
            Alert.alert('Confirm', 'Submit this homework?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Submit', onPress: () => submitMutation.mutate() },
            ]);
          }}
          disabled={submitMutation.isPending}
        >
          {submitMutation.isPending
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.submitText}>Submit Homework</Text>}
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f8f7ff' },
  header:           { backgroundColor: '#fff', borderRadius: 16, padding: 18, marginBottom: 16, elevation: 2 },
  subject:          { fontSize: 12, fontWeight: '600', color: '#6C63FF', marginBottom: 6, textTransform: 'uppercase' },
  title:            { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginBottom: 6 },
  desc:             { fontSize: 14, color: '#666', marginBottom: 8 },
  due:              { fontSize: 13, color: '#888' },
  autoBadge:        { marginTop: 10, backgroundColor: '#fff3cd', borderRadius: 8, padding: 8, alignSelf: 'flex-start' },
  autoText:         { fontSize: 12, color: '#856404', fontWeight: '600' },
  sectionTitle:     { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 12 },
  questionCard:     { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, elevation: 2 },
  correctCard:      { borderLeftWidth: 4, borderLeftColor: '#28a745' },
  wrongCard:        { borderLeftWidth: 4, borderLeftColor: '#dc3545' },
  qNum:             { fontSize: 11, fontWeight: '700', color: '#6C63FF', marginBottom: 4 },
  qText:            { fontSize: 15, fontWeight: '500', color: '#1a1a2e', marginBottom: 12 },
  optionsWrap:      { gap: 8 },
  option:           { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#e0e0e0', gap: 10 },
  optionSelected:   { borderColor: '#6C63FF', backgroundColor: '#f0eeff' },
  radio:            { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#ccc' },
  radioSelected:    { borderColor: '#6C63FF', backgroundColor: '#6C63FF' },
  checkbox:         { width: 18, height: 18, borderRadius: 4, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { borderColor: '#6C63FF', backgroundColor: '#6C63FF' },
  optionText:       { fontSize: 14, color: '#333', flex: 1 },
  optionTextSelected: { color: '#6C63FF', fontWeight: '600' },
  textAnswerWrap:   { backgroundColor: '#f8f8f8', borderRadius: 10, padding: 12, minHeight: 60 },
  textInput:        { backgroundColor: '#fff', borderColor: '#d0d0d0', borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 70, marginBottom: 8 },
  textAnswerPlaceholder: { color: '#aaa', fontSize: 14 },
  photoSection:     { gap: 10 },
  photoPreview:     { width: '100%', height: 200, borderRadius: 10, resizeMode: 'cover' },
  photoButtons:     { flexDirection: 'row', gap: 10 },
  photoBtn:         { flex: 1, backgroundColor: '#6C63FF', padding: 12, borderRadius: 10, alignItems: 'center' },
  photoBtnSecondary:{ backgroundColor: '#e0deff' },
  photoBtnText:     { color: '#fff', fontWeight: '600', fontSize: 13 },
  myAnswer:         { fontSize: 13, color: '#333', marginTop: 4 },
  correctAnswer:    { fontSize: 13, color: '#28a745', marginTop: 4, fontWeight: '600' },
  submittedBanner:  { backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 20, elevation: 2 },
  submittedIcon:    { fontSize: 40, marginBottom: 8 },
  submittedTitle:   { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 6 },
  submittedScore:   { fontSize: 22, fontWeight: '800', color: '#6C63FF', marginBottom: 4 },
  submittedStatus:  { fontSize: 13, color: '#666' },
  commentBox:       { backgroundColor: '#f0eeff', borderRadius: 10, padding: 12, marginTop: 12, width: '100%' },
  commentLabel:     { fontSize: 13, fontWeight: '600', color: '#6C63FF', marginBottom: 4 },
  commentText:      { fontSize: 13, color: '#444' },
  attachmentsBlock: { marginBottom: 14 },
  attachmentsTitle: { fontSize: 13, fontWeight: '700', color: '#333', marginBottom: 6 },
  attachmentLink:   { color: '#6C63FF', fontSize: 13, marginBottom: 4 },
  submitBtn:        { backgroundColor: '#6C63FF', borderRadius: 14, padding: 16, alignItems: 'center', marginVertical: 24 },
  submitBtnDisabled:{ backgroundColor: '#bbb' },
  submitText:       { color: '#fff', fontSize: 16, fontWeight: '700' },
});

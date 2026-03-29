import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

const GRADE_COLORS = {
  A: '#28a745', B: '#17a2b8', C: '#ffc107', D: '#fd7e14', F: '#dc3545',
};

function scoreToGrade(score) {
  if (score >= 18) return 'A';
  if (score >= 14) return 'B';
  if (score >= 10) return 'C';
  if (score >= 6)  return 'D';
  return 'F';
}

export default function ReportDetailScreen({ route }) {
  const { report } = route.params;
  const student = report.student;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* En-tête */}
      <View style={styles.header}>
        <Text style={styles.schoolLabel}>Report Card</Text>
        <Text style={styles.studentName}>{student?.firstName} {student?.lastName}</Text>
        <Text style={styles.period}>{report.period}</Text>
        <View style={styles.avgCircle}>
          <Text style={styles.avgNum}>{report.averageScore?.toFixed(1)}</Text>
          <Text style={styles.avgSub}>/20</Text>
        </View>
      </View>

      {/* Stats rapides */}
      <View style={styles.quickStats}>
        <View style={styles.quickStat}>
          <Text style={styles.quickVal}>{report.attendance}%</Text>
          <Text style={styles.quickLbl}>Attendance</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.quickStat}>
          <Text style={styles.quickVal}>{report.subjects?.length}</Text>
          <Text style={styles.quickLbl}>Subjects</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.quickStat}>
          <Text style={[styles.quickVal, { fontSize: 13 }]}>
            {report.behavior === 'excellent' ? '⭐ Excellent' :
             report.behavior === 'good' ? '👍 Good' :
             report.behavior === 'average' ? '😐 Average' : '⚠️ Needs Improvement'}
          </Text>
          <Text style={styles.quickLbl}>Behavior</Text>
        </View>
      </View>

      {/* Matières */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📚 Grades by Subject</Text>
        {report.subjects?.map((s, i) => {
          const grade = s.grade || scoreToGrade(s.score);
          return (
            <View key={i} style={styles.subjectRow}>
              <View style={styles.subjectLeft}>
                <Text style={styles.subjectName}>{s.subject}</Text>
                {s.comment ? <Text style={styles.subjectComment}>{s.comment}</Text> : null}
                {(s.homeworksTotal > 0) && (
                  <Text style={styles.hwStat}>
                    Homework: {s.homeworksDone}/{s.homeworksTotal}
                  </Text>
                )}
              </View>
              <View style={styles.subjectRight}>
                <Text style={styles.subjectScore}>{s.score}/20</Text>
                <View style={[styles.gradeBadge, { backgroundColor: GRADE_COLORS[grade] + '22' }]}>
                  <Text style={[styles.gradeText, { color: GRADE_COLORS[grade] }]}>{grade}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* Commentaires */}
      {report.generalComment ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💬 General Comment</Text>
          <Text style={styles.commentText}>{report.generalComment}</Text>
        </View>
      ) : null}

      {report.teacherComment ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👨‍🏫 Teacher's Note</Text>
          <Text style={styles.commentText}>{report.teacherComment}</Text>
        </View>
      ) : null}

      <Text style={styles.footer}>
        Report generated on {new Date(report.createdAt).toLocaleDateString('en-US')}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#f8f7ff' },
  header:         { backgroundColor: '#6C63FF', padding: 28, alignItems: 'center' },
  schoolLabel:    { fontSize: 12, color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  studentName:    { fontSize: 22, fontWeight: '800', color: '#fff' },
  period:         { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4, marginBottom: 16 },
  avgCircle:      { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 50, paddingHorizontal: 20, paddingVertical: 10 },
  avgNum:         { fontSize: 38, fontWeight: '900', color: '#fff', lineHeight: 42 },
  avgSub:         { fontSize: 16, color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
  quickStats:     { flexDirection: 'row', backgroundColor: '#fff', marginHorizontal: 16, marginTop: -18, borderRadius: 16, padding: 16, elevation: 4, justifyContent: 'space-around' },
  quickStat:      { flex: 1, alignItems: 'center' },
  quickVal:       { fontSize: 18, fontWeight: '800', color: '#6C63FF' },
  quickLbl:       { fontSize: 11, color: '#888', marginTop: 2 },
  divider:        { width: 1, backgroundColor: '#eee' },
  section:        { backgroundColor: '#fff', margin: 14, borderRadius: 16, padding: 16, elevation: 2 },
  sectionTitle:   { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  subjectRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#f5f5f5' },
  subjectLeft:    { flex: 1 },
  subjectName:    { fontSize: 14, fontWeight: '700', color: '#1a1a2e' },
  subjectComment: { fontSize: 12, color: '#888', marginTop: 2 },
  hwStat:         { fontSize: 11, color: '#aaa', marginTop: 2 },
  subjectRight:   { alignItems: 'flex-end', gap: 4 },
  subjectScore:   { fontSize: 16, fontWeight: '800', color: '#1a1a2e' },
  gradeBadge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  gradeText:      { fontSize: 12, fontWeight: '800' },
  commentText:    { fontSize: 14, color: '#444', lineHeight: 22 },
  footer:         { textAlign: 'center', fontSize: 12, color: '#aaa', padding: 20 },
});

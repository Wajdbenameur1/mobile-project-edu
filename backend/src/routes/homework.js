// homework.js
const router = require('express').Router();
const fs = require('fs');
const path = require('path');

const Homework = require('../models/Homework');
const Student  = require('../models/Student');
const User     = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { uploadMixed, uploadImage, UPLOAD_ROOT } = require('../middleware/upload');

function parseJSON(val, fallback = []) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

function buildFileUrl(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.indexOf('uploads/');
  if (idx === -1) return '/' + normalized;
  return '/' + normalized.substring(idx);
}

async function resolveStudentId(user) {
  if (user.studentProfile) return user.studentProfile;
  const nameParts = (user.name || '').trim().split(' ');
  const firstName = nameParts[0] || '';
  const lastName  = nameParts.slice(1).join(' ') || '';
  const found = await Student.findOne({
    firstName: new RegExp('^' + firstName + '$', 'i'),
    lastName:  new RegExp('^' + lastName  + '$', 'i'),
  });
  if (found) {
    await User.findByIdAndUpdate(user._id, { studentProfile: found._id });
    return found._id;
  }
  return null;
}

// GET /api/homework
router.get('/', protect, async (req, res) => {
  try {
    let query = {};

    if (req.user.role === 'parent') {
      const freshUser = await User.findById(req.user._id).select('children');
      const children  = freshUser?.children || [];
      console.log('[HOMEWORK] parent children:', children);
      if (children.length === 0) return res.json([]);
      query = { assignedTo: { $in: children }, isActive: true };

    } else if (req.user.role === 'student') {
      const studentId = await resolveStudentId(req.user);
      console.log('[HOMEWORK] student studentId:', studentId);
      if (!studentId) return res.json([]);
      query = { assignedTo: studentId, isActive: true };

    } else if (req.user.role === 'teacher') {
      query = { assignedBy: req.user._id };

    } else if (req.user.role === 'admin' || req.user.role === 'superadmin') {
      query = { isActive: true };
    }

    const homeworks = await Homework.find(query)
      .populate('assignedBy', 'name')
      .populate('assignedTo', 'firstName lastName class')
      .sort({ dueDate: 1 });

    res.json(homeworks);
  } catch (err) {
    console.error('[HOMEWORK GET]', err.message);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/homework/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const homework = await Homework.findById(req.params.id)
      .populate('assignedBy', 'name avatar')
      .populate('assignedTo', 'firstName lastName');
    if (!homework) return res.status(404).json({ message: 'Devoir introuvable.' });
    res.json(homework);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/homework
router.post('/',
  protect,
  authorize('teacher', 'admin', 'superadmin'),
  (req, res, next) => {
    uploadMixed.array('attachments', 5)(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_UNEXPECTED_FILE') return next();
        return res.status(400).json({ message: 'Erreur upload: ' + err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const { title, description, subject, type, dueDate } = req.body;
      if (!title)   return res.status(400).json({ message: 'Le titre est requis.' });
      if (!dueDate) return res.status(400).json({ message: 'La date limite est requise.' });
      if (!type)    return res.status(400).json({ message: 'Le type est requis.' });

      const questions  = parseJSON(req.body.questions, []);
      const assignedTo = parseJSON(req.body.assignedTo, []);
      const attachments = (req.files || []).map(f => buildFileUrl(f.path));

      const homework = await Homework.create({
        title,
        description: description || '',
        subject: subject || 'Général',
        type,
        questions,
        attachments,
        assignedTo,
        assignedClass: req.body.assignedClass || null,
        assignedBy: req.user._id,
        dueDate,
      });

      // Notifier les students assignés
      const io = req.app.get('io');
      if (io && assignedTo.length > 0) {
        const studentUsers = await User.find({ studentProfile: { $in: assignedTo } });
        studentUsers.forEach(u => {
          io.to('user_' + u._id).emit('notification', {
            type: 'new_homework',
            title: '📝 Nouveau devoir',
            message: 'Nouveau devoir : "' + title + '" à rendre le ' + new Date(dueDate).toLocaleDateString('fr-FR'),
            homeworkId: homework._id,
          });
        });
      }

      res.status(201).json(homework);
    } catch (err) {
      console.error('[HOMEWORK CREATE]', err.message);
      res.status(500).json({ message: err.message });
    }
  }
);

// POST /api/homework/:id/submit — student uniquement
router.post('/:id/submit', protect,
  (req, res, next) => {
    const ct = req.headers['content-type'] || '';
    if (ct.includes('multipart/form-data')) {
      uploadImage.array('photos', 10)(req, res, err => {
        if (err) return res.status(400).json({ message: 'Erreur upload: ' + err.message });
        next();
      });
    } else {
      next();
    }
  },
  async (req, res) => {
    try {
      // Seuls les students peuvent soumettre
      if (req.user.role === 'parent') {
        return res.status(403).json({ message: 'Les parents ne peuvent pas soumettre les devoirs.' });
      }

      const homework = await Homework.findById(req.params.id);
      if (!homework) return res.status(404).json({ message: 'Devoir introuvable.' });

      console.log('[SUBMIT] user._id:', req.user._id, '| role:', req.user.role);
      console.log('[SUBMIT] studentProfile:', req.user.studentProfile);
      console.log('[SUBMIT] body.studentId:', req.body.studentId);

      let studentId = req.body.studentId || null;
      if (!studentId) {
        studentId = await resolveStudentId(req.user);
        console.log('[SUBMIT] resolved studentId:', studentId);
      }

      if (!studentId) {
        console.error('[SUBMIT] studentId introuvable pour user:', req.user._id);
        return res.status(400).json({ message: 'Profil élève introuvable. Reconnectez-vous.' });
      }

      const existing = homework.submissions.find(
        s => s.student.toString() === studentId.toString()
      );
      if (existing) return res.status(400).json({ message: 'Devoir déjà soumis.' });

      const answers = parseJSON(req.body.answers, []);

      let score = null;
      let maxScore = 0;
      const gradedAnswers = answers.map(ans => {
        const question = homework.questions[ans.questionIndex];
        if (!question) return ans;
        maxScore += question.points || 1;
        if (homework.type === 'auto_corrected' && question.type === 'multiple_choice') {
          const correct = question.correctAnswer || [];
          let studentAnswers = [];
          try { studentAnswers = JSON.parse(ans.answer); } catch { studentAnswers = [ans.answer]; }
          const isCorrect = correct.length === studentAnswers.length &&
            correct.every(c => studentAnswers.includes(c));
          return { ...ans, isCorrect, pointsEarned: isCorrect ? (question.points || 1) : 0 };
        }
        return { ...ans, isCorrect: null, pointsEarned: 0 };
      });

      if (homework.type === 'auto_corrected') {
        score = gradedAnswers.reduce((sum, a) => sum + (a.pointsEarned || 0), 0);
      }

      const submission = {
        student: studentId,
        submittedBy: req.user._id,
        answers: gradedAnswers,
        score,
        maxScore,
        percentage: maxScore > 0 && score !== null ? Math.round((score / maxScore) * 100) : null,
        status: homework.type === 'auto_corrected' ? 'auto_corrected' : 'pending',
      };

      homework.submissions.push(submission);
      await homework.save();

      // Notifier l'enseignant si devoir manuel
      const io = req.app.get('io');
      if (io && homework.type === 'manual') {
        const teacher = await User.findById(homework.assignedBy);
        if (teacher) {
          const studentDoc = await Student.findById(studentId);
          io.to('user_' + teacher._id).emit('notification', {
            type: 'homework_submitted',
            title: '📬 Devoir soumis',
            message: (studentDoc?.firstName || 'Un élève') + ' a soumis "' + homework.title + '" — à corriger',
            homeworkId: homework._id,
          });
        }
      }

      res.json({
        message: 'Devoir soumis.',
        submission: homework.submissions[homework.submissions.length - 1],
      });
    } catch (err) {
      console.error('[SUBMIT ERROR]', err);
      res.status(500).json({ message: err.message });
    }
  }
);

// PUT /api/homework/:id/submissions/:submissionId/review
router.put('/:id/submissions/:submissionId/review',
  protect,
  authorize('teacher', 'admin', 'superadmin'),
  async (req, res) => {
    try {
      const homework = await Homework.findById(req.params.id);
      if (!homework) return res.status(404).json({ message: 'Devoir introuvable.' });

      const submission = homework.submissions.id(req.params.submissionId);
      if (!submission) return res.status(404).json({ message: 'Soumission introuvable.' });

      const { score, teacherComment } = req.body;
      submission.score = score !== undefined ? Number(score) : submission.score;
      submission.maxScore = submission.maxScore || homework.questions.reduce((s, q) => s + (q.points || 1), 0);
      submission.percentage = submission.maxScore > 0
        ? Math.round((submission.score / submission.maxScore) * 100) : null;
      submission.teacherComment = teacherComment || '';
      submission.status = 'teacher_reviewed';
      submission.reviewedAt = new Date();

      await homework.save();

      const io = req.app.get('io');
      if (io) {
        const studentUser = await User.findOne({ studentProfile: submission.student });
        if (studentUser) {
          io.to('user_' + studentUser._id).emit('notification', {
            type: 'homework_reviewed',
            title: '📝 Devoir corrigé',
            message: 'Votre devoir "' + homework.title + '" a été corrigé. Score: ' + submission.score + '/' + submission.maxScore,
            homeworkId: homework._id,
          });
        }
      }

      res.json({ message: 'Correction enregistrée.', submission });
    } catch (err) {
      console.error('[REVIEW ERROR]', err);
      res.status(500).json({ message: err.message });
    }
  }
);

// DELETE /api/homework/:id
router.delete('/:id', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    const homework = await Homework.findByIdAndDelete(req.params.id);
    if (!homework) return res.status(404).json({ message: 'Devoir introuvable.' });
    if (homework.attachments?.length > 0) {
      homework.attachments.forEach(fileUrl => {
        try {
          const relativePath = fileUrl.replace('/uploads/', '');
          const filePath = path.join(UPLOAD_ROOT, relativePath);
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch (e) {}
      });
    }
    res.json({ message: 'Devoir supprimé.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

// reports.js
const router = require('express').Router();
const Report = require('../models/Report');
const Student = require('../models/Student');
const Homework = require('../models/Homework');
const { protect, authorize } = require('../middleware/auth');

// GET /api/reports - liste des rapports (avec filtre par student)
router.get('/', protect, async (req, res) => {
  try {
    let query = {};

    // Si un studentId est passé en query (?student=ID)
    if (req.query.student) {
      query.student = req.query.student;
    }
    // Étudiant voit ses propres rapports publiés
    else if (req.user.role === 'student') {
      // Chercher le profil Student lié (par studentProfile ou par email)
      let studentId = req.user.studentProfile;
      if (!studentId) {
        const Student = require('../models/Student');
        const found = await Student.findOne({ userId: req.user._id });
        studentId = found?._id;
      }
      if (studentId) {
        query = { student: studentId, isPublished: true };
      } else {
        return res.json([]);
      }
    }
    // Sinon, filtre selon le rôle de l'utilisateur
    else if (req.user.role === 'parent') {
      const User = require('../models/User');
      const freshUser = await User.findById(req.user._id).select('children');
      const studentIds = freshUser?.children || [];
      console.log('[REPORTS] parent children:', studentIds);
      if (studentIds.length === 0) return res.json([]);
      query = { student: { $in: studentIds }, isPublished: true };
    } 
    else if (req.user.role === 'teacher') {
      const students = await Student.find({ teacher: req.user._id });
      query = { 
        student: { $in: students.map(s => s._id) } 
      };
    }
    // Admin et superadmin voient tout (query reste vide)

    const reports = await Report.find(query)
      .populate('student', 'firstName lastName class profilePhoto')
      .populate('generatedBy', 'name')
      .sort({ createdAt: -1 });

    res.json(reports);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/reports/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const report = await Report.findById(req.params.id)
      .populate('student', 'firstName lastName class profilePhoto dateOfBirth')
      .populate('generatedBy', 'name');

    if (!report) return res.status(404).json({ message: 'Rapport introuvable.' });

    // Parents ne voient que les rapports publiés de leurs enfants
    if (req.user.role === 'parent') {
      const isChild = req.user.children?.map(c => c.toString()).includes(report.student._id.toString());
      if (!isChild || !report.isPublished) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }
    }

    res.json(report);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/reports - générer un rapport
router.post('/', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    const { studentId, period, subjects, attendance, behavior, generalComment, teacherComment } = req.body;

    const subjectList = JSON.parse(subjects || '[]');
    
    // Calculer la moyenne
    const averageScore = subjectList.length
      ? subjectList.reduce((sum, s) => sum + (s.score || 0), 0) / subjectList.length
      : 0;

    // Récupérer stats devoirs
    const homeworks = await Homework.find({ assignedTo: studentId });
    for (const subject of subjectList) {
      const subjectHW = homeworks.filter(h => h.subject === subject.subject);
      const done = subjectHW.filter(h => h.submissions.some(s => s.student.toString() === studentId));
      subject.homeworksDone = done.length;
      subject.homeworksTotal = subjectHW.length;
    }

    const report = await Report.create({
      student: studentId,
      generatedBy: req.user._id,
      period,
      subjects: subjectList,
      averageScore: Math.round(averageScore * 10) / 10,
      attendance: attendance || 100,
      behavior: behavior || 'good',
      generalComment,
      teacherComment,
    });

    // Mettre à jour la moyenne de l'élève
    await Student.findByIdAndUpdate(studentId, { 
      averageScore: Math.round(averageScore * 10) / 10 
    });

    res.status(201).json(report);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/reports/:id/publish
router.put('/:id/publish', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { isPublished: true },
      { new: true }
    ).populate('student');

    // Notifier le student via socket
    const io = req.app.get('io');
    if (io && report?.student) {
      const User = require('../models/User');
      const studentUser = await User.findOne({ studentProfile: report.student._id });
      if (studentUser) {
        io.to(`user_${studentUser._id}`).emit('notification', {
          type: 'new_report',
          title: '📊 Nouveau rapport',
          message: `Votre rapport "${report.period}" est disponible`,
          reportId: report._id,
        });
      }
      // Notifier aussi les parents
      const parentUsers = await User.find({ children: report.student._id });
      parentUsers.forEach(p => {
        io.to(`user_${p._id}`).emit('notification', {
          type: 'new_report',
          title: '📊 Rapport disponible',
          message: `Le rapport de ${report.student.firstName} pour "${report.period}" est disponible`,
          reportId: report._id,
        });
      });
    }

    res.json({ message: 'Rapport publié.', report });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/reports/:id
router.put('/:id', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    const updates = { ...req.body };

    if (updates.subjects && typeof updates.subjects === 'string') {
      updates.subjects = JSON.parse(updates.subjects);
    }
    if (updates.subjects?.length) {
      updates.averageScore = Math.round(
        updates.subjects.reduce((sum, s) => sum + (parseFloat(s.score) || 0), 0) / updates.subjects.length * 10
      ) / 10;
    }

    const report = await Report.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json(report);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
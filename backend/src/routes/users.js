const router = require('express').Router();
const User = require('../models/User');
const Student = require('../models/Student');
const { protect, authorize } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

// POST /api/users/email/teacher - étudiant envoie un email à son enseignant
router.post('/email/teacher', protect, async (req, res) => {
  try {
    const { subject, message } = req.body;
    if (!subject || !message) {
      return res.status(400).json({ message: 'Sujet et message requis.' });
    }

    // Trouver l'enseignant du student
    const Student = require('../models/Student');
    let studentProfile = req.user.studentProfile;
    if (!studentProfile) {
      const nameParts = (req.user.name || '').trim().split(' ');
      const found = await Student.findOne({
        firstName: new RegExp('^' + nameParts[0] + '$', 'i'),
        lastName:  new RegExp('^' + nameParts.slice(1).join(' ') + '$', 'i'),
      });
      studentProfile = found?._id;
    }

    const student = await Student.findById(studentProfile).populate('teacher', 'name email');
    if (!student?.teacher?.email) {
      return res.status(404).json({ message: 'Enseignant introuvable ou sans email.' });
    }

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: parseInt(process.env.EMAIL_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"${req.user.name}" <${process.env.EMAIL_FROM}>`,
      to: student.teacher.email,
      replyTo: req.user.email,
      subject: `[Élève] ${subject}`,
      html: `
        <p><strong>De :</strong> ${req.user.name} (${req.user.email})</p>
        <p><strong>Élève :</strong> ${student.firstName} ${student.lastName} — ${student.class}</p>
        <hr/>
        <p>${message.replace(/\n/g, '<br/>')}</p>
      `,
    });

    res.json({ message: `Email envoyé à ${student.teacher.name} (${student.teacher.email})` });
  } catch (err) {
    console.error('Erreur email:', err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/chat/list - liste des users pour démarrer une conversation (tous rôles)
router.get('/chat/list', protect, async (req, res) => {
  try {
    const users = await User.find({
      _id: { $ne: req.user._id },
      role: { $ne: 'student' },
      isActive: true,
    })
      .select('_id name email role avatar assignedClass phone')
      .sort({ name: 1 });

    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users - liste des utilisateurs (admin seulement)
router.get('/', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const { role, page = 1, limit = 20 } = req.query;
    const query = role ? { role } : {};

    const users = await User.find(query)
      .select('-password')
      .populate('children', '_id')
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    let total = await User.countDocuments(query);

    // Pour admin/superadmin, inclure aussi les Student transformés en User-like
    let extraStudents = [];
    if (!role || role === 'student') {
      const students = await require('../models/Student').find({ isActive: true })
        .populate('parents', 'name')
        .populate('teacher', 'name')
        .skip((page - 1) * limit)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 });

      extraStudents = students.map(student => ({
        _id: student._id,
        name: `${student.firstName} ${student.lastName}`,
        email: `student_${student._id}@internal.local`, // email fictif
        role: 'student',
        avatar: student.profilePhoto,
        phone: null,
        children: [],
        studentProfile: student._id,
        assignedClass: student.class,
        isActive: student.isActive,
        createdAt: student.createdAt,
        updatedAt: student.updatedAt,
        fromStudent: true, // indicateur que c'est un Student transformé
        studentData: student, // données complètes du Student
      }));

      if (!role) {
        total += students.length;
      }
    }

    const allUsers = role === 'student' ? extraStudents : [...users, ...extraStudents];

    res.json({ users: allUsers, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/users - créer un utilisateur avec affectation enfants
router.post('/', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const { name, email, password, role, phone, children, assignedClass } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'Email déjà utilisé.' });

    const user = await User.create({ name, email, password, role: role || 'parent', phone, assignedClass });

    // Si parent avec enfants sélectionnés → mettre à jour Student.parents
    if (role === 'parent' && Array.isArray(children) && children.length > 0) {
      user.children = children;
      await user.save();

      await Student.updateMany(
        { _id: { $in: children } },
        { $addToSet: { parents: user._id } }
      );
    }

    res.status(201).json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/:id
router.get('/:id', protect, async (req, res) => {
  try {
    // Un utilisateur peut voir son propre profil, admin peut tout voir
    if (req.user._id.toString() !== req.params.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }
    const user = await User.findById(req.params.id).populate('children', 'firstName lastName class profilePhoto');
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/:id - modifier profil
router.put('/:id', protect, uploadImage.single('avatar'), async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.id && !['admin', 'superadmin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }
    const updates = { ...req.body };
    delete updates.password; // Ne pas permettre MAJ password par cette route
    delete updates.role;     // Ne pas permettre MAJ rôle par cette route

    if (req.file) updates.avatar = `/uploads/images/${req.file.filename}`;

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/:id/toggle - activer/désactiver un utilisateur
router.put('/:id/toggle', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ message: `Utilisateur ${user.isActive ? 'activé' : 'désactivé'}.`, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/users/:id - supprimer un utilisateur (superadmin seulement)
router.delete('/:id', protect, authorize('superadmin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    
    // Ne pas permettre suppression de superadmin lui-même
    if (user.role === 'superadmin') {
      return res.status(403).json({ message: 'Impossible de supprimer un superadmin.' });
    }

    // Si l'utilisateur est un élève, supprimer la fiche Student associée
    if (user.role === 'student') {
      let studentId = user.studentProfile;

      if (!studentId) {
        const linkedStudent = await Student.findOne({ userId: user._id });
        if (linkedStudent) studentId = linkedStudent._id;
      }

      if (studentId) {
        await Student.findByIdAndDelete(studentId);

        // Retirer l'élève des listes 'children' des parents
        await User.updateMany(
          { children: studentId },
          { $pull: { children: studentId } }
        );
      }
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Utilisateur supprimé avec succès.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/stats/teacher - stats pour le dashboard enseignant
router.get('/stats/teacher', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    const Student  = require('../models/Student');
    const Homework = require('../models/Homework');
    const Report   = require('../models/Report');
    const Message  = require('../models/Message');

    const myStudents = await Student.find({ teacher: req.user._id, isActive: true });
    const studentIds = myStudents.map(s => s._id);

    const [totalStudents, totalHomeworks, pendingSubmissions, totalReports, draftReports] = await Promise.all([
      Promise.resolve(myStudents.length),
      Homework.countDocuments({ createdBy: req.user._id, isActive: true }),
      Homework.aggregate([
        { $match: { createdBy: req.user._id } },
        { $unwind: '$submissions' },
        { $match: { 'submissions.status': 'pending' } },
        { $count: 'total' },
      ]),
      Report.countDocuments({ student: { $in: studentIds } }),
      Report.countDocuments({ student: { $in: studentIds }, isPublished: false }),
    ]);

    res.json({
      totalStudents,
      totalHomeworks,
      pendingSubmissions: pendingSubmissions[0]?.total || 0,
      totalReports,
      draftReports,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/stats/dashboard - stats pour le dashboard admin
router.get('/stats/dashboard', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const [totalStudents, totalParents, totalTeachers, activeUsers] = await Promise.all([
      require('../models/Student').countDocuments({ isActive: true }),
      User.countDocuments({ role: 'parent', isActive: true }),
      User.countDocuments({ role: 'teacher', isActive: true }),
      User.countDocuments({ isActive: true, lastSeen: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }),
    ]);
    const [totalHomeworks, pendingSubmissions] = await Promise.all([
      require('../models/Homework').countDocuments({ isActive: true }),
      require('../models/Homework').aggregate([
        { $unwind: '$submissions' },
        { $match: { 'submissions.status': 'pending' } },
        { $count: 'total' },
      ]),
    ]);
    res.json({
      totalStudents,
      totalParents,
      totalTeachers,
      activeUsers,
      totalHomeworks,
      pendingSubmissions: pendingSubmissions[0]?.total || 0,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

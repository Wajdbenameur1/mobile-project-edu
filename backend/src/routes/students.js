// students.js
const router = require('express').Router();
const Student = require('../models/Student');
const User = require('../models/User');
const mongoose = require('mongoose');
const { protect, authorize } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

// GET /api/students
router.get('/', protect, async (req, res) => {
  try {
    let query = { isActive: true };

    if (req.user.role === 'parent') {
      query = { _id: { $in: req.user.children || [] }, isActive: true };
    }

    const students = await Student.find(query)
      .populate('parents', 'name email phone')
      .populate('teacher', 'name email');

    res.json(students);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/students/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('parents', 'name email phone avatar')
      .populate('teacher', 'name email avatar');

    if (!student) return res.status(404).json({ message: 'Élève introuvable.' });

    if (req.user.role === 'parent' && !req.user.children?.includes(req.params.id)) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }

    res.json(student);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/students - créer un élève
router.post('/', protect, authorize('admin', 'superadmin', 'teacher'),
  uploadImage.single('profilePhoto'),
  async (req, res) => {
    try {
      const { firstName, lastName, dateOfBirth, gender, class: studentClass, parentIds, teacherId } = req.body;

      let parentIdsList = [];
      try {
        parentIdsList = Array.isArray(parentIds) ? parentIds : JSON.parse(parentIds || '[]');
      } catch {
        parentIdsList = parentIds ? [parentIds] : [];
      }

      const studentData = {
        firstName,
        lastName,
        dateOfBirth,
        gender,
        class: studentClass,
        parents: parentIdsList,
        teacher: teacherId,
      };

      if (req.file) {
        studentData.profilePhoto = `/uploads/images/${req.file.filename}`;
      }

      const student = await Student.create(studentData);

      // Mettre à jour User.children pour chaque parent
      if (parentIdsList.length > 0) {
        await User.updateMany(
          { _id: { $in: parentIdsList } },
          { $addToSet: { children: student._id } }
        );
      }

      res.status(201).json(student);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// PUT /api/students/:id
router.put('/:id', protect, authorize('admin', 'superadmin', 'teacher'),
  uploadImage.single('profilePhoto'),
  async (req, res) => {
    try {
      const updates = { ...req.body };
      if (req.file) updates.profilePhoto = `/uploads/images/${req.file.filename}`;

      const student = await Student.findByIdAndUpdate(req.params.id, updates, { new: true });
      res.json(student);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// POST /api/students/sync-teacher - affecter des élèves à un enseignant
router.post('/sync-teacher', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const { teacherId, studentIds } = req.body;

    if (!teacherId || !Array.isArray(studentIds)) {
      return res.status(400).json({ message: 'teacherId et studentIds (tableau) sont requis.' });
    }
    if (!mongoose.Types.ObjectId.isValid(teacherId)) {
      return res.status(400).json({ message: 'teacherId invalide.' });
    }

    const teacherObjectId = new mongoose.Types.ObjectId(teacherId);
    const validIds = studentIds.filter(id => mongoose.Types.ObjectId.isValid(id));
    const studentObjectIds = validIds.map(id => new mongoose.Types.ObjectId(id));

    // Retirer ce teacher des élèves qui ne sont plus dans la sélection
    await Student.updateMany(
      { teacher: teacherObjectId, _id: { $nin: studentObjectIds } },
      { $unset: { teacher: '' } }
    );

    // Affecter ce teacher aux élèves sélectionnés
    if (studentObjectIds.length > 0) {
      await Student.updateMany(
        { _id: { $in: studentObjectIds } },
        { $set: { teacher: teacherObjectId } }
      );
    }

    res.json({
      success: true,
      message: 'Affectation enseignant réussie',
      teacherId,
      studentCount: studentObjectIds.length,
    });
  } catch (err) {
    console.error('Erreur dans /sync-teacher:', err);
    res.status(500).json({ message: err.message });
  }
});

// POST /api/students/sync-parents - affecter des élèves à un parent
router.post('/sync-parents', protect, authorize('admin', 'superadmin', 'teacher'), async (req, res) => {
  try {
    const { parentId, studentIds } = req.body;

    if (!parentId || !Array.isArray(studentIds)) {
      return res.status(400).json({ message: 'parentId et studentIds (tableau) sont requis.' });
    }

    // Filtrer les IDs invalides avant conversion
    const validStudentIds = studentIds.filter(id => mongoose.Types.ObjectId.isValid(id));
    if (!mongoose.Types.ObjectId.isValid(parentId)) {
      return res.status(400).json({ message: 'parentId invalide.' });
    }

    const parentObjectId = new mongoose.Types.ObjectId(parentId);
    const studentObjectIds = validStudentIds.map(id => new mongoose.Types.ObjectId(id));

    console.log('sync-parents → parentId:', parentId, '| studentIds:', studentIds);

    // 1. Retirer ce parent des élèves qui ne sont plus dans la sélection
    await Student.updateMany(
      { parents: parentObjectId, _id: { $nin: studentObjectIds } },
      { $pull: { parents: parentObjectId } }
    );

    // 2. Ajouter le parentId dans Student.parents pour chaque élève sélectionné
    if (studentObjectIds.length > 0) {
      await Student.updateMany(
        { _id: { $in: studentObjectIds } },
        { $addToSet: { parents: parentObjectId } }
      );
    }

    // 3. Mettre à jour User.children du parent
    await User.findByIdAndUpdate(parentId, { children: studentObjectIds });

    const updatedStudents = await Student.find({ _id: { $in: studentObjectIds } })
      .select('firstName lastName parents');

    res.json({
      success: true,
      message: 'Synchronisation réussie',
      parentId,
      studentCount: studentObjectIds.length,
      debug: updatedStudents.map(s => ({
        student: `${s.firstName} ${s.lastName}`,
        parents: s.parents,
      })),
    });
  } catch (err) {
    console.error('Erreur dans /sync-parents:', err);
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/students/:id (soft delete)
router.delete('/:id', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    await Student.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Élève désactivé.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

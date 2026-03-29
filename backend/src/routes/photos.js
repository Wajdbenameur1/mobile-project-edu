const router = require('express').Router();
const Photo = require('../models/Photo');
const Student = require('../models/Student');
const { protect, authorize } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

// GET /api/photos/:studentId - photos d'un élève (parents seulement voient les leurs)
router.get('/:studentId', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.studentId);
    if (!student) return res.status(404).json({ message: 'Élève introuvable.' });

    // Un parent ne peut voir que les photos de ses enfants
    if (req.user.role === 'parent') {
      // Vérifier via Student.parents OU via User.children
      const User = require('../models/User');
      const freshUser = await User.findById(req.user._id).select('children');
      const childIds = (freshUser?.children || []).map(c => c.toString());
      const isParentViaChildren = childIds.includes(req.params.studentId);
      const isParentViaStudent  = student.parents.map(p => p.toString()).includes(req.user._id.toString());
      if (!isParentViaChildren && !isParentViaStudent) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }
    }

    const query = { student: req.params.studentId, isActive: true };
    // Pour les parents, pas de filtre visibleTo supplémentaire — l'accès est déjà vérifié ci-dessus

    const photos = await Photo.find(query)
      .populate('uploadedBy', 'name')
      .sort({ takenAt: -1 });

    res.json(photos);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/photos/:studentId/upload - uploader une photo (enseignant/admin)
router.post('/:studentId/upload', protect, authorize('teacher', 'admin', 'superadmin'),
  uploadImage.single('photo'),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'Aucune photo.' });

      const student = await Student.findById(req.params.studentId).populate('parents');
      if (!student) return res.status(404).json({ message: 'Élève introuvable.' });

      // La photo n'est visible qu'aux parents de cet élève
      const parentIds = student.parents.map(p => p._id);

      const photo = await Photo.create({
        student: req.params.studentId,
        photoUrl: `/uploads/images/${req.file.filename}`,
        caption: req.body.caption || '',
        uploadedBy: req.user._id,
        visibleTo: parentIds,   // PRIVACY: seulement les parents de cet élève
        takenAt: new Date(),
      });

      res.status(201).json({ message: 'Photo envoyée aux parents.', photo });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// DELETE /api/photos/:photoId
router.delete('/:photoId', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    await Photo.findByIdAndUpdate(req.params.photoId, { isActive: false });
    res.json({ message: 'Photo supprimée.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

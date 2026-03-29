const router = require('express').Router();
const Video = require('../models/Video');
const Student = require('../models/Student');
const { protect, authorize } = require('../middleware/auth');
const { uploadVideo, uploadImage } = require('../middleware/upload');

async function resolveStudentId(user) {
  if (user.studentProfile) return user.studentProfile;
  const nameParts = (user.name || '').trim().split(' ');
  const found = await Student.findOne({
    firstName: new RegExp('^' + (nameParts[0] || '') + '$', 'i'),
    lastName:  new RegExp('^' + (nameParts.slice(1).join(' ') || '') + '$', 'i'),
  });
  return found?._id || null;
}

// GET /api/videos
router.get('/', protect, async (req, res) => {
  try {
    if (req.user.role === 'parent') {
      const User = require('../models/User');
      const freshUser = await User.findById(req.user._id).select('children');
      const childrenIds = freshUser?.children || [];
      console.log('[VIDEOS] parent children:', childrenIds);
      if (childrenIds.length === 0) return res.json([]);
      const children = await Student.find({ _id: { $in: childrenIds } });
      const classes  = children.map(c => c.class);
      const childIds = children.map(c => c._id);
      const videos = await Video.find({
        isActive: true,
        $or: [
          { accessMode: 'classes',  accessibleTo:         { $in: [...classes, 'all'] } },
          { accessMode: 'students', accessibleToStudents: { $in: childIds } },
        ],
      }).populate('uploadedBy', 'name').sort({ createdAt: -1 });
      return res.json(videos);
    }

    if (req.user.role === 'student') {
      const studentId = await resolveStudentId(req.user);
      if (!studentId) return res.json([]);
      const student = await Student.findById(studentId);
      if (!student) return res.json([]);
      const videos = await Video.find({
        isActive: true,
        $or: [
          { accessMode: 'classes',  accessibleTo:         { $in: [student.class, 'all'] } },
          { accessMode: 'students', accessibleToStudents: student._id },
        ],
      }).populate('uploadedBy', 'name').sort({ createdAt: -1 });
      return res.json(videos);
    }

    // Admin / teacher / superadmin : tout voir
    const videos = await Video.find({ isActive: true })
      .populate('uploadedBy', 'name')
      .populate('accessibleToStudents', 'firstName lastName class')
      .sort({ createdAt: -1 });
    res.json(videos);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/videos/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const video = await Video.findById(req.params.id)
      .populate('uploadedBy', 'name')
      .populate('accessibleToStudents', 'firstName lastName class');
    if (!video || !video.isActive) return res.status(404).json({ message: 'Vidéo introuvable.' });
    res.json(video);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/videos/:id/view
router.post('/:id/view', protect, async (req, res) => {
  try {
    await Video.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/videos/upload
router.post('/upload', protect, authorize('teacher', 'admin', 'superadmin'),
  uploadVideo.single('video'),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'Aucun fichier vidéo.' });
      const { title, description, subject, accessibleTo, accessibleToStudents, accessMode, duration } = req.body;

      const video = await Video.create({
        title,
        description,
        subject,
        videoUrl: `/uploads/videos/${req.file.filename}`,
        duration: parseInt(duration) || 0,
        accessMode: accessMode || 'classes',
        accessibleTo:         accessMode === 'classes'  ? JSON.parse(accessibleTo         || '["all"]') : [],
        accessibleToStudents: accessMode === 'students' ? JSON.parse(accessibleToStudents || '[]')      : [],
        uploadedBy: req.user._id,
      });

      // Notifier les students concernés via socket
      const io = req.app.get('io');
      if (io) {
        const User = require('../models/User');
        let studentUsers = [];
        if (video.accessMode === 'students' && video.accessibleToStudents.length > 0) {
          studentUsers = await User.find({ studentProfile: { $in: video.accessibleToStudents } });
        } else {
          const classes = video.accessibleTo;
          const students = await Student.find(classes.includes('all') ? {} : { class: { $in: classes } });
          studentUsers = await User.find({ studentProfile: { $in: students.map(s => s._id) } });
        }
        studentUsers.forEach(u => {
          io.to(`user_${u._id}`).emit('notification', {
            type: 'new_video',
            title: '🎬 Nouvelle vidéo',
            message: `Nouvelle vidéo disponible : "${title}"`,
            videoId: video._id,
          });
        });
      }

      res.status(201).json(video);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// PUT /api/videos/:id/thumbnail
router.put('/:id/thumbnail', protect, authorize('teacher', 'admin', 'superadmin'),
  uploadImage.single('thumbnail'),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'Aucune image.' });
      const video = await Video.findByIdAndUpdate(
        req.params.id,
        { thumbnailUrl: `/uploads/images/${req.file.filename}` },
        { new: true }
      );
      res.json(video);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// DELETE /api/videos/:id
router.delete('/:id', protect, authorize('teacher', 'admin', 'superadmin'), async (req, res) => {
  try {
    await Video.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Vidéo supprimée.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const { protect } = require('../middleware/auth');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: 'Email déjà utilisé.' });

    // Seul un admin/superadmin peut créer des comptes privilégiés
    const restrictedRoles = ['admin', 'teacher', 'superadmin'];
    if (restrictedRoles.includes(role)) {
      const authHeader = req.headers.authorization;
      if (!authHeader) return res.status(403).json({ message: 'Réservé aux administrateurs.' });
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const creator = await User.findById(decoded.id);
      if (!creator || !['admin', 'superadmin'].includes(creator.role)) {
        return res.status(403).json({ message: 'Non autorisé à créer ce type de compte.' });
      }
    }

    const user = await User.create({ name, email, password, role: role || 'parent', phone });
    const token = signToken(user._id);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email et mot de passe requis.' });

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect.' });
    }
    if (!user.isActive) return res.status(403).json({ message: 'Compte désactivé.' });

    // Lier automatiquement le studentProfile si manquant
    if (user.role === 'student' && !user.studentProfile) {
      const nameParts = user.name?.trim().split(' ') || [];
      const firstName = nameParts[0];
      const lastName  = nameParts.slice(1).join(' ');
      const student = await Student.findOne({
        firstName: { $regex: new RegExp(`^${firstName}$`, 'i') },
        lastName:  { $regex: new RegExp(`^${lastName}$`, 'i') },
      });
      if (student) {
        user.studentProfile = student._id;
      }
    }

    user.lastSeen = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  try {
    let user = await User.findById(req.user._id).populate('children');

    // Lier automatiquement le studentProfile si manquant
    if (user.role === 'student' && !user.studentProfile) {
      const nameParts = user.name?.trim().split(' ') || [];
      const firstName = nameParts[0];
      const lastName  = nameParts.slice(1).join(' ');
      const student = await Student.findOne({
        firstName: { $regex: new RegExp(`^${firstName}$`, 'i') },
        lastName:  { $regex: new RegExp(`^${lastName}$`, 'i') },
      });
      if (student) {
        user.studentProfile = student._id;
        await user.save({ validateBeforeSave: false });
      }
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/auth/update-fcm  (token pour notifications push)
router.put('/update-fcm', protect, async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { fcmToken: req.body.fcmToken });
  res.json({ message: 'Token FCM mis à jour.' });
});

// PUT /api/auth/change-password
router.put('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ message: 'Mot de passe actuel incorrect.' });
    }
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Mot de passe modifié avec succès.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
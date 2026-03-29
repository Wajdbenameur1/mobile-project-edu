const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Le nom est requis'], trim: true },
    email: {
      type: String,
      required: [true, "L'email est requis"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: [true, 'Le mot de passe est requis'], minlength: 6 },
    role: {
      type: String,
      // 'student' = compte élève avec accès à son espace (devoirs, vidéos, bulletins)
      enum: ['parent', 'teacher', 'student', 'admin', 'superadmin'],
      required: true,
    },
    avatar: { type: String, default: null },
    phone: { type: String, default: null },
    // Pour les parents : liste de leurs enfants (Student refs)
    children: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    // Pour les élèves : référence vers leur profil Student
    studentProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    // Pour les enseignants : classe assignée
    assignedClass: { type: String, default: null },
    fcmToken: { type: String, default: null }, // Pour les notifications push
    isActive: { type: Boolean, default: true },
    lastSeen: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Hash du mot de passe avant sauvegarde
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Comparer mot de passe
userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Exclure le mot de passe des réponses JSON
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
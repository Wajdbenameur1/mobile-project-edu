const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    subject: { type: String, default: 'Général' },
    videoUrl: { type: String, required: true },
    thumbnailUrl: { type: String, default: null },
    duration: { type: Number, default: 0 }, // en secondes
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // Mode accès 1 : par classe (ex: ['CP', 'CE1', 'all'])
    accessibleTo: [String],

    // Mode accès 2 : par élèves spécifiques
    accessibleToStudents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],

    // 'classes' | 'students' — détermine quel filtre appliquer côté parent
    accessMode: { type: String, enum: ['classes', 'students'], default: 'classes' },

    views: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Video', videoSchema);
const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    photoUrl: { type: String, required: true },
    caption: { type: String, default: '' },
    takenAt: { type: Date, default: Date.now },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // L'enseignant/admin
    // Seuls les parents de cet élève peuvent voir cette photo
    visibleTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Photo', photoSchema);

const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName:  { type: String, required: true, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female'], default: 'male' },
    class: { type: String, required: true },
    profilePhoto: { type: String, default: null },
    // Références
    parents:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    teacher:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Données académiques
    averageScore: { type: Number, default: 0 },
    attendance: { type: Number, default: 100 }, // pourcentage
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Nom complet virtuel
studentSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

module.exports = mongoose.model('Student', studentSchema);

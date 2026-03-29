const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true },
  type: { type: String, enum: ['multiple_choice', 'text', 'photo'], required: true },
  options: [String],          // Pour QCM
  correctAnswer: [String],     // Pour correction automatique (QCM) - plusieurs réponses possibles
  points: { type: Number, default: 1 },
  imageUrl: String,           // Image optionnelle pour la question
});

const answerSchema = new mongoose.Schema({
  questionIndex: Number,
  answer: String,              // Réponse texte ou choix QCM
  photoUrl: String,            // Si type photo
  isCorrect: Boolean,          // Calculé automatiquement pour QCM
  pointsEarned: Number,
});

const submissionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Le parent
  answers: [answerSchema],
  score: { type: Number, default: null },
  maxScore: Number,
  percentage: Number,
  submittedAt: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['pending', 'auto_corrected', 'teacher_reviewed'],
    default: 'pending',
  },
  teacherComment: { type: String, default: '' },
  reviewedAt: Date,
});

const homeworkSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    subject: { type: String, default: 'Général' },
    type: { type: String, enum: ['auto_corrected', 'manual'], required: true },
    questions: [questionSchema],
    attachments: [String],      // URLs fichiers joints
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    assignedClass: String,      // Optionnel : toute une classe
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date, required: true },
    submissions: [submissionSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Homework', homeworkSchema);

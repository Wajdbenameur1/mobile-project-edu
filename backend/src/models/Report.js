const mongoose = require('mongoose');

const subjectReportSchema = new mongoose.Schema({
  subject: String,
  score: Number,         // sur 20
  grade: String,         // A, B, C, D
  comment: String,
  homeworksDone: Number,
  homeworksTotal: Number,
});

const reportSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    period: { type: String, required: true },  // ex: "Trimestre 1 - 2024"
    subjects: [subjectReportSchema],
    averageScore: { type: Number, default: 0 },
    attendance: { type: Number, default: 100 },
    behavior: { type: String, enum: ['excellent', 'good', 'average', 'poor'], default: 'good' },
    generalComment: { type: String, default: '' },
    teacherComment: { type: String, default: '' },
    isPublished: { type: Boolean, default: false }, // Visible aux parents seulement si true
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);

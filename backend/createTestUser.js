require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

async function createTestUser() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ Connecté à MongoDB");

  const user = new User({
    name: "Test User",
    email: "test4@example.com",
    password: "123456",
    role: "student"
  });

  await user.save(); // PAS de callback !
  console.log("✔️ User créé");
}

createTestUser().catch(console.error);
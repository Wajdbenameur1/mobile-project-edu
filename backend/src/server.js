require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// ✅ Chemin absolu vers le dossier uploads (même logique que upload.js)
const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ Servir les fichiers uploadés avec chemin absolu
app.use('/uploads', express.static(UPLOAD_ROOT));

// Routes
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/homework',  require('./routes/homework'));
app.use('/api/messages',  require('./routes/messages'));
app.use('/api/students',  require('./routes/students'));
app.use('/api/videos',    require('./routes/videos'));
app.use('/api/reports',   require('./routes/reports'));
app.use('/api/photos',    require('./routes/photos'));
app.use('/api/users',     require('./routes/users'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'OK', time: new Date() }));

// Test
app.get('/api/test', (req, res) => res.json({ message: 'Connexion back OK' }));

// Error handler global
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Erreur serveur',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// Socket.io
require('./socket/chat')(io);

// Rendre io accessible dans les routes
app.set('io', io);

// Connexion MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connecté');
    console.log('📁 Dossier uploads:', UPLOAD_ROOT);
    httpServer.listen(process.env.PORT || 5000, '0.0.0.0', () => {
      console.log(`🚀 Serveur démarré sur le port ${process.env.PORT || 5000}`);
    });
  })
  .catch((err) => {
    console.error('❌ Erreur MongoDB:', err.message);
    process.exit(1);
  });
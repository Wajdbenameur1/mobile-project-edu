const jwt = require('jsonwebtoken');
const { Message, Conversation } = require('../models/Message');
const User = require('../models/User');

// Map userId → socketId pour savoir qui est en ligne
const onlineUsers = new Map();

module.exports = (io) => {
  // Authentification middleware Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Token manquant'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('Utilisateur introuvable'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentification échouée'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🟢 Connecté: ${socket.user.name} (${socket.user.role})`);

    // Rejoindre la room personnelle pour les notifications
    socket.join(`user_${socket.user._id}`);

    // Enregistrer l'utilisateur en ligne
    onlineUsers.set(socket.user._id.toString(), socket.id);
    io.emit('users_online', Array.from(onlineUsers.keys()));

    // Rejoindre une conversation
    socket.on('join_conversation', async (conversationId) => {
      try {
        const conv = await Conversation.findById(conversationId);
        if (!conv || !conv.participants.map(p => p.toString()).includes(socket.user._id.toString())) {
          return socket.emit('error', { message: 'Accès refusé à cette conversation.' });
        }
        socket.join(`conv_${conversationId}`);
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // Quitter une conversation
    socket.on('leave_conversation', (conversationId) => {
      socket.leave(`conv_${conversationId}`);
    });

    // Envoyer un message texte
    socket.on('send_message', async ({ conversationId, content, type = 'text' }) => {
      try {
        // Vérifier que l'utilisateur est participant
        const conv = await Conversation.findById(conversationId);
        if (!conv || !conv.participants.map(p => p.toString()).includes(socket.user._id.toString())) {
          return socket.emit('error', { message: 'Accès refusé à cette conversation.' });
        }

        const msg = await Message.create({
          conversation: conversationId,
          sender: socket.user._id,
          content,
          type,
          readBy: [socket.user._id],
        });

        await Conversation.findByIdAndUpdate(conversationId, {
          lastMessage: msg._id,
          lastMessageAt: new Date(),
        });

        const populated = await msg.populate('sender', 'name avatar role');

        // Envoyer à tous les participants de la conversation
        io.to(`conv_${conversationId}`).emit('new_message', populated);

        // Notification push aux participants hors ligne
        const offlineParticipants = conv.participants
          .filter(p => p.toString() !== socket.user._id.toString()
            && !onlineUsers.has(p.toString()));

        // TODO: envoyer notification FCM aux offlineParticipants
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // Indicateur "en train d'écrire..."
    socket.on('typing', ({ conversationId, isTyping }) => {
      socket.to(`conv_${conversationId}`).emit('user_typing', {
        userId: socket.user._id,
        name: socket.user.name,
        isTyping,
      });
    });

    // Marquer messages comme lus
    socket.on('mark_read', async ({ conversationId }) => {
      try {
        await Message.updateMany(
          { conversation: conversationId, readBy: { $ne: socket.user._id } },
          { $push: { readBy: socket.user._id } }
        );
        socket.to(`conv_${conversationId}`).emit('messages_read', {
          conversationId,
          userId: socket.user._id,
        });
      } catch (err) {
        console.error('Erreur mark_read:', err.message);
      }
    });

    // Déconnexion
    socket.on('disconnect', () => {
      console.log(`🔴 Déconnecté: ${socket.user.name}`);
      onlineUsers.delete(socket.user._id.toString());
      io.emit('users_online', Array.from(onlineUsers.keys()));
    });
  });
};

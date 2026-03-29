const router = require('express').Router();
const { Message, Conversation } = require('../models/Message');
const { protect } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

// GET /api/messages/conversations - liste des conversations
router.get('/conversations', protect, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate('participants', 'name avatar role')
      .populate('lastMessage')
      .sort({ lastMessageAt: -1 });

    res.json(conversations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/messages/conversations - créer ou récupérer une conversation
router.post('/conversations', protect, async (req, res) => {
  try {
    const { participantId, isGroup, title, participantIds } = req.body;

    if (isGroup) {
      const conv = await Conversation.create({
        participants: [req.user._id, ...participantIds],
        isGroup: true,
        title,
        createdBy: req.user._id,
      });
      const populated = await conv.populate('participants', 'name avatar role');
      return res.status(201).json(populated);
    }

    // Conversation 1-à-1 : vérifier si elle existe déjà
    let conv = await Conversation.findOne({
      participants: { $all: [req.user._id, participantId], $size: 2 },
      isGroup: false,
    });

    if (!conv) {
      conv = await Conversation.create({
        participants: [req.user._id, participantId],
        isGroup: false,
        createdBy: req.user._id,
      });
    }

    const populated = await conv.populate('participants', 'name avatar role');
    res.json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/messages/:conversationId - messages d'une conversation
router.get('/:conversationId', protect, async (req, res) => {
  try {
    // Vérifier que l'utilisateur est participant
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv || !conv.participants.includes(req.user._id)) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }

    const messages = await Message.find({
      conversation: req.params.conversationId,
      isDeleted: false,
    })
      .populate('sender', 'name avatar role')
      .sort({ createdAt: 1 })
      .limit(100);

    // Marquer comme lus
    await Message.updateMany(
      { conversation: req.params.conversationId, readBy: { $ne: req.user._id } },
      { $push: { readBy: req.user._id } }
    );

    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/messages/:conversationId/send-image - envoyer une image
router.post('/:conversationId/send-image', protect,
  uploadImage.single('image'),
  async (req, res) => {
    try {
      const imageUrl = `/uploads/images/${req.file.filename}`;
      const msg = await Message.create({
        conversation: req.params.conversationId,
        sender: req.user._id,
        type: 'image',
        mediaUrl: imageUrl,
        content: req.body.caption || '',
      });
      await Conversation.findByIdAndUpdate(req.params.conversationId, {
        lastMessage: msg._id,
        lastMessageAt: new Date(),
      });
      const populated = await msg.populate('sender', 'name avatar role');
      res.status(201).json(populated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

module.exports = router;

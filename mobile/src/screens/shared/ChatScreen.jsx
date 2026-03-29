import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
  Image, Modal, Pressable, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import api, { API_BASE_URL } from '../../services/api';
import { getSocket } from '../../services/socket';

const API_URL = API_BASE_URL;
const QUERY_KEY = (convId) => ['messages', convId];

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function resolveUrl(url) {
  if (!url) return null;
  return url.startsWith('http') ? url : `${API_URL}${url}`;
}

// ─── Image avec état de chargement ───────────────────────────
function ImageWithFallback({ uri, isTemp }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError]   = useState(false);

  if (!uri) {
    return (
      <View style={[styles.msgImage, styles.msgImagePlaceholder]}>
        <ActivityIndicator color="#6C63FF" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.msgImage, styles.msgImagePlaceholder]}>
        <Text style={{ fontSize: 28 }}>🖼️</Text>
        <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>Image not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.msgImage}>
      {!loaded && (
        <View style={[styles.msgImage, styles.msgImagePlaceholder, StyleSheet.absoluteFill]}>
          <ActivityIndicator color="#6C63FF" />
          {isTemp && <Text style={{ fontSize: 10, color: '#aaa', marginTop: 4 }}>Sending…</Text>}
        </View>
      )}
      <Image
        source={{ uri }}
        style={[styles.msgImage, !loaded && { opacity: 0 }]}
        resizeMode="cover"
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
      />
    </View>
  );
}

// ─── Bulle de message ─────────────────────────────────────────
function MessageBubble({ msg, isMe, showAvatar, onImagePress }) {
  const isTemp = msg._id?.startsWith('temp_');

  return (
    <View style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowThem]}>
      {!isMe && showAvatar && (
        <View style={styles.msgAvatar}>
          <Text style={styles.msgAvatarText}>{msg.sender?.name?.charAt(0)?.toUpperCase()}</Text>
        </View>
      )}
      {!isMe && !showAvatar && <View style={styles.msgAvatarSpacer} />}

      <View style={[
        styles.bubble,
        isMe ? styles.bubbleMe : styles.bubbleThem,
        isTemp && styles.bubbleTemp,
        msg.type === 'image' && styles.bubbleImage,
      ]}>
        {!isMe && showAvatar && msg.type !== 'image' && (
          <Text style={styles.senderName}>{msg.sender?.name}</Text>
        )}

        {msg.type === 'image' ? (
          <TouchableOpacity
            onPress={() => {
              const uri = resolveUrl(msg.mediaUrl) || msg.localUri;
              if (uri) onImagePress(uri);
            }}
            activeOpacity={0.9}
          >
            <ImageWithFallback
              uri={resolveUrl(msg.mediaUrl) || msg.localUri}
              isTemp={isTemp}
            />
            {msg.content ? (
              <Text style={[styles.imageCaption, isMe && styles.imageCaptionMe]}>{msg.content}</Text>
            ) : null}
          </TouchableOpacity>
        ) : (
          <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{msg.content}</Text>
        )}

        <View style={styles.bubbleMeta}>
          <Text style={[styles.bubbleTime, isMe && styles.bubbleTimeMe]}>
            {isTemp ? '⏳' : formatTime(msg.createdAt)}
          </Text>
          {isMe && !isTemp && (
            <Text style={styles.readTick}>{msg.readBy?.length > 1 ? '✓✓' : '✓'}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Lightbox image ───────────────────────────────────────────
function ImageLightbox({ uri, onClose }) {
  if (!uri) return null;
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.lightboxBg} onPress={onClose}>
        <Image source={{ uri }} style={styles.lightboxImg} resizeMode="contain" />
      </Pressable>
    </Modal>
  );
}

// ─── Prévisualisation image avant envoi ───────────────────────
function ImagePreview({ asset, caption, onCaptionChange, onSend, onCancel, sending }) {
  return (
    <View style={styles.previewBar}>
      <TouchableOpacity style={styles.previewCancel} onPress={onCancel}>
        <Text style={styles.previewCancelText}>✕</Text>
      </TouchableOpacity>
      <Image source={{ uri: asset.uri }} style={styles.previewThumb} resizeMode="cover" />
      <TextInput
        style={styles.previewCaption}
        value={caption}
        onChangeText={onCaptionChange}
        placeholder="Add a caption..."
        placeholderTextColor="#bbb"
      />
      <TouchableOpacity
        style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
        onPress={onSend}
        disabled={sending}
      >
        {sending
          ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={styles.sendIcon}>➤</Text>
        }
      </TouchableOpacity>
    </View>
  );
}

// ─── Écran principal ──────────────────────────────────────────
export default function ChatScreen({ route, navigation }) {
  const { conversation } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const flatListRef = useRef(null);
  const socketRef = useRef(null);
  const typingTimer = useRef(null);

  const [text, setText] = useState('');
  const [typing, setTyping] = useState(null);
  const [lightboxUri, setLightboxUri] = useState(null);
  const [imageAsset, setImageAsset] = useState(null);   // image sélectionnée en attente
  const [imageCaption, setImageCaption] = useState('');
  const [sendingImage, setSendingImage] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);

  const convId = conversation._id;

  // Titre
  const other = conversation.participants?.find(p => (p._id || p) !== user?._id)
    || conversation.participants?.[0];
  const convTitle = conversation.isGroup
    ? (conversation.title || 'Group')
    : other?.name || 'Chat';

  useEffect(() => {
    navigation.setOptions({ title: convTitle, headerShown: true });
  }, [convTitle]);

  // ─── Messages (React Query = source de vérité) ────────────────
  const { data: messages = [], isLoading } = useQuery({
    queryKey: QUERY_KEY(convId),
    queryFn: () => api.get(`/messages/${convId}`).then(r => r.data),
    staleTime: 1000 * 60 * 10,
    refetchOnWindowFocus: false,
  });

  // ─── Socket ───────────────────────────────────────────────────
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socketRef.current = socket;

    socket.emit('join_conversation', convId);
    socket.emit('mark_read', { conversationId: convId });

    const onNewMessage = (msg) => {
      if ((msg.conversation?._id || msg.conversation) !== convId) return;

      queryClient.setQueryData(QUERY_KEY(convId), (prev = []) => {
        // Si le message existe déjà (même _id), ignorer
        if (prev.find(m => m._id === msg._id)) return prev;

        // Pour les images : chercher un temp_image à remplacer
        // (évite la race condition upload HTTP vs socket)
        if (msg.type === 'image') {
          const tempIndex = prev.findIndex(
            m => m._id.startsWith('temp_') && m.type === 'image' &&
            (m.sender?._id || m.sender) === (msg.sender?._id || msg.sender)
          );
          if (tempIndex !== -1) {
            const updated = [...prev];
            updated[tempIndex] = msg;
            return updated;
          }
        }

        // Sinon : retirer tous les temp_ de ce sender et ajouter le vrai message
        const withoutMatchingTemp = prev.filter(m =>
          !m._id.startsWith('temp_') ||
          (m.sender?._id || m.sender) !== (msg.sender?._id || msg.sender) ||
          m.type !== msg.type
        );
        return [...withoutMatchingTemp, msg];
      });

      socket.emit('mark_read', { conversationId: convId });
      queryClient.invalidateQueries(['conversations']);
    };

    const onTyping = ({ userId, name, isTyping }) => {
      if (userId === user?._id) return;
      setTyping(isTyping ? name : null);
    };

    socket.on('new_message', onNewMessage);
    socket.on('user_typing', onTyping);

    return () => {
      socket.emit('leave_conversation', convId);
      socket.off('new_message', onNewMessage);
      socket.off('user_typing', onTyping);
    };
  }, [convId]);

  // Auto-scroll
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

  // ─── Envoi texte ──────────────────────────────────────────────
  const sendText = useCallback(() => {
    const content = text.trim();
    if (!content || !socketRef.current) return;
    setText('');

    const tempMsg = {
      _id: `temp_${Date.now()}`,
      conversation: convId,
      sender: { _id: user._id, name: user.name },
      content,
      type: 'text',
      readBy: [user._id],
      createdAt: new Date().toISOString(),
    };
    queryClient.setQueryData(QUERY_KEY(convId), (prev = []) => [...prev, tempMsg]);

    socketRef.current.emit('send_message', { conversationId: convId, content, type: 'text' });
  }, [text, convId, user]);

  // ─── Sélection image ──────────────────────────────────────────
  const pickFromCamera = async () => {
    setShowAttachMenu(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission Denied', 'Allow camera access.');
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true });
    if (!result.canceled) {
      setImageAsset(result.assets[0]);
      setImageCaption('');
    }
  };

  const pickFromLibrary = async () => {
    setShowAttachMenu(false);
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, mediaTypes: ['images'] });
    if (!result.canceled) {
      setImageAsset(result.assets[0]);
      setImageCaption('');
    }
  };

  // ─── Envoi image via HTTP (POST multipart) ────────────────────
  const sendImage = async () => {
    if (!imageAsset) return;
    setSendingImage(true);

    const tempId = `temp_${Date.now()}`;
    const localUri = imageAsset.uri;

    // Optimistic update avec l'URI locale pour affichage immédiat
    const tempMsg = {
      _id: tempId,
      conversation: convId,
      sender: { _id: user._id, name: user.name },
      content: imageCaption,
      type: 'image',
      mediaUrl: null,
      localUri,          // utilisé par ImageWithFallback pendant l'upload
      readBy: [user._id],
      createdAt: new Date().toISOString(),
    };
    queryClient.setQueryData(QUERY_KEY(convId), (prev = []) => [...prev, tempMsg]);
    setImageAsset(null);
    setImageCaption('');

    try {
      // Détecter le type MIME réel
      const ext = (localUri.split('.').pop() || 'jpg').toLowerCase();
      const mimeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
      const mimeType = imageAsset.mimeType || mimeMap[ext] || 'image/jpeg';
      const fileName = `chat_${Date.now()}.${ext}`;

      const formData = new FormData();
      formData.append('image', { uri: localUri, type: mimeType, name: fileName });
      if (imageCaption) formData.append('caption', imageCaption);

      // Utiliser fetch directement (pas Axios) — l'intercepteur Axios écrase le
      // Content-Type et supprime le boundary multipart, ce qui casse l'upload.
      const token = await AsyncStorage.getItem('token');
      const fetchRes = await fetch(`${API_URL}/api/messages/${convId}/send-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        // Pas de Content-Type ici : fetch le génère avec le boundary correct
        body: formData,
      });

      if (!fetchRes.ok) {
        const errBody = await fetchRes.text();
        throw new Error(errBody || `HTTP ${fetchRes.status}`);
      }

      const data = await fetchRes.json();

      // Remplacer le temp par le vrai message (le socket peut avoir déjà fait ça)
      queryClient.setQueryData(QUERY_KEY(convId), (prev = []) => {
        // Si le vrai message est déjà là (arrivé via socket), juste retirer le temp
        if (prev.find(m => m._id === data._id)) {
          return prev.filter(m => m._id !== tempId);
        }
        // Sinon remplacer le temp par le vrai message
        return prev.map(m => m._id === tempId ? data : m);
      });
      queryClient.invalidateQueries(['conversations']);
    } catch (err) {
      // En cas d'erreur : retirer le message temporaire
      queryClient.setQueryData(QUERY_KEY(convId), (prev = []) =>
        prev.filter(m => m._id !== tempId)
      );
      Alert.alert('Error', 'Unable to send the photo.');
    } finally {
      setSendingImage(false);
    }
  };
  // ─── Frappe ───────────────────────────────────────────────────
  const handleTyping = (val) => {
    setText(val);
    if (!socketRef.current) return;
    socketRef.current.emit('typing', { conversationId: convId, isTyping: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socketRef.current?.emit('typing', { conversationId: convId, isTyping: false });
    }, 1500);
  };

  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#6C63FF" />;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      {/* Liste des messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={m => m._id}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item, index }) => {
          const isMe = (item.sender?._id || item.sender) === user?._id;
          const prevMsg = messages[index - 1];
          const showAvatar = !isMe && (
            !prevMsg ||
            (prevMsg.sender?._id || prevMsg.sender) !== (item.sender?._id || item.sender)
          );
          return (
            <MessageBubble
              msg={item}
              isMe={isMe}
              showAvatar={showAvatar}
              onImagePress={(uri) => setLightboxUri(uri)}
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Text style={styles.emptyChatIcon}>👋</Text>
            <Text style={styles.emptyChatText}>Start the conversation</Text>
          </View>
        }
      />

      {/* Indicateur de frappe */}
      {typing && (
        <View style={styles.typingWrap}>
          <Text style={styles.typingText}>{typing} is typing...</Text>
        </View>
      )}

      {/* Prévisualisation image */}
      {imageAsset ? (
        <ImagePreview
          asset={imageAsset}
          caption={imageCaption}
          onCaptionChange={setImageCaption}
          onSend={sendImage}
          onCancel={() => { setImageAsset(null); setImageCaption(''); }}
          sending={sendingImage}
        />
      ) : (
        /* Barre de saisie normale */
        <View style={styles.inputBar}>
          {/* Bouton pièce jointe */}
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={() => setShowAttachMenu(v => !v)}
            activeOpacity={0.7}
          >
            <Text style={styles.attachIcon}>📎</Text>
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            value={text}
            onChangeText={handleTyping}
            placeholder="Message..."
            placeholderTextColor="#bbb"
            multiline
            maxLength={1000}
          />

          <TouchableOpacity
            style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
            onPress={sendText}
            disabled={!text.trim()}
            activeOpacity={0.8}
          >
            <Text style={styles.sendIcon}>➤</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Menu pièce jointe */}
      {showAttachMenu && !imageAsset && (
        <View style={styles.attachMenu}>
          <TouchableOpacity style={styles.attachOption} onPress={pickFromCamera}>
            <Text style={styles.attachOptionIcon}>📷</Text>
            <Text style={styles.attachOptionText}>Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.attachOption} onPress={pickFromLibrary}>
            <Text style={styles.attachOptionIcon}>🖼️</Text>
            <Text style={styles.attachOptionText}>Gallery</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.attachOptionClose} onPress={() => setShowAttachMenu(false)}>
            <Text style={{ color: '#888', fontSize: 13 }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lightbox */}
      <ImageLightbox uri={lightboxUri} onClose={() => setLightboxUri(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#f0eeff' },
  messagesList:       { padding: 12, paddingBottom: 8, gap: 2 },

  // Messages
  msgRow:             { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 2 },
  msgRowMe:           { justifyContent: 'flex-end' },
  msgRowThem:         { justifyContent: 'flex-start' },
  msgAvatar:          { width: 30, height: 30, borderRadius: 15, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center', marginRight: 6, marginBottom: 2 },
  msgAvatarText:      { fontSize: 12, fontWeight: '800', color: '#fff' },
  msgAvatarSpacer:    { width: 36 },

  bubble:             { maxWidth: '72%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, marginBottom: 1 },
  bubbleMe:           { backgroundColor: '#6C63FF', borderBottomRightRadius: 4 },
  bubbleThem:         { backgroundColor: '#fff', borderBottomLeftRadius: 4, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
  bubbleTemp:         { opacity: 0.6 },
  bubbleImage:        { padding: 4, paddingBottom: 6 },

  senderName:         { fontSize: 11, fontWeight: '700', color: '#6C63FF', marginBottom: 4 },
  bubbleText:         { fontSize: 15, color: '#1a1a2e', lineHeight: 21 },
  bubbleTextMe:       { color: '#fff' },
  msgImage:           { width: 210, height: 160, borderRadius: 14, overflow: 'hidden', backgroundColor: '#e8e8e8' },
  msgImagePlaceholder:{ alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0eeff' },
  imageCaption:       { fontSize: 13, color: '#333', marginTop: 5, marginHorizontal: 4 },
  imageCaptionMe:     { color: 'rgba(255,255,255,0.9)' },

  bubbleMeta:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4, gap: 4 },
  bubbleTime:         { fontSize: 10, color: 'rgba(0,0,0,0.35)' },
  bubbleTimeMe:       { color: 'rgba(255,255,255,0.6)' },
  readTick:           { fontSize: 11, color: 'rgba(255,255,255,0.7)' },

  emptyChat:          { alignItems: 'center', paddingTop: 80 },
  emptyChatIcon:      { fontSize: 48, marginBottom: 12 },
  emptyChatText:      { fontSize: 15, color: '#aaa' },

  typingWrap:         { paddingHorizontal: 16, paddingVertical: 4 },
  typingText:         { fontSize: 12, color: '#999', fontStyle: 'italic' },

  // Barre de saisie
  inputBar:           { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1, borderColor: '#eee', gap: 6 },
  attachBtn:          { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f0eeff', alignItems: 'center', justifyContent: 'center' },
  attachIcon:         { fontSize: 18 },
  input:              { flex: 1, backgroundColor: '#f5f5f5', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, maxHeight: 120, color: '#333' },
  sendBtn:            { width: 42, height: 42, borderRadius: 21, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled:    { backgroundColor: '#ddd' },
  sendIcon:           { fontSize: 16, color: '#fff', marginLeft: 2 },

  // Menu pièce jointe
  attachMenu:         { backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#eee', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  attachOption:       { alignItems: 'center', backgroundColor: '#f8f7ff', borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12, gap: 4 },
  attachOptionIcon:   { fontSize: 26 },
  attachOptionText:   { fontSize: 12, color: '#555', fontWeight: '600' },
  attachOptionClose:  { marginLeft: 'auto', padding: 8 },

  // Prévisualisation image
  previewBar:         { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1, borderColor: '#eee', gap: 8 },
  previewCancel:      { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f0f0f0', alignItems: 'center', justifyContent: 'center' },
  previewCancelText:  { fontSize: 14, color: '#888', fontWeight: '700' },
  previewThumb:       { width: 48, height: 48, borderRadius: 10 },
  previewCaption:     { flex: 1, backgroundColor: '#f5f5f5', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 14, color: '#333' },

  // Lightbox
  lightboxBg:         { flex: 1, backgroundColor: 'rgba(0,0,0,0.93)', justifyContent: 'center', alignItems: 'center' },
  lightboxImg:        { width: '95%', height: '80%', borderRadius: 8 },
});
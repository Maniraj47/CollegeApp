import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { collection, query, where, onSnapshot, addDoc, doc, serverTimestamp } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';
import { useAuth } from '../../hooks/useAuth';
import { avatarUrl } from '../../utils/avatar';
import { timeLabel } from '../../utils/timeLabel';

const C = {
  background: '#fafbfc',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#f0f2f5',
  surfaceHighest: '#e4e6eb',
  primary: '#003ec7',
  primaryContainer: '#0052ff',
  onPrimary: '#ffffff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
};

const ChatDetailScreen = ({ route }: any) => {
  const navigation = useNavigation<any>();
  const { user, userData } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [partnerInfo, setPartnerInfo] = useState('');
  const scrollViewRef = useRef<any>(null);

  const { chat } = route.params || {
    chat: {
      id: 'default',
      recipientId: 'default',
      user: 'Student',
      avatar: avatarUrl(null, 'Student'),
    },
  };

  const partnerId = chat.recipientId || chat.id;
  const partnerName = chat.user || chat.name || 'Student';
  const partnerAvatar = avatarUrl(chat.avatar, partnerName);
  const myUid = user?.uid || '';

  // Department and year under the partner's name
  useEffect(() => {
    if (!partnerId) return;
    return onSnapshot(doc(firestore, 'users', partnerId), (snap) => {
      setPartnerInfo([snap.data()?.department, snap.data()?.year].filter(Boolean).join(' • '));
    }, (err) => console.warn('Error loading chat partner:', err));
  }, [partnerId]);

  // Listen to Firestore messages between myUid and partnerId
  useEffect(() => {
    if (!myUid || !partnerId) return;

    try {
      const q = query(
        collection(firestore, 'messages'),
        where('participants', 'array-contains', myUid)
      );

      const unsub = onSnapshot(q, (snapshot) => {
        const fetched: any[] = [];
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' });
          const currentThreadId = [myUid, partnerId].sort().join('_');
          if (
            data.threadId === currentThreadId ||
            (data.senderId === myUid && data.recipientId === partnerId) ||
            (data.senderId === partnerId && data.recipientId === myUid)
          ) {
            fetched.push({
              id: docSnap.id,
              ...data,
              outgoing: data.senderId === myUid,
              sending: docSnap.metadata.hasPendingWrites,
            });
          }
        });

        // Sort ascending by time
        fetched.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
          return timeA - timeB;
        });

        setMessages(fetched);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      }, (err) => {
        console.warn('Error loading messages:', err);
        Alert.alert('Could not load messages', 'Please check your connection and try again.');
      });

      return () => unsub();
    } catch (err) {
      console.warn('Error fetching messages in ChatDetailScreen:', err);
    }
  }, [myUid, partnerId]);

  const handleSend = async (typed: string) => {
    const text = typed.trim();
    if (!text || !myUid || !partnerId) return;

    const myName = userData?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Student';
    const myAvatar = avatarUrl(userData?.photoUrl || user?.photoURL, myName);
    const threadId = [myUid, partnerId].sort().join('_');

    setInputText('');

    try {
      await addDoc(collection(firestore, 'messages'), {
        threadId,
        participants: [myUid, partnerId],
        senderId: myUid,
        senderName: myName,
        senderAvatar: myAvatar,
        recipientId: partnerId,
        recipientName: partnerName,
        recipientAvatar: partnerAvatar,
        text,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Failed to send message:', err);
      setInputText(text);
      Alert.alert('Message not sent', 'Please check your connection and try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
            <Text style={styles.iconTxt}>←</Text>
          </Pressable>
          
          <View style={styles.headerProfile}>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: partnerAvatar }} style={styles.avatar} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.headerName} numberOfLines={1}>{partnerName}</Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              </View>
              {partnerInfo ? <Text style={styles.partnerInfo}>{partnerInfo}</Text> : null}
            </View>
          </View>
          
        </View>

        {/* Chat Area */}
        <ScrollView 
          ref={scrollViewRef}
          contentContainerStyle={styles.chatScroll} 
          style={styles.chatArea}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 36, marginBottom: 8 }}>👋</Text>
              <Text style={styles.emptyTitle}>Start a conversation with {partnerName}</Text>
              <Text style={styles.emptySubtitle}>Say hello to start chatting in real-time!</Text>
            </View>
          ) : (
            messages.map((msg: any) => {
              const timeDisplay = timeLabel(msg.createdAt);

              return (
                <View key={msg.id} style={[styles.messageRow, msg.outgoing ? styles.messageRowOutgoing : styles.messageRowIncoming]}>
                  {!msg.outgoing && <Image source={{ uri: partnerAvatar }} style={styles.messageAvatar} />}
                  <View style={[styles.messageColumn, { alignItems: msg.outgoing ? 'flex-end' : 'flex-start' }]}>
                    <View style={[styles.bubble, msg.outgoing ? styles.bubbleOutgoing : styles.bubbleIncoming]}>
                      <Text style={msg.outgoing ? styles.textOutgoing : styles.textIncoming}>{msg.text}</Text>
                    </View>
                    <View style={styles.timeRow}>
                      <Text style={styles.messageTime}>{timeDisplay}</Text>
                      {msg.outgoing && <Text style={styles.readReceipt}>{msg.sending ? '…' : '✓'}</Text>}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Input Area */}
        <View style={styles.inputArea}>
          <View style={styles.inputContainer}>
            <TextInput 
              style={styles.textInput}
              placeholder={`Message ${partnerName.split(' ')[0]}...`}
              placeholderTextColor={C.outline}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={(e) => handleSend(e.nativeEvent.text)} // Return can arrive before the last letter reaches state, so take the text from the event
              submitBehavior="submit"
              maxLength={2000}
            />
          </View>
          
          <Pressable 
            style={[styles.sendBtn, !inputText.trim() && { opacity: 0.5 }]} 
            onPress={() => handleSend(inputText)}
            disabled={!inputText.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            <Text style={styles.sendBtnTxt}>➤</Text>
          </Pressable>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.surfaceLowest },
  container: { flex: 1, backgroundColor: C.background },
  
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 8, 
    paddingVertical: 10,
    backgroundColor: C.surfaceLowest,
    borderBottomWidth: 1,
    borderBottomColor: C.surfaceContainer,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  iconTxt: { fontSize: 24, color: C.onSurface },
  
  headerProfile: { flex: 1, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarContainer: { position: 'relative' },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  headerName: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: C.onSurface },
  verifiedBadge: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.primaryContainer, justifyContent: 'center', alignItems: 'center' },
  verifiedText: { color: 'white', fontSize: 8, fontWeight: 'bold' },
  partnerInfo: { fontSize: 12, color: C.primary, fontWeight: '600' },
  
  chatArea: { flex: 1 },
  chatScroll: { padding: 16, flexGrow: 1, justifyContent: 'flex-end' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.onSurface, marginBottom: 4 },
  emptySubtitle: { fontSize: 13, color: C.onSurfaceVariant },

  messageRow: { flexDirection: 'row', marginBottom: 14, alignItems: 'flex-end' },
  messageRowIncoming: { justifyContent: 'flex-start' },
  messageRowOutgoing: { justifyContent: 'flex-end' },
  messageAvatar: { width: 32, height: 32, borderRadius: 16, marginRight: 8 },
  
  messageColumn: { maxWidth: '75%' },
  bubble: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18 },
  bubbleIncoming: { backgroundColor: C.surfaceLowest, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: C.surfaceContainer },
  bubbleOutgoing: { backgroundColor: C.primaryContainer, borderBottomRightRadius: 4 },
  
  textIncoming: { fontSize: 14, color: C.onSurface, lineHeight: 20 },
  textOutgoing: { fontSize: 14, color: C.onPrimary, lineHeight: 20 },
  
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, paddingHorizontal: 4 },
  messageTime: { fontSize: 11, color: C.outline },
  readReceipt: { fontSize: 11, color: C.primary },

  inputArea: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: C.surfaceLowest, borderTopWidth: 1, borderTopColor: C.surfaceContainer, gap: 10 },
  inputContainer: { flex: 1, backgroundColor: C.surfaceContainer, borderRadius: 24, paddingHorizontal: 16, height: 46, justifyContent: 'center' },
  textInput: { fontSize: 14, color: C.onSurface, height: 46 },
  sendBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnTxt: { color: 'white', fontSize: 18, marginLeft: 2 },
});

export default ChatDetailScreen;

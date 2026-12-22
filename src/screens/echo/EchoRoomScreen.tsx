import React, { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { useEchoRoom } from '../../hooks/useEchoRoom';
import { leaveRoom, MAX_MESSAGE_LENGTH, sendRoomMessage, showMyName } from '../../services/echo';

const tryAgain = (title: string) => () => Alert.alert(title, 'Please check your connection and try again.');

const EchoRoomScreen = () => {
  const navigation = useNavigation<any>();
  const { roomId, myEchoId } = useRoute<any>().params as { roomId: string; myEchoId: string };
  const { user, userData } = useAuth();
  const { room, title, people, messages, nameShown, failed } = useEchoRoom(roomId, myEchoId, user?.uid);
  const [text, setText] = useState('');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const send = async (typed: string) => {
    const message = typed.trim();
    if (!message) return;
    setText('');
    try {
      await sendRoomMessage(roomId, myEchoId, message);
    } catch (err) {
      console.warn('[Echo] message not sent:', err);
      setText(message);
      tryAgain('Message not sent')();
    }
  };

  const askShowName = () => Alert.alert('Show your name?', `People in this room will see "${userData?.displayName}". You cannot hide it again.`, [
    { text: 'Stay hidden', style: 'cancel' },
    { text: 'Show my name', onPress: () => showMyName(roomId, myEchoId, userData!.displayName).catch(tryAgain('Name not shown')) },
  ]);

  const askLeave = () => Alert.alert('Not for you?', 'You leave this room and your line is removed.', [
    { text: 'Stay', style: 'cancel' },
    {
      text: 'Leave',
      style: 'destructive',
      onPress: () => {
        if (!room || !user) return;
        leaveRoom(room, user.uid, myEchoId).then(() => navigation.goBack()).catch(tryAgain('Could not leave'));
      },
    },
  ]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            <Text style={styles.sub}>{people.length} people who mean the same</Text>
          </View>
          <Pressable onPress={askLeave} hitSlop={10} accessibilityRole="button"><Text style={styles.leave}>Not for me</Text></Pressable>
        </View>

        <ScrollView
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => messages?.length && scroll.current?.scrollToEnd({ animated: true })}
        >
          <Text style={styles.section}>Why you are together</Text>
          {people.map((person) => (
            <View key={person.id} style={[styles.person, person.isHelper && styles.helper]}>
              <Text style={styles.personName}>{person.name}{person.isHelper ? ' can help' : ''}</Text>
              <Text style={styles.personText}>“{person.text}”</Text>
              {person.match && (
                <Text style={styles.reason}>
                  Match {Math.round(person.match.score * 100)}%: {person.match.reason.mine.join(', ') || 'your line'} ↔ {person.match.reason.theirs.join(', ') || 'their line'}
                </Text>
              )}
            </View>
          ))}

          {!nameShown && userData?.displayName ? (
            <Pressable onPress={askShowName} accessibilityRole="button">
              <Text style={styles.showName}>Your name is hidden. Show it?</Text>
            </Pressable>
          ) : null}

          {failed && <Text style={styles.empty}>Could not load this room. Check your connection.</Text>}
          {messages?.length === 0 && <Text style={styles.empty}>You all have the same thing on your mind. Say hello.</Text>}
          {messages?.map((m) => (
            <View key={m.id} style={[styles.bubble, m.isMine ? styles.mine : styles.theirs]}>
              {!m.isMine && <Text style={styles.bubbleName}>{m.name}</Text>}
              <Text style={m.isMine ? styles.mineText : styles.theirsText}>{m.text}</Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Write to the room"
            accessibilityLabel="Write to the room"
            placeholderTextColor="#737688"
            value={text}
            onChangeText={setText}
            maxLength={MAX_MESSAGE_LENGTH}
            submitBehavior="submit"
            onSubmitEditing={(e) => send(e.nativeEvent.text)} // Return can arrive before the last letter reaches state, so take the text from the event
          />
          <Pressable style={[styles.sendBtn, !text.trim() && styles.off]} onPress={() => send(text)} disabled={!text.trim()} accessibilityRole="button">
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eceef0' },
  back: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  backText: { fontSize: 24, color: '#191c1e' },
  title: { fontSize: 18, fontWeight: '800', color: '#191c1e' },
  sub: { fontSize: 13, color: '#434656' },
  leave: { fontSize: 14, fontWeight: '600', color: '#b3261e' },
  content: { padding: 16, flexGrow: 1 },
  section: { fontSize: 15, fontWeight: '700', color: '#191c1e', marginBottom: 8 },
  person: { backgroundColor: '#fff4e2', borderRadius: 14, padding: 12, marginBottom: 8 },
  helper: { backgroundColor: '#e2f6ea' },
  personName: { fontSize: 13, fontWeight: '700', color: '#191c1e' },
  personText: { fontSize: 15, lineHeight: 21, color: '#191c1e', marginTop: 2 },
  reason: { fontSize: 13, color: '#7a4b00', marginTop: 6 },
  showName: { fontSize: 14, fontWeight: '600', color: '#003ec7', textAlign: 'center', paddingVertical: 12 },
  empty: { fontSize: 14, color: '#5d6072', textAlign: 'center', marginTop: 16 },
  bubble: { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: '#0052ff', borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#eceef0', borderBottomLeftRadius: 4 },
  bubbleName: { fontSize: 12, fontWeight: '700', color: '#434656', marginBottom: 2 },
  mineText: { fontSize: 15, lineHeight: 20, color: '#ffffff' },
  theirsText: { fontSize: 15, lineHeight: 20, color: '#191c1e' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: '#eceef0' },
  input: { flex: 1, height: 46, borderRadius: 23, backgroundColor: '#eceef0', paddingHorizontal: 16, fontSize: 15, color: '#191c1e' },
  sendBtn: { height: 46, borderRadius: 23, paddingHorizontal: 18, backgroundColor: '#0052ff', justifyContent: 'center' },
  sendText: { color: '#ffffff', fontWeight: '700' },
  off: { opacity: 0.45 },
});

export default EchoRoomScreen;

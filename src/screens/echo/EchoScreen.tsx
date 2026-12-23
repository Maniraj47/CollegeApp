import React, { useState } from 'react';
import { Alert, Keyboard, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import EchoMap from '../../components/EchoMap';
import { useAuth } from '../../hooks/useAuth';
import { useEcho } from '../../hooks/useEcho';
import { EXAMPLE_LINES, needsUrgentCare, VOICES_TO_OPEN } from '../../nlp/rooms';
import { deleteEcho, MAX_ECHO_LENGTH, sendEcho } from '../../services/echo';

const INTENT_LABEL = { need: 'Need', offer: 'Offer', problem: 'Problem' };

const takeBack = (echoId: string) => deleteEcho(echoId)
  .catch(() => Alert.alert('Not removed', 'Please check your connection and try again.'));

const EchoScreen = () => {
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const inDanger = needsUrgentCare(draft);
  const echo = useEcho(user?.uid, inDanger ? '' : draft); // never compare such a line with others
  const selected = selectedId ? echo.inspect(selectedId) : null;
  const canSend = draft.trim().length >= 3 && !sending && !echo.loading && !inDanger;

  const send = async () => {
    if (!user || !canSend) return;
    if (echo.alreadySaid) {
      Alert.alert('You already said this', 'Your earlier line is still looking for its people, or already has a room.');
      return;
    }
    setSending(true);
    try {
      await sendEcho(user.uid, draft.trim());
      setDraft('');
      setSelectedId(null);
    } catch (err) {
      console.warn('[Echo] not sent:', err);
      Alert.alert('Not sent', 'Please check your connection and try again. Your text is still here.');
    } finally {
      setSending(false);
    }
  };

  const select = (echoId: string) => {
    Keyboard.dismiss(); // it would cover the card
    setSelectedId(echoId);
  };

  let status = '';
  if (echo.failed) status = 'Could not load Echo. Check your connection.';
  else if (echo.loading) status = 'Listening...';
  else if (echo.meaning) status = echo.matches ? `${echo.matches} ${echo.matches === 1 ? 'line means' : 'lines mean'} the same` : 'Nobody has said this yet. Be the first.';
  else status = echo.dots.length ? 'Tap a dot to read it. Type to see who means the same.' : 'No lines yet. Say the first one.';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={styles.row}>
          <Text style={[styles.title, styles.flex]}>Echo</Text>
          <Pressable style={styles.pulseBtn} onPress={() => navigation.navigate('Pulse')} accessibilityRole="button">
            <Text style={styles.pulseText}>📈 Campus Pulse</Text>
          </Pressable>
        </View>
        <Text style={styles.subtitle}>Say what is on your mind. When {VOICES_TO_OPEN} people mean the same, a room opens by itself.</Text>

        <View style={styles.inputBox}>
          <TextInput
            style={styles.input}
            placeholder="What is on your mind?"
            accessibilityLabel="What is on your mind?"
            placeholderTextColor="#7f8bb8"
            value={draft}
            onChangeText={setDraft}
            maxLength={MAX_ECHO_LENGTH}
            multiline
          />
          {!inDanger && (
            <Pressable style={[styles.sendBtn, !canSend && styles.off]} onPress={send} disabled={!canSend} accessibilityRole="button">
              <Text style={styles.sendText}>{sending ? 'Sending' : 'Send'}</Text>
            </Pressable>
          )}
        </View>

        {inDanger ? (
          <View style={styles.careCard}>
            <Text style={styles.careTitle}>Please talk to someone now</Text>
            <Text style={styles.careText}>You matter. Tele-MANAS is free, private and open all day and night.</Text>
            <Pressable style={styles.careBtn} onPress={() => Linking.openURL('tel:14416')} accessibilityRole="button">
              <Text style={styles.careBtnText}>Call 14416</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.privacy}>Students can read your line. They cannot see that you wrote it.</Text>
        )}

        {!draft && !echo.loading && !echo.failed && !echo.dots.length && (
          <View style={styles.examples}>
            <Text style={styles.examplesText}>Not sure what to say? Try one. Nothing is sent until you press Send.</Text>
            {EXAMPLE_LINES.map((line) => (
              <Pressable key={line} style={styles.example} onPress={() => setDraft(line)} accessibilityRole="button">
                <Text style={styles.lineText}>{line}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {echo.meaning && (
          <View style={styles.chips}>
            <Text style={[styles.chip, styles.chipStrong]}>{INTENT_LABEL[echo.meaning.intent]}</Text>
            <Text style={[styles.chip, styles.chipStrong]}>{echo.meaning.topic ?? 'Topic not clear yet'}</Text>
            {echo.meaning.place && <Text style={styles.chip}>📍 {echo.meaning.place}</Text>}
            {echo.meaning.time && <Text style={styles.chip}>🕒 {echo.meaning.time}</Text>}
          </View>
        )}

        {echo.myRooms.map(({ room, myEchoId, title }) => (
          <Pressable
            key={room.id}
            style={styles.roomCard}
            onPress={() => navigation.navigate('EchoRoom', { roomId: room.id, myEchoId })}
            accessibilityRole="button"
          >
            <View style={styles.flex}>
              <Text style={styles.roomTitle}>{title}</Text>
              <Text style={styles.roomSub}>
                {room.voices.length} voices{room.helpers.length ? `, ${room.helpers.length} can help` : ''}
              </Text>
            </View>
            <Text style={styles.roomOpen}>Enter room</Text>
          </Pressable>
        ))}

        <Text style={styles.status}>{status}</Text>
        <EchoMap size={Math.min(width - 32, 420)} typing={Boolean(echo.meaning)} dots={echo.dots} selectedId={selectedId} onSelect={select} />

        {echo.mineWaiting.length > 0 && <Text style={styles.sectionTitle}>Your lines, still waiting</Text>}
        {echo.mineWaiting.map(({ echo: line, voices, isOffer }) => (
          <View key={line.id} style={[styles.card, styles.row]}>
            <View style={styles.flex}>
              <Text style={styles.lineText}>{line.text}</Text>
              <Text style={styles.cardSub}>{isOffer ? 'Waiting for people who need this' : `${voices} of ${VOICES_TO_OPEN} voices`}</Text>
            </View>
            <Pressable onPress={() => takeBack(line.id)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.takeBack}>Take back</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {selected && (
        <View style={styles.detail}>
          <View style={styles.row}>
            <Text style={[styles.lineText, styles.flex]}>“{selected.echo.text}”</Text>
            <Pressable onPress={() => setSelectedId(null)} hitSlop={14} accessibilityRole="button" accessibilityLabel="Close">
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.cardSub}>
            {selected.topic ?? 'Topic not clear'}
            {selected.room ? `, in a room of ${selected.room.people}` : ', still waiting'}
          </Text>
          {selected.match && (
            <Text style={styles.reason}>
              Match {Math.round(selected.match.score * 100)}%
              {selected.match.reason.topic ? `. Your words: ${selected.match.reason.mine.join(', ') || 'none'}. Their words: ${selected.match.reason.theirs.join(', ') || 'none'}.` : '. No shared topic.'}
            </Text>
          )}
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#050a1f' },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 130 },
  title: { fontSize: 30, fontWeight: '800', color: '#ffffff', letterSpacing: -0.8 },
  pulseBtn: { minHeight: 44, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 14, backgroundColor: '#1b2653' },
  pulseText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  subtitle: { fontSize: 15, lineHeight: 21, color: '#b6c0e4', marginTop: 4, marginBottom: 16 },
  inputBox: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: '#121b40', borderRadius: 18, padding: 8, gap: 8 },
  input: { flex: 1, minHeight: 44, maxHeight: 110, color: '#ffffff', fontSize: 16, paddingHorizontal: 8, paddingTop: 11, paddingBottom: 11 },
  sendBtn: { height: 44, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#0052ff', justifyContent: 'center' },
  sendText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  off: { opacity: 0.45 },
  privacy: { fontSize: 12, color: '#8d9ac9', marginTop: 8 },
  examples: { gap: 8, marginTop: 16 },
  examplesText: { color: '#b6c0e4', fontSize: 14, lineHeight: 20 },
  example: { minHeight: 44, justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#33406f', backgroundColor: '#121b40', paddingHorizontal: 14, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { color: '#d5dcf5', fontSize: 13, backgroundColor: '#1b2653', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5 },
  chipStrong: { color: '#0b1230', backgroundColor: '#ffb454', fontWeight: '700' },
  roomCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffb454', borderRadius: 18, padding: 16, marginTop: 14 },
  roomTitle: { fontSize: 18, fontWeight: '800', color: '#1d1403' },
  roomSub: { fontSize: 13, color: '#4b3710', marginTop: 2 },
  roomOpen: { fontSize: 14, fontWeight: '700', color: '#1d1403' },
  status: { color: '#d5dcf5', fontSize: 14, textAlign: 'center', marginTop: 18, marginBottom: 10 },
  card: { backgroundColor: '#121b40', borderRadius: 16, padding: 14, marginTop: 12 },
  detail: { position: 'absolute', left: 16, right: 16, bottom: 108, backgroundColor: '#26325f', borderRadius: 18, padding: 16 }, // above the tab bar
  close: { color: '#b6c0e4', fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lineText: { color: '#ffffff', fontSize: 15, lineHeight: 21 },
  cardSub: { color: '#8d9ac9', fontSize: 13, marginTop: 4 },
  reason: { color: '#ffcf8f', fontSize: 13, lineHeight: 19, marginTop: 8 },
  sectionTitle: { color: '#ffffff', fontSize: 16, fontWeight: '700', marginTop: 22 },
  takeBack: { color: '#ff9d8a', fontSize: 14, fontWeight: '600' },
  careCard: { backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginTop: 12 },
  careTitle: { fontSize: 17, fontWeight: '800', color: '#191c1e' },
  careText: { fontSize: 14, lineHeight: 20, color: '#434656', marginTop: 4 },
  careBtn: { backgroundColor: '#0052ff', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 12 },
  careBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
});

export default EchoScreen;

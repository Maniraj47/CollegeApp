import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { usePulse } from '../../hooks/usePulse';
import { dayText, LINES_TO_SHOW, linesText, Pulse, PULSE_DAYS, topicDetails, trendText } from '../../nlp/pulse';
import { MAX_PULSE_LINES } from '../../services/echo';

const CHART_HEIGHT = 90;

const Tile = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <View style={styles.card} accessible>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value}</Text>
    <Text style={styles.note}>{note}</Text>
  </View>
);

const PulseCards = ({ days, thisWeek, lastWeek, topics, growing, hidden }: Pulse) => {
  const busiest = Math.max(...days, 1);
  const [top] = topics;
  return (
    <>
      <Tile
        label="Said in the last 7 days"
        value={linesText(thisWeek)}
        note={thisWeek + lastWeek ? trendText(thisWeek, lastWeek) : 'Nothing said yet'}
      />
      {growing && <Tile label="Growing fastest" value={growing.topic} note={trendText(growing.count, growing.before)} />}

      <View style={styles.card}>
        <Text style={styles.label}>What students need most, last 7 days</Text>
        {topics.map((topic) => (
          <View key={topic.topic} style={styles.topic} accessible>
            <View style={styles.row}>
              <Text style={styles.topicName}>{topic.topic}</Text>
              <Text style={styles.count}>{linesText(topic.count)}</Text>
            </View>
            <View style={[styles.bar, { width: `${(topic.count / top.count) * 100}%` }]} />
            <Text style={styles.note}>{topicDetails(topic)}</Text>
          </View>
        ))}
        {!topics.length && (
          <Text style={styles.empty}>No topic has {LINES_TO_SHOW} lines yet. When students speak up in Echo, their needs show here.</Text>
        )}
        {hidden > 0 && <Text style={[styles.note, styles.hidden]}>{linesText(hidden)} not shown: the topic is too small or not clear.</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Lines per day</Text>
        <View style={styles.days}>
          {days.map((count, i) => (
            <View key={dayText(i)} style={styles.day} accessible accessibilityLabel={`${dayText(i)}: ${linesText(count)}`}>
              <View style={[styles.column, i < PULSE_DAYS / 2 && styles.before, { height: (count / busiest) * CHART_HEIGHT }]} />
            </View>
          ))}
        </View>
        <View style={styles.row}>
          <Text style={styles.axis}>Week before</Text>
          <Text style={styles.axis}>Last 7 days</Text>
        </View>
      </View>
    </>
  );
};

const PulseScreen = () => {
  const navigation = useNavigation();
  const { pulse, failed, isCut } = usePulse();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backIcon}>←</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Campus Pulse</Text>
        <View style={styles.back} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {failed && <Text style={styles.empty}>Could not load Campus Pulse. Check your connection.</Text>}
        {!failed && !pulse && <Text style={styles.empty}>Listening...</Text>}
        {!failed && pulse && <PulseCards {...pulse} />}
        <Text style={styles.note}>
          Counted from Echo lines on your phone. No names and no lines are shown here, and a topic shows only after {LINES_TO_SHOW} lines. The app can put a line under the wrong topic.
          {isCut ? ` Only the newest ${MAX_PULSE_LINES} lines are counted, so the week before may look too small.` : ''}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  back: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  backIcon: { fontSize: 24, color: '#434656' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0052ff', letterSpacing: -0.5 },
  scroll: { backgroundColor: '#f7f9fb' },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 18 },
  label: { fontSize: 14, fontWeight: '600', color: '#5b6072' },
  value: { fontSize: 26, fontWeight: '800', color: '#191c1e', letterSpacing: -0.5, marginTop: 6, marginBottom: 2 },
  note: { fontSize: 13, lineHeight: 19, color: '#5b6072' },
  hidden: { marginTop: 18 },
  topic: { marginTop: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  topicName: { flex: 1, fontSize: 16, fontWeight: '700', color: '#191c1e' },
  count: { fontSize: 15, color: '#191c1e', fontVariant: ['tabular-nums'] },
  bar: { height: 12, marginTop: 8, marginBottom: 6, backgroundColor: '#0052ff', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  empty: { fontSize: 15, lineHeight: 22, color: '#5b6072', marginTop: 14 },
  days: { flexDirection: 'row', gap: 2, height: CHART_HEIGHT, marginTop: 16, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#dfe3ea' },
  day: { flex: 1, justifyContent: 'flex-end' },
  column: { backgroundColor: '#0052ff', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  before: { backgroundColor: '#8591a8' },
  axis: { flex: 1, textAlign: 'center', fontSize: 12, color: '#5b6072' },
});

export default PulseScreen;

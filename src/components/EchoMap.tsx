import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { MATCH_SCORE } from '../nlp/echo';
import { Echo, MATCH_RING, placeOnMap } from '../nlp/rooms';

const DOT = 16;
const TOUCH = 32;

type Props = {
  size: number;
  typing: boolean;
  dots: { echo: Echo; index: number; isMine: boolean; score: number | null }[];
  selectedId: string | null;
  onSelect: (echoId: string) => void;
};

/** Every dot is a line someone wrote. While you type, lines with a close meaning drift to the centre. */
const EchoMap = ({ size, typing, dots, selectedId, onSelect }: Props) => {
  const half = size / 2;
  const ring = size * MATCH_RING;
  return (
    <View style={[styles.map, { width: size, height: size, borderRadius: half }]}>
      <View style={[styles.ring, typing && styles.ringOn, { width: ring, height: ring, borderRadius: half }]} />
      <Text style={[styles.ringLabel, { top: half - ring / 2 + 8 }]}>same meaning</Text>
      <View style={[styles.centre, typing && styles.centreOn]}><Text style={styles.centreText}>You</Text></View>
      {dots.map(({ echo, index, isMine, score }) => {
        const { x, y } = placeOnMap(index, score);
        const isMatch = score !== null && score >= MATCH_SCORE;
        return (
          <Animated.View
            key={echo.id}
            layout={LinearTransition.springify()}
            style={[styles.spot, { left: half + x * half - TOUCH / 2, top: half + y * half - TOUCH / 2 }]}
          >
            <Pressable style={styles.touch} onPress={() => onSelect(echo.id)} accessibilityRole="button" accessibilityLabel={`Line: ${echo.text}`}>
              <View style={[styles.dot, isMine && styles.dotMine, isMatch && styles.dotMatch, selectedId === echo.id && styles.dotSelected]} />
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  map: { alignSelf: 'center', backgroundColor: '#0b1230', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed', borderColor: '#33406f' },
  ringOn: { borderColor: '#ffb454', backgroundColor: 'rgba(255,180,84,0.07)' },
  ringLabel: { position: 'absolute', fontSize: 10, color: '#8d9ac9' },
  centre: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#26325f', justifyContent: 'center', alignItems: 'center' },
  centreOn: { backgroundColor: '#0052ff' },
  centreText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  spot: { position: 'absolute', width: TOUCH, height: TOUCH },
  touch: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: '#5f74c4' },
  dotMine: { backgroundColor: '#ffffff' },
  dotMatch: { backgroundColor: '#ffb454' },
  dotSelected: { borderWidth: 3, borderColor: '#ffffff', width: DOT + 6, height: DOT + 6, borderRadius: DOT },
});

export default EchoMap;

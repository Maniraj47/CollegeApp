import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { firestore } from '../config/firebaseConfig';

const MAX_NAME_LENGTH = 60;

type Props = { uid: string; currentName: string; onClose: () => void };

const ChangeNameModal = ({ uid, currentName, onClose }: Props) => {
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canSave = name.trim().length > 0 && !saving;

  const save = async (typed: string) => {
    if (!typed.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(firestore, 'users', uid), { displayName: typed.trim() });
      onClose();
    } catch (err) {
      console.warn('Error saving name:', err);
      setError('Name not saved. Please check your connection and try again.');
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Change Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            autoCapitalize="words"
            accessibilityLabel="Your name"
            onSubmitEditing={(e) => save(e.nativeEvent.text)} // Return can arrive before the last letter reaches state, so take the text from the event
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.buttons}>
            <Pressable style={styles.button} onPress={onClose} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.button, styles.save, !canSave && styles.disabled]} onPress={() => save(name)} disabled={!canSave} accessibilityRole="button">
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.5)' },
  card: { backgroundColor: '#ffffff', borderRadius: 24, padding: 20 },
  title: { fontSize: 18, fontWeight: '700', color: '#191c1e', marginBottom: 16 },
  input: { height: 50, borderWidth: 1, borderColor: '#c3c5d9', borderRadius: 12, paddingHorizontal: 16, fontSize: 16, color: '#191c1e' },
  error: { color: '#d32f2f', fontSize: 14, marginTop: 8 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 20 },
  button: { flex: 1, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: '#eceef0' },
  save: { backgroundColor: '#003ec7' },
  disabled: { opacity: 0.5 },
  cancelText: { fontSize: 16, fontWeight: '600', color: '#191c1e' },
  saveText: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
});

export default ChangeNameModal;

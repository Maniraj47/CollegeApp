import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, ActivityIndicator, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';
import { useAuth } from '../../hooks/useAuth';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  primary: '#003ec7',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outlineVariant: '#c3c5d9',
};

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'BIO-TECH'];
const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

const CustomSelect = ({ label, value, options, onSelect }: { label: string, value: string, options: string[], onSelect: (v: string) => void }) => {
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <>
      <View style={styles.inputGroup}>
        <Text style={styles.label}>{label}</Text>
        <Pressable style={styles.input} onPress={() => setModalVisible(true)}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={{ color: value ? C.onSurface : '#9ca3af', fontSize: 16 }}>
              {value || `Select ${label}`}
            </Text>
          </View>
        </Pressable>
      </View>

      <Modal visible={modalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setModalVisible(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select {label}</Text>
            {options.map((opt) => (
              <Pressable
                key={opt}
                style={styles.modalOption}
                onPress={() => {
                  onSelect(opt);
                  setModalVisible(false);
                }}
              >
                <Text style={[styles.modalOptionText, value === opt && { color: C.primary, fontWeight: '700' }]}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

const OnboardingScreen = () => {
  const { user, userData, logout } = useAuth();
  
  const [name, setName] = useState(user?.displayName || userData?.displayName || '');
  const [regNo, setRegNo] = useState(userData?.regNo || '');
  const [department, setDepartment] = useState(userData?.department || '');
  const [year, setYear] = useState(userData?.year || '');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fill the name once the account or profile name arrives (it can load after mount).
  const suggestedName = userData?.displayName || user?.displayName || '';
  useEffect(() => {
    if (suggestedName) {
      setName((current) => current || suggestedName);
    }
  }, [suggestedName]);

  const handleCompleteSetup = async () => {
    if (!name.trim() || !regNo.trim() || !department.trim() || !year.trim()) {
      setError('Please fill out all fields.');
      return;
    }

    if (!user) return;

    try {
      setLoading(true);
      setError('');

      const trimmedName = name.trim();
      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          uid: user.uid,
          id: user.uid,
          email: user.email,
          name: trimmedName,
          displayName: trimmedName,
          regNo: regNo.trim().toUpperCase(),
          department,
          year,
          role: 'student',
          ...(user.photoURL ? { photoUrl: user.photoURL } : {}),
          ...(userData ? {} : { createdAt: serverTimestamp() }),
          onboardingCompleted: true,
        },
        { merge: true },
      );
      // onSnapshot listener in useAuth will automatically advance navigation
    } catch (err) {
      console.warn('Error saving onboarding details:', err);
      setError('Could not save your details. Please check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.header}>
          <Text style={styles.title}>Complete Setup</Text>
          <Text style={styles.subtitle}>Welcome! Let's get your profile set up so you can connect with your campus.</Text>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Jane Doe"
              placeholderTextColor="#9ca3af"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Registration Number</Text>
            <TextInput
              style={styles.input}
              value={regNo}
              onChangeText={setRegNo}
              placeholder="e.g. 21BCE1234"
              placeholderTextColor="#9ca3af"
              autoCapitalize="characters"
            />
          </View>

          <CustomSelect
            label="Department"
            value={department}
            options={DEPARTMENTS}
            onSelect={setDepartment}
          />

          <CustomSelect
            label="Year of Study"
            value={year}
            options={YEARS}
            onSelect={setYear}
          />

          <Pressable style={styles.btn} onPress={handleCompleteSetup} disabled={loading} accessibilityRole="button">
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Complete Profile</Text>
            )}
          </Pressable>

          <Pressable style={styles.signOutBtn} onPress={logout} disabled={loading} accessibilityRole="button">
            <Text style={styles.signOutText}>Use a different account</Text>
          </Pressable>
        </View>
        
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.background },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
  
  header: { marginBottom: 32 },
  title: { fontSize: 32, fontWeight: '800', color: C.onSurface, marginBottom: 8, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: C.onSurfaceVariant, lineHeight: 22 },
  errorText: { color: '#dc2626', marginTop: 12, fontSize: 14, fontWeight: '500' },
  
  form: { gap: 20 },
  inputGroup: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600', color: C.onSurfaceVariant, marginLeft: 4 },
  input: {
    height: 56,
    backgroundColor: C.surfaceLowest,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: C.outlineVariant,
    fontSize: 16,
    color: C.onSurface,
  },
  
  btn: {
    backgroundColor: C.primary,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    shadowColor: C.primary,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  btnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  signOutBtn: { alignSelf: 'center', paddingVertical: 8 },
  signOutText: { color: C.primary, fontSize: 15, fontWeight: '600' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { width: '100%', backgroundColor: 'white', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 16, color: C.onSurface, textAlign: 'center' },
  modalOption: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  modalOptionText: { fontSize: 16, color: C.onSurface, textAlign: 'center' },
});

export default OnboardingScreen;

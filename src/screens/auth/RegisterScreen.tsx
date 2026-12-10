import React from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, firestore } from '../../config/firebaseConfig';
import {
  GoogleSignInCancelledError,
  isGoogleSignInAvailable,
  signInWithGoogle,
} from '../../services/googleSignin';
import {
  getAuthErrorMessage,
  isUniversityEmail,
  isValidEmail,
  MIN_PASSWORD_LENGTH,
  UNIVERSITY_EMAIL_HINT,
} from '../../utils/authHelpers';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#eceef0',
  primary: '#003ec7',
  primaryContainer: '#0052ff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
  outlineVariant: '#c3c5d9',
};

const RegisterScreen = ({ navigation }: any) => {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleRegister = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isUniversityEmail(trimmedEmail)) {
      setError(UNIVERSITY_EMAIL_HINT);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { user } = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(user, { displayName: trimmedName });
      // Profile starts incomplete; onboarding collects reg no, department and year.
      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          uid: user.uid,
          id: user.uid,
          name: trimmedName,
          displayName: trimmedName,
          email: user.email,
          role: 'student',
          onboardingCompleted: false,
          createdAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      setError(getAuthErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    try {
      setLoading(true);
      setError('');
      await signInWithGoogle();
    } catch (err) {
      if (!(err instanceof GoogleSignInCancelledError)) {
        setError(getAuthErrorMessage(err, 'Google sign-up failed. Please try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          <View style={styles.headerContainer}>
            <View style={styles.logoIcon}><Text style={styles.logoIconText}>🎓</Text></View>
            <Text style={styles.logoText}>College Hub</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.title}>Create an account</Text>
              <Text style={styles.subtitle}>Sign up with your university email to get started.</Text>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            <View style={styles.form}>
              
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Full Name</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>👤</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder="Jane Doe"
                    placeholderTextColor={C.outlineVariant}
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>University Email</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>✉️</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder="student@university.edu"
                    placeholderTextColor={C.outlineVariant}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
                <Text style={styles.infoText}>ℹ️ {UNIVERSITY_EMAIL_HINT}</Text>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>🔒</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                    placeholderTextColor={C.outlineVariant}
                    secureTextEntry
                    autoCapitalize="none"
                    textContentType="newPassword"
                    value={password}
                    onChangeText={setPassword}
                  />
                </View>
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm Password</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>🔒</Text>
                  <TextInput 
                    style={styles.input}
                    placeholder="Re-enter password"
                    placeholderTextColor={C.outlineVariant}
                    secureTextEntry
                    autoCapitalize="none"
                    textContentType="newPassword"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>
              </View>

              <Pressable
                style={styles.checkboxRow}
                onPress={() => setAcceptedTerms((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedTerms }}
              >
                <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                  {acceptedTerms ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
                <Text style={styles.checkboxText}>
                  I agree to the <Text style={styles.termsText}>Terms of Service</Text> and <Text style={styles.termsText}>Privacy Policy</Text>.
                </Text>
              </Pressable>

              <Pressable style={[styles.submitBtn, loading && styles.btnDisabled]} onPress={handleRegister} disabled={loading} accessibilityRole="button">
                {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>Create Account</Text>}
              </Pressable>

              {isGoogleSignInAvailable && (
                <>
                  <View style={styles.divider}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>OR</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  <Pressable style={[styles.googleBtn, loading && styles.btnDisabled]} onPress={handleGoogleRegister} disabled={loading} accessibilityRole="button">
                    <Text style={styles.googleBtnText}>Sign up with Google</Text>
                  </Pressable>
                </>
              )}

              <View style={styles.loginRow}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <Pressable onPress={() => navigation.navigate('Login')} disabled={loading}>
                  <Text style={styles.loginLink}>Log in</Text>
                </Pressable>
              </View>
            </View>
          </View>
          
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.background },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 16, justifyContent: 'center', paddingVertical: 24 },
  
  headerContainer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24, justifyContent: 'center' },
  logoIcon: { backgroundColor: C.primaryContainer, padding: 8, borderRadius: 12 },
  logoIconText: { fontSize: 24 },
  logoText: { fontSize: 28, fontWeight: '800', color: C.primary },
  
  card: { backgroundColor: C.surfaceLowest, borderRadius: 16, padding: 24, shadowColor: C.primary, shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 4 }, borderWidth: 1, borderColor: '#e6e8ea' },
  
  cardHeader: { marginBottom: 24 },
  title: { fontSize: 24, fontWeight: '700', color: C.onSurface, marginBottom: 4 },
  subtitle: { fontSize: 16, color: C.onSurfaceVariant },
  errorText: { color: '#dc2626', marginTop: 8, fontSize: 14, fontWeight: '500' },
  
  form: { gap: 16 },
  inputGroup: { gap: 4 },
  label: { fontSize: 12, fontWeight: '600', color: C.onSurfaceVariant, marginLeft: 4 },
  
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceContainer, borderRadius: 8, height: 48 },
  inputIcon: { paddingHorizontal: 12, fontSize: 16, color: C.outline },
  input: { flex: 1, height: '100%', fontSize: 16, color: C.onSurface },
  infoText: { fontSize: 11, color: C.primary, marginLeft: 4, marginTop: 4 },
  
  checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: C.outline, backgroundColor: C.surfaceLowest, marginTop: 2 },
  checkboxText: { flex: 1, fontSize: 14, color: C.onSurfaceVariant, lineHeight: 20 },
  checkboxChecked: { backgroundColor: C.primary, borderColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  checkmark: { color: '#ffffff', fontSize: 14, fontWeight: '800', lineHeight: 16 },
  termsText: { color: C.onSurface, fontWeight: '600' },
  btnDisabled: { opacity: 0.6 },
  
  submitBtn: { backgroundColor: C.primary, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginTop: 16, shadowColor: 'rgba(0,0,0,0.1)', shadowOpacity: 1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  submitBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.outlineVariant },
  dividerText: { marginHorizontal: 16, fontSize: 14, color: C.outline, fontWeight: '600' },
  
  googleBtn: { backgroundColor: C.surfaceLowest, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.outlineVariant },
  googleBtnText: { color: C.onSurface, fontSize: 16, fontWeight: '600' },
  
  
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  loginText: { fontSize: 16, color: C.onSurfaceVariant },
  loginLink: { fontSize: 16, color: C.primary, fontWeight: '600' },
  
});

export default RegisterScreen;

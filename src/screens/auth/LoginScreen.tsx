import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../config/firebaseConfig';
import {
  GoogleSignInCancelledError,
  isGoogleSignInAvailable,
  signInWithGoogle,
} from '../../services/googleSignin';
import { getAuthErrorMessage, isUniversityEmail, isValidEmail, UNIVERSITY_EMAIL_HINT } from '../../utils/authHelpers';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#edf2f7',
  primary: '#003ec7',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
  outlineVariant: '#c3c5d9',
  error: '#dc2626',
};

type Busy = 'email' | 'google' | 'reset' | null;

const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');

  const handleEmailLogin = async (typedPassword: string) => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !typedPassword) {
      setError('Please enter your email and password.');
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
    try {
      setBusy('email');
      setError('');
      await signInWithEmailAndPassword(auth, trimmedEmail, typedPassword);
      // useAuth picks up the new session and switches screens.
    } catch (err) {
      setError(getAuthErrorMessage(err, 'Sign in failed. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setBusy('google');
      setError('');
      await signInWithGoogle();
    } catch (err) {
      if (!(err instanceof GoogleSignInCancelledError)) {
        setError(getAuthErrorMessage(err, 'Google sign-in failed. Please try again.'));
      }
    } finally {
      setBusy(null);
    }
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Enter your account email above, then tap "Forgot password?".');
      return;
    }
    try {
      setBusy('reset');
      setError('');
      await sendPasswordResetEmail(auth, trimmedEmail);
      Alert.alert(
        'Check your inbox',
        `If an account exists for ${trimmedEmail}, a password reset link has been sent.`,
      );
    } catch (err) {
      setError(getAuthErrorMessage(err, 'Could not send reset email. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const isBusy = busy !== null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.logoContainer}>
            <View style={styles.logoIcon}><Text style={styles.logoIconText}>🎓</Text></View>
            <Text style={styles.logoText}>College Hub</Text>
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in with your university account to connect with your campus.</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>University Email</Text>
              <TextInput
                style={styles.input}
                placeholder="student@university.edu"
                placeholderTextColor={C.outlineVariant}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                value={email}
                onChangeText={setEmail}
                editable={!isBusy}
                accessibilityLabel="University email"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  placeholder="Enter your password"
                  placeholderTextColor={C.outlineVariant}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={(e) => handleEmailLogin(e.nativeEvent.text)} // Return can arrive before the last letter reaches state, so take the text from the event
                  value={password}
                  onChangeText={setPassword}
                  editable={!isBusy}
                  accessibilityLabel="Password"
                />
                <Pressable
                  style={styles.showBtn}
                  onPress={() => setShowPassword((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Text style={styles.showBtnText}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              style={styles.forgotBtn}
              onPress={handleForgotPassword}
              disabled={isBusy}
              accessibilityRole="button"
            >
              <Text style={styles.forgotText}>
                {busy === 'reset' ? 'Sending reset link...' : 'Forgot password?'}
              </Text>
            </Pressable>

            {error ? (
              <Text style={styles.errorText} accessibilityLiveRegion="polite">{error}</Text>
            ) : null}

            <Pressable
              style={[styles.primaryBtn, isBusy && styles.btnDisabled]}
              onPress={() => handleEmailLogin(password)}
              disabled={isBusy}
              accessibilityRole="button"
            >
              {busy === 'email' ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Sign In</Text>
              )}
            </Pressable>

            {isGoogleSignInAvailable && (
              <>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  style={[styles.googleBtn, isBusy && styles.btnDisabled]}
                  onPress={handleGoogleLogin}
                  disabled={isBusy}
                  accessibilityRole="button"
                >
                  {busy === 'google' ? (
                    <ActivityIndicator color={C.primary} style={styles.googleSpinner} />
                  ) : (
                    <Text style={styles.googleIcon}>G</Text>
                  )}
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </Pressable>
              </>
            )}

            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>Don't have an account? </Text>
              <Pressable onPress={() => navigation.navigate('Register')} disabled={isBusy}>
                <Text style={styles.registerLink}>Sign up</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, justifyContent: 'center', paddingVertical: 32 },

  logoContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 32 },
  logoIcon: { width: 48, height: 48, backgroundColor: C.primary, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  logoIconText: { fontSize: 24 },
  logoText: { fontSize: 26, fontWeight: '800', color: C.primary },

  header: { marginBottom: 24 },
  title: { fontSize: 32, fontWeight: '800', color: C.onSurface, marginBottom: 8, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: C.onSurfaceVariant, lineHeight: 22 },

  form: { gap: 14 },
  inputGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: C.onSurfaceVariant, marginLeft: 4 },
  input: {
    height: 52,
    backgroundColor: C.surfaceLowest,
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: C.outlineVariant,
    fontSize: 16,
    color: C.onSurface,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, paddingRight: 72 },
  showBtn: { position: 'absolute', right: 8, paddingHorizontal: 10, paddingVertical: 8 },
  showBtnText: { color: C.primary, fontWeight: '700', fontSize: 14 },

  forgotBtn: { alignSelf: 'flex-end', paddingVertical: 2 },
  forgotText: { color: C.primary, fontWeight: '600', fontSize: 14 },

  errorText: { color: C.error, fontSize: 14, fontWeight: '500' },

  primaryBtn: {
    backgroundColor: C.primary,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
    shadowColor: C.primary,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  btnDisabled: { opacity: 0.6 },

  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { marginHorizontal: 12, fontSize: 12, fontWeight: '700', color: '#94a3b8', letterSpacing: 0.8 },

  googleBtn: {
    backgroundColor: C.surfaceLowest,
    height: 56,
    borderRadius: 28,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.outlineVariant,
  },
  googleIcon: { fontSize: 20, fontWeight: '800', marginRight: 12, color: '#DB4437' },
  googleSpinner: { marginRight: 12 },
  googleBtnText: { color: C.onSurface, fontSize: 16, fontWeight: '700' },

  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 12 },
  registerPrompt: { fontSize: 15, color: C.onSurfaceVariant },
  registerLink: { fontSize: 15, color: C.primary, fontWeight: '700' },
});

export default LoginScreen;

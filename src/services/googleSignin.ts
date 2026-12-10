import { NativeModules, TurboModuleRegistry } from 'react-native';
import { GoogleAuthProvider, signInWithCredential, signOut, UserCredential } from 'firebase/auth';
import { auth } from '../config/firebaseConfig';
import { isUniversityEmail, UNIVERSITY_EMAIL_HINT } from '../utils/authHelpers';

const GOOGLE_WEB_CLIENT_ID = '182883918097-r0q0p9sfaavq4f2t3dvhtc2e8cd5t655.apps.googleusercontent.com';
const GOOGLE_IOS_CLIENT_ID = '182883918097-u736b15ls1nuulqd7gm1d8b4f2ebeu1p.apps.googleusercontent.com';

// Native Google Sign-In only exists in a development/production build, not in Expo Go.
const hasNativeModule = Boolean(
  NativeModules?.RNGoogleSignin || TurboModuleRegistry.get?.('RNGoogleSignin'),
);

const NativeGoogleSignin = hasNativeModule
  ? require('@react-native-google-signin/google-signin').GoogleSignin
  : null;

if (NativeGoogleSignin) {
  NativeGoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
  });
}

export const isGoogleSignInAvailable = Boolean(NativeGoogleSignin);

export class GoogleSignInCancelledError extends Error {}

/** Signs in with Google and Firebase. Only university accounts are accepted. */
export const signInWithGoogle = async (): Promise<UserCredential> => {
  if (!NativeGoogleSignin) {
    throw new Error('Google Sign-In is not available on this build. Please use email and password.');
  }

  await NativeGoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await NativeGoogleSignin.signIn();
  if (result?.type === 'cancelled' || !result?.data) {
    throw new GoogleSignInCancelledError('Google sign-in was cancelled.');
  }

  const { idToken, user } = result.data;
  if (!isUniversityEmail(user?.email)) {
    await NativeGoogleSignin.signOut();
    throw new Error(UNIVERSITY_EMAIL_HINT);
  }
  if (!idToken) {
    throw new Error('Google did not return a sign-in token. Please try again.');
  }

  const credential = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  if (!isUniversityEmail(credential.user.email)) {
    await signOut(auth);
    throw new Error(UNIVERSITY_EMAIL_HINT);
  }
  return credential;
};

export const signOutGoogle = async () => {
  if (!NativeGoogleSignin) return;
  try {
    await NativeGoogleSignin.signOut();
  } catch (err) {
    console.warn('[GoogleSignin] signOut failed:', err);
  }
};

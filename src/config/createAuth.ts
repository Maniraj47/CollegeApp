import { FirebaseApp } from 'firebase/app';
import { Auth, initializeAuth, getReactNativePersistence, Persistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The React Native build of firebase/auth exports this, but the default typings omit it.
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: typeof AsyncStorage): Persistence;
}

// Native: keep the signed-in session across app restarts.
export const createAuth = (app: FirebaseApp): Auth =>
  initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });

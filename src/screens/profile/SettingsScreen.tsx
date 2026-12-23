import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../config/firebaseConfig';
import ChangeNameModal from '../../components/ChangeNameModal';
import { useAuth } from '../../hooks/useAuth';
import { avatarUrl } from '../../utils/avatar';
import { getAuthErrorMessage } from '../../utils/authHelpers';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#eceef0',
  primary: '#003ec7', // CollegeHub blue
  primaryContainer: '#e6eeff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outlineVariant: '#f0f2f5',
  danger: '#d32f2f',
};


const sendReset = async (email: string) => {
  try {
    await sendPasswordResetEmail(auth, email);
    Alert.alert('Check your inbox', `We sent a link to ${email}. Open it to set a new password.`);
  } catch (err) {
    Alert.alert('Email not sent', getAuthErrorMessage(err, 'Please try again.'));
  }
};

const SettingsScreen = () => {
  const [isNameOpen, setIsNameOpen] = useState(false);
  const navigation = useNavigation<any>();
  const { user, userData, logout } = useAuth();
  const myAvatar = avatarUrl(userData?.photoUrl || user?.photoURL, userData?.displayName || user?.displayName);

  const handleChangePassword = () => {
    const email = user?.email;
    if (!email) return;
    Alert.alert('Change Password', `We will email a secure link to ${email}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send Link', onPress: () => sendReset(email) },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.menuIcon}>←</Text>
        </Pressable>
        <Text style={styles.headerTitle}>College Hub</Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Image source={{ uri: myAvatar }} style={styles.profileAvatar} />
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.screenTitle}>Settings</Text>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.card}>
            <Pressable style={styles.row} onPress={() => setIsNameOpen(true)} accessibilityRole="button">
              <View style={styles.rowLeft}>
                <Text style={styles.icon}>👤</Text>
                <Text style={styles.rowText}>Change Name</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
            <View style={styles.divider} />
            <Pressable style={styles.row} onPress={handleChangePassword} accessibilityRole="button">
              <View style={styles.rowLeft}>
                <Text style={styles.icon}>🔒</Text>
                <Text style={styles.rowText}>Change Password</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </View>
        </View>

        {/* Logout Button */}
        <Pressable 
          style={styles.logoutCard} 
          onPress={async () => {
            try {
              await logout();
            } catch (err: any) {
              Alert.alert('Logout failed', err?.message || 'Please try again.');
            }
          }}
          accessibilityRole="button"
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={styles.logoutIcon}>🚪</Text>
            <Text style={styles.logoutText}>Logout</Text>
          </View>
        </Pressable>

      </ScrollView>

      {isNameOpen && user ? (
        <ChangeNameModal
          uid={user.uid}
          currentName={userData?.displayName || user.displayName || ''}
          onClose={() => setIsNameOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.surfaceLowest },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 56,
    backgroundColor: C.surfaceLowest,
  },
  iconBtn: { padding: 8, marginLeft: -8 },
  menuIcon: { fontSize: 24, color: C.onSurfaceVariant, fontWeight: '400' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: C.primary, letterSpacing: -0.5 },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: C.primaryContainer,
  },
  
  scroll: { backgroundColor: C.background },
  content: { padding: 20, paddingBottom: 40 },
  screenTitle: { fontSize: 32, fontWeight: '700', color: C.onSurface, marginBottom: 24 },
  
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: C.primary, marginBottom: 12, marginLeft: 4 },
  
  card: { backgroundColor: C.surfaceLowest, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, minHeight: 64 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  icon: { fontSize: 20, color: C.onSurfaceVariant, width: 24, textAlign: 'center' },
  rowText: { fontSize: 16, color: C.onSurface, fontWeight: '400' },
  chevron: { fontSize: 24, color: '#b0b5c1', fontWeight: '300' },
  
  divider: { height: 1, backgroundColor: '#f0f2f5', marginLeft: 56 },
  
  logoutCard: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 16,
    padding: 16,
    minHeight: 64,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  logoutIcon: { fontSize: 20, color: C.danger },
  logoutText: { fontSize: 16, fontWeight: '600', color: C.danger },
});

export default SettingsScreen;

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';
import { useAuth } from '../../hooks/useAuth';
import { avatarUrl } from '../../utils/avatar';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#eceef0',
  surfaceHigh: '#e6e8ea',
  primary: '#003ec7',
  primaryContainer: '#0052ff',
  primaryFixedDim: '#b7c4ff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
};

type Listing = { id: string; title?: string; price?: string; image?: string; [key: string]: any };

const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const { user, userData } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);

  const displayName = userData?.displayName || user?.displayName || 'Student';
  const photo = avatarUrl(userData?.photoUrl || user?.photoURL, displayName);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(firestore, 'products'), where('sellerId', '==', user.uid));
    return onSnapshot(
      q,
      (snap) => setListings(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.warn('[Profile] listings snapshot error:', err),
    );
  }, [user?.uid]);

  const details = [
    { label: 'Email', value: userData?.email || user?.email },
    { label: 'Registration No.', value: userData?.regNo },
    { label: 'Department', value: userData?.department },
    { label: 'Year', value: userData?.year },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.iconTxt}>←</Text>
        </Pressable>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <View style={styles.cover} />

        <View style={styles.profileSection}>
          <View style={styles.mainAvatarContainer}>
            <Image source={{ uri: photo }} style={styles.mainAvatar} />
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.profileName}>{displayName}</Text>
            <View style={styles.verifiedBadge}><Text style={styles.verifiedText}>✓</Text></View>
          </View>
          <Text style={styles.profileSub}>
            {[userData?.department, userData?.year].filter(Boolean).join(' • ') || 'Student'}
          </Text>
        </View>

        <View style={styles.card}>
          {details.map((row, i) => (
            <View key={row.label} style={[styles.detailRow, i > 0 && styles.detailDivider]}>
              <Text style={styles.detailLabel}>{row.label}</Text>
              <Text style={styles.detailValue} numberOfLines={1}>{row.value || '—'}</Text>
            </View>
          ))}
        </View>

        <Pressable
          style={styles.settingsCard}
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
        >
          <Text style={styles.settingsIcon}>⚙️</Text>
          <View style={styles.flex}>
            <Text style={styles.settingsTitle}>Settings</Text>
            <Text style={styles.settingsSub}>Account & Security</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>My Listings ({listings.length})</Text>
        {listings.length === 0 ? (
          <Text style={styles.emptyText}>You have not listed anything yet.</Text>
        ) : (
          listings.map((item) => (
            <Pressable
              key={item.id}
              style={styles.listingRow}
              onPress={() => navigation.navigate('ProductDetail', { product: item })}
              accessibilityRole="button"
            >
              {item.image ? <Image source={{ uri: item.image }} style={styles.listingImage} /> : null}
              <View style={styles.flex}>
                <Text style={styles.listingTitle} numberOfLines={1}>{item.title || 'Untitled listing'}</Text>
                <Text style={styles.listingPrice}>{item.price || ''}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.surfaceLowest }, // same as the header
  page: { backgroundColor: C.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 52,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: C.primaryContainer, letterSpacing: -0.5 },
  iconBtn: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  iconTxt: { fontSize: 18 },

  content: { flexGrow: 1, paddingBottom: 40 },
  cover: { width: '100%', height: 120, backgroundColor: C.primaryFixedDim },

  profileSection: { paddingHorizontal: 16, marginTop: -40 },
  mainAvatarContainer: { width: 96, height: 96, borderRadius: 48, backgroundColor: C.background, padding: 4, marginBottom: 12 },
  mainAvatar: { width: '100%', height: '100%', borderRadius: 44 },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  profileName: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: C.onSurface },
  verifiedBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  verifiedText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  profileSub: { fontSize: 14, color: C.onSurfaceVariant, fontWeight: '500' },

  card: { margin: 16, marginBottom: 0, backgroundColor: C.surfaceLowest, borderRadius: 16, borderWidth: 1, borderColor: C.surfaceContainer, paddingHorizontal: 16 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, gap: 12 },
  detailDivider: { borderTopWidth: 1, borderTopColor: C.surfaceContainer },
  detailLabel: { fontSize: 14, color: C.outline, fontWeight: '600' },
  detailValue: { flexShrink: 1, fontSize: 14, color: C.onSurface, fontWeight: '600' },

  settingsCard: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 16, backgroundColor: C.surfaceContainer, borderRadius: 16, padding: 16 },
  settingsIcon: { fontSize: 24 },
  settingsTitle: { fontSize: 16, fontWeight: '600', color: C.onSurface },
  settingsSub: { fontSize: 12, color: C.outline, marginTop: 2 },
  chevron: { fontSize: 22, color: C.outline },

  sectionTitle: { fontSize: 18, fontWeight: '700', color: C.onSurface, marginHorizontal: 16, marginTop: 8, marginBottom: 12 },
  emptyText: { fontSize: 14, color: C.outline, marginHorizontal: 16 },
  listingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 10, backgroundColor: C.surfaceLowest, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: C.surfaceContainer },
  listingImage: { width: 52, height: 52, borderRadius: 10, backgroundColor: C.surfaceHigh },
  listingTitle: { fontSize: 15, fontWeight: '600', color: C.onSurface },
  listingPrice: { fontSize: 14, fontWeight: '700', color: C.primary, marginTop: 2 },
});

export default ProfileScreen;

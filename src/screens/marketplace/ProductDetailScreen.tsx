import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable, Dimensions, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { avatarUrl } from '../../utils/avatar';
import { timeLabel } from '../../utils/timeLabel';

const { width } = Dimensions.get('window');

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#eceef0',
  surfaceHighest: '#e0e3e5',
  primary: '#0052ff',
  primaryContainer: '#e6eeff',
  onPrimary: '#ffffff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
  outlineVariant: '#c3c5d9',
};

const ProductDetailScreen = ({ route }: any) => {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const product = route.params.product;
  const sellerName = product.sellerName || 'Student';
  const isOwnListing = product.sellerId === user?.uid;

  const openSellerChat = () => {
    navigation.navigate('ChatDetail', {
      chat: { id: product.sellerId, recipientId: product.sellerId, name: sellerName, avatar: product.sellerAvatar },
    });
  };

  const handleBuy = () => {
    Alert.alert(
      'Contact the seller',
      `Message ${sellerName} to agree on payment and a pickup spot on campus.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Message Seller', onPress: openSellerChat },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        
        {/* Image Section */}
        <View style={styles.imageContainer}>
          <Image source={{ uri: product.image || product.imageUrl }} style={styles.heroImage} resizeMode="cover" />
          
          {/* Bottom Overlays */}
          <View style={styles.imageBottomOverlays}>
            <View style={styles.pricePill}>
              <Text style={styles.priceText}>{product.price}</Text>
            </View>
          </View>
        </View>

        {/* Content Section */}
        <View style={styles.content}>
          {/* Metadata */}
          <View style={styles.metaRow}>
            <View style={styles.badgePrimary}><Text style={styles.badgePrimaryText}>{product.category || 'General'}</Text></View>
            <Text style={styles.timeText}>🕒 {timeLabel(product.createdAt)}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>{product.title}</Text>

          {/* Seller */}
          <View style={styles.sellerCard}>
            <Image source={{ uri: avatarUrl(product.sellerAvatar, sellerName) }} style={styles.sellerAvatar} />
            <View style={styles.sellerInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.sellerName} numberOfLines={1}>{sellerName}</Text>
                <View style={styles.verifiedBadge}><Text style={styles.verifiedText}>✓</Text></View>
              </View>
              <Text style={styles.sellerStats}>{isOwnListing ? 'Your listing' : 'Verified student seller'}</Text>
            </View>
            </View>

          {/* Details Box */}
          <View style={styles.detailsBox}>
            <Text style={styles.detailsTitle}>Details</Text>
            <Text style={styles.detailsText}>
              {product.description || 'No description provided.'}
            </Text>
            <View style={styles.tagsContainer}>
              <View style={styles.tag}><Text style={styles.tagText}>📍 Campus pickup</Text></View>
              {product.category ? <View style={styles.tag}><Text style={styles.tagText}>🏷️ {product.category}</Text></View> : null}
            </View>
          </View>

        </View>
      </ScrollView>

      {/* Stays in place while the page scrolls */}
      <SafeAreaView style={styles.topActionsSafeArea} edges={['top']} pointerEvents="box-none">
        <View style={styles.topActions} pointerEvents="box-none">
          <Pressable style={styles.iconButton} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
            <Text style={styles.iconText}>←</Text>
          </Pressable>
          <Pressable style={styles.iconButton} onPress={() => Share.share({ message: `Check out ${product.title} (${product.price}) on College Hub!` })} accessibilityRole="button" accessibilityLabel="Share">
            <Text style={styles.iconText}>🔗</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {/* Sticky Bottom Actions */}
      {!isOwnListing && (
        <View style={styles.bottomBar}>
          <Pressable style={styles.messageBtn} onPress={openSellerChat} accessibilityRole="button">
            <Text style={styles.messageBtnText}>💬 Message</Text>
          </Pressable>
          <Pressable style={styles.buyBtn} onPress={handleBuy} accessibilityRole="button">
            <Text style={styles.buyBtnText}>Buy Now ➔</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingBottom: 124 },
  
  imageContainer: { width: width, height: 400, position: 'relative' },
  heroImage: { width: '100%', height: '100%', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  
  topActionsSafeArea: { position: 'absolute', top: 0, left: 0, right: 0 },
  topActions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)', justifyContent: 'center', alignItems: 'center' },
  iconText: { fontSize: 18, color: '#000' },
  
  imageBottomOverlays: { position: 'absolute', bottom: 16, left: 16, right: 16, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  pricePill: { backgroundColor: '#ffffff', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  priceText: { fontSize: 18, fontWeight: '800', color: C.primary },
  
  content: { padding: 20 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  badgePrimary: { backgroundColor: '#e6eeff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  badgePrimaryText: { color: C.primary, fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  timeText: { fontSize: 12, color: C.outline, fontWeight: '600' },
  
  title: { fontSize: 22, fontWeight: '800', color: C.onSurface, marginBottom: 20, lineHeight: 28 },
  
  sellerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceLowest, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#f0f0f0', marginBottom: 24 },
  sellerAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
  sellerInfo: { flex: 1 },
  sellerName: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: C.onSurface },
  verifiedBadge: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  verifiedText: { color: 'white', fontSize: 8, fontWeight: 'bold' },
  sellerStats: { fontSize: 13, color: C.outline, marginTop: 4 },
  chevron: { fontSize: 24, color: C.outlineVariant, paddingHorizontal: 8 },
  
  detailsBox: { backgroundColor: C.surfaceLowest, padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#f0f0f0' },
  detailsTitle: { fontSize: 16, fontWeight: '800', color: C.onSurface, marginBottom: 12 },
  detailsText: { fontSize: 14, color: C.onSurfaceVariant, lineHeight: 22, marginBottom: 12 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  tag: { backgroundColor: C.surfaceContainer, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  tagText: { fontSize: 12, color: C.onSurfaceVariant, fontWeight: '600' },
  
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', padding: 16, paddingBottom: 32, backgroundColor: C.surfaceLowest, borderTopWidth: 1, borderTopColor: '#f0f0f0', gap: 12 },
  messageBtn: { flex: 1, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  messageBtnText: { color: C.primary, fontSize: 16, fontWeight: '700' },
  buyBtn: { flex: 1, height: 52, borderRadius: 26, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  buyBtnText: { color: C.onPrimary, fontSize: 16, fontWeight: '700' },
});

export default ProductDetailScreen;

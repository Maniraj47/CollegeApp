import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, arrayUnion, arrayRemove, increment } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';
import { useAuth } from '../../hooks/useAuth';
import { avatarUrl } from '../../utils/avatar';
import { TAB_BAR_SPACE } from '../../utils/layout';
import { timeLabel } from '../../utils/timeLabel';
import CommentsModal from '../../components/CommentsModal';
import PostOptionsModal from '../../components/PostOptionsModal';
import { sharePost } from '../../utils/sharePost';

const C = {
  background: '#f7f9fb',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#eceef0',
  surfaceHigh: '#e6e8ea',
  primary: '#003ec7',
  primaryContainer: '#0052ff',
  onSurface: '#191c1e',
  onSurfaceVariant: '#434656',
  outline: '#737688',
};

const STATUS_TEXT = {
  loading: 'Loading posts...',
  ready: 'No posts yet. Tap ➕ to share the first one.',
  failed: 'Could not load posts. Please check your connection.',
};

const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const { user, userData } = useAuth();
  const myAvatar = avatarUrl(userData?.photoUrl || user?.photoURL, userData?.displayName || user?.displayName);
  const [posts, setPosts] = useState<any[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  // Fetch real posts from Firestore
  useEffect(() => {
    const q = query(collection(firestore, 'posts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const realPosts = snapshot.docs.map(doc => ({
        id: doc.id,
        authorId: doc.data().authorId,
        user: doc.data().authorName || 'Student',
        verified: true,
        time: timeLabel(doc.data().createdAt),
        location: doc.data().authorDepartment || 'Campus',
        avatar: avatarUrl(doc.data().authorAvatar, doc.data().authorName),
        text: doc.data().content || '',
        image: doc.data().imageUrl || null,
        likes: doc.data().likesCount || 0,
        likedBy: doc.data().likedBy || [],
        comments: doc.data().commentsCount || 0,
      }));
      setPosts(realPosts);
      setStatus('ready');
    }, (err) => {
      console.warn('Error fetching posts:', err);
      setStatus('failed');
    });

    return () => unsubscribe();
  }, []);

  // Post whose comments are open
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);

  // Post whose options sheet is open
  const [optionsPost, setOptionsPost] = useState<any | null>(null);

  // The posts listener above shows the new count as soon as this is written.
  const handleLike = async (post: any) => {
    if (!user) return;
    const isLiked = post.likedBy.includes(user.uid);
    try {
      await updateDoc(doc(firestore, 'posts', post.id), {
        likedBy: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid),
        likesCount: increment(isLiked ? -1 : 1),
      });
    } catch (err) {
      console.warn('Error saving like:', err);
      Alert.alert('Like not saved', 'Please check your connection and try again.');
    }
  };

  const handleFAB = () => navigation.navigate('CreateFeedPost');

  const openAuthorChat = (post: any) => navigation.navigate('ChatDetail', {
    chat: { id: post.authorId, recipientId: post.authorId, name: post.user, avatar: post.avatar },
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.iconBtn} onPress={handleFAB} hitSlop={8} accessibilityRole="button" accessibilityLabel="New post">
          <Text style={styles.iconTxt}>➕</Text>
        </Pressable>
        <Text style={styles.headerTitle}>College Hub</Text>
        <Pressable style={styles.profileBtn} onPress={() => navigation.navigate('Profile')} hitSlop={8} accessibilityRole="button" accessibilityLabel="My profile">
          <Image
            source={{ uri: myAvatar }}
            style={styles.profileAvatar}
          />
        </Pressable>
      </View>

      <ScrollView style={styles.page} contentContainerStyle={styles.scrollContent}>
        {status !== 'ready' || posts.length === 0 ? (
          <Text style={styles.status}>{STATUS_TEXT[status]}</Text>
        ) : null}
        {posts.map(post => (
          <View key={post.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardUser}>
                <Image source={{ uri: avatarUrl(post.authorAvatar || post.avatar, post.user) }} style={styles.avatar} />
                <View style={styles.cardUserText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.userName} numberOfLines={1}>{post.authorName || post.user || 'Student'}</Text>
                    {post.verified && <View style={styles.badge}><Text style={styles.badgeText}>✓</Text></View>}
                  </View>
                  <Text style={styles.timeLocation}>{post.time || 'Just now'} • {post.location || 'Campus'}</Text>
                </View>
              </View>
              <Pressable onPress={() => setOptionsPost(post)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Post options"><Text style={styles.moreIcon}>•••</Text></Pressable>
            </View>
            {post.text ? <Text style={styles.postText}>{post.text}</Text> : null}
            {post.image || post.imageUrl ? <Image source={{ uri: post.image || post.imageUrl }} style={styles.postImage} /> : null}
            <View style={styles.actions}>
              <Pressable style={styles.actionChip} onPress={() => handleLike(post)} accessibilityRole="button" accessibilityLabel={`Like, ${post.likes}`}>
                <Text style={styles.actionIcon}>{post.likedBy.includes(user?.uid) ? '❤️' : '🤍'}</Text>
                <Text style={styles.actionNumber}>{post.likes}</Text>
              </Pressable>
              <Pressable style={styles.actionChip} onPress={() => setCommentsPostId(post.id)} accessibilityRole="button" accessibilityLabel={`Comments, ${post.comments}`}>
                <Text style={styles.actionIcon}>💬</Text>
                <Text style={styles.actionNumber}>{post.comments}</Text>
              </Pressable>
              <Pressable style={[styles.actionChip, { marginLeft: 'auto' }]} onPress={() => sharePost(post)} accessibilityRole="button" accessibilityLabel="Share">
                <Text style={styles.actionIcon}>↗️</Text>
              </Pressable>
            </View>
          </View>
        ))}

      </ScrollView>

      {commentsPostId ? <CommentsModal postId={commentsPostId} onClose={() => setCommentsPostId(null)} /> : null}

      {optionsPost ? (
        <PostOptionsModal
          post={optionsPost}
          isOwn={optionsPost.authorId === user?.uid}
          onMessageAuthor={() => openAuthorChat(optionsPost)}
          onClose={() => setOptionsPost(null)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.surfaceLowest }, // same as the header
  page: { backgroundColor: C.background },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    height: 52, 
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5e7eb'
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: C.primaryContainer, letterSpacing: -0.5 },
  profileBtn: { width: 32, height: 32 },
  profileAvatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: C.primaryContainer },
  iconBtn: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  iconTxt: { fontSize: 18 },
  
  scrollContent: { padding: 16, paddingBottom: TAB_BAR_SPACE, gap: 24 },
  status: { textAlign: 'center', color: C.outline, fontSize: 15, marginTop: 48 },
  
  card: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 24,
    padding: 16,
    shadowColor: C.primary,
    shadowOpacity: 0.04,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardUser: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardUserText: { flex: 1, paddingRight: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  userName: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: C.onSurface, marginRight: 4 },
  badge: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.primaryContainer, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: 'white', fontSize: 8, fontWeight: 'bold' },
  timeLocation: { fontSize: 12, color: C.outline, marginTop: 2 },
  moreIcon: { fontSize: 18, color: C.outline, letterSpacing: 2 },
  
  postText: { fontSize: 16, color: C.onSurface, lineHeight: 24 },
  postImage: { width: '100%', height: 200, borderRadius: 12, marginTop: 12 },
  
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  actionChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,62,199,0.08)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6 },
  actionIcon: { fontSize: 16 },
  actionNumber: { fontSize: 14, fontWeight: '600', color: C.primary },
});

export default HomeScreen;

import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';
import { useAuth } from '../../hooks/useAuth';
import { launchImageLibrary } from '../../services/imagePicker';
import { avatarUrl } from '../../utils/avatar';
import { compressPhoto } from '../../utils/compressPhoto';

const MAX_POST_LENGTH = 5000; // Same limit as firestore.rules

const CreateFeedPostScreen = () => {
  const navigation = useNavigation();
  const { user, userData } = useAuth();
  const [content, setContent] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const canPost = content.trim().length > 0 && !loading;

  const pickImage = async () => {
    const result = await launchImageLibrary({ mediaType: 'photo', quality: 0.8, includeBase64: false });
    const uri = result.assets?.[0]?.uri;
    if (!result.didCancel && uri) setImageUri(uri);
  };

  const handlePost = async () => {
    if (!user || !canPost) return;
    setLoading(true);
    try {
      const authorName = userData?.displayName || user.displayName || 'Student';
      await addDoc(collection(firestore, 'posts'), {
        authorId: user.uid,
        authorName,
        authorAvatar: avatarUrl(userData?.photoUrl || user.photoURL, authorName),
        authorDepartment: userData?.department || 'Student',
        content: content.trim(),
        imageUrl: imageUri ? await compressPhoto(imageUri) : null,
        likesCount: 0,
        likedBy: [],
        commentsCount: 0,
        createdAt: serverTimestamp(),
      });
      navigation.goBack();
    } catch (err) {
      console.warn('Error creating post:', err);
      setLoading(false);
      Alert.alert('Post not saved', 'Please check your connection and try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>New Post</Text>
        <Pressable
          onPress={handlePost}
          disabled={!canPost}
          accessibilityRole="button"
          style={[styles.postBtn, !canPost && styles.postBtnDisabled]}
        >
          {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.postBtnText}>Post</Text>}
        </Pressable>
      </View>
      {/* On iOS the ScrollView moves the focused box above the keyboard */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? undefined : 'height'} style={styles.flex}>
        <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <TextInput
            style={styles.input}
            placeholder="What's happening on campus?"
            placeholderTextColor="#737688"
            multiline
            autoFocus
            maxLength={MAX_POST_LENGTH}
            value={content}
            onChangeText={setContent}
          />
          {imageUri ? <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" /> : null}
          <View style={styles.photoActions}>
            <Pressable style={styles.photoBtn} onPress={pickImage} accessibilityRole="button">
              <Text style={styles.photoBtnText}>{imageUri ? '📷 Change Photo' : '📷 Add Photo'}</Text>
            </Pressable>
            {imageUri ? (
              <Pressable style={styles.photoBtn} onPress={() => setImageUri(null)} accessibilityRole="button">
                <Text style={styles.photoBtnText}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  page: { backgroundColor: '#f7f9fb' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, height: 52, backgroundColor: '#ffffff', borderBottomWidth: 0.5, borderBottomColor: '#e5e7eb' },
  cancel: { fontSize: 16, color: '#434656' },
  title: { fontSize: 18, fontWeight: '700', color: '#191c1e', position: 'absolute', left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' },
  postBtn: { backgroundColor: '#0052ff', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 16 },
  postBtnDisabled: { opacity: 0.5 },
  postBtnText: { color: 'white', fontWeight: '700' },
  content: { padding: 16, gap: 16 },
  input: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#c3c5d9', padding: 16, minHeight: 140, fontSize: 16, color: '#191c1e', textAlignVertical: 'top' },
  preview: { width: '100%', height: 240, borderRadius: 16 },
  photoActions: { flexDirection: 'row', gap: 12 },
  photoBtn: { backgroundColor: '#e6e8ea', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  photoBtnText: { fontSize: 14, fontWeight: '600', color: '#191c1e' },
});

export default CreateFeedPostScreen;

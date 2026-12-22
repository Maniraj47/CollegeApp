import React from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { deleteDoc, doc } from 'firebase/firestore';
import { firestore } from '../config/firebaseConfig';

type Post = { id: string; user: string; text: string };

type Props = { post: Post; isOwn: boolean; onMessageAuthor: () => void; onClose: () => void };

export const sharePost = async (post: Post) => {
  try {
    await Share.share({ message: `${post.user} on College Hub: ${post.text}` });
  } catch (err) {
    console.warn('Error sharing post:', err);
    Alert.alert('Could not share', 'Please try again.');
  }
};

const deletePost = (post: Post) => {
  Alert.alert('Delete this post?', 'This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete',
      style: 'destructive',
      onPress: async () => {
        try {
          await deleteDoc(doc(firestore, 'posts', post.id));
        } catch (err) {
          console.warn('Error deleting post:', err);
          Alert.alert('Post not deleted', 'Please check your connection and try again.');
        }
      },
    },
  ]);
};

const PostOptionsModal = ({ post, isOwn, onMessageAuthor, onClose }: Props) => {
  // iOS cannot open a share sheet or alert on top of a closing modal, so close first.
  const closeThen = (action: () => void) => {
    onClose();
    setTimeout(action, 400);
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <Text style={styles.title}>Post Options</Text>
          <Pressable style={styles.item} onPress={() => closeThen(() => sharePost(post))} accessibilityRole="button">
            <Text style={styles.itemText}>↗️ Share post</Text>
          </Pressable>
          {isOwn ? (
            <Pressable style={styles.item} onPress={() => closeThen(() => deletePost(post))} accessibilityRole="button">
              <Text style={[styles.itemText, styles.danger]}>🗑️ Delete post</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.item} onPress={() => closeThen(onMessageAuthor)} accessibilityRole="button">
              <Text style={styles.itemText} numberOfLines={1}>💬 Message {post.user}</Text>
            </Pressable>
          )}
          <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 32 },
  title: { fontSize: 18, fontWeight: '700', color: '#191c1e', paddingBottom: 16, borderBottomWidth: 0.5, borderBottomColor: '#e5e7eb' },
  item: { paddingVertical: 16, borderBottomWidth: 0.5, borderBottomColor: '#e5e7eb' },
  itemText: { fontSize: 16, color: '#191c1e', fontWeight: '500' },
  danger: { color: '#d93025' },
  cancel: { marginTop: 16, alignItems: 'center', paddingVertical: 12, backgroundColor: '#eceef0', borderRadius: 12 },
  cancelText: { fontSize: 16, fontWeight: '600', color: '#191c1e' },
});

export default PostOptionsModal;

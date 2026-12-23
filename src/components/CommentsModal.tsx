import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { collection, doc, increment, onSnapshot, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { firestore } from '../config/firebaseConfig';
import { useAuth } from '../hooks/useAuth';

const MAX_COMMENT_LENGTH = 1000; // Same limit as firestore.rules

type Comment = { id: string; authorName: string; text: string };

type Props = { postId: string; onClose: () => void };

const CommentsModal = ({ postId, onClose }: Props) => {
  const { user, userData } = useAuth();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    const q = query(collection(firestore, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map((d) => ({
        id: d.id,
        authorName: d.data().authorName || 'Student',
        text: d.data().text || '',
      })));
    }, (err) => {
      console.warn('Error fetching comments:', err);
      setLoadFailed(true);
    });
  }, [postId]);

  const submitComment = async (typed: string) => {
    const text = typed.trim();
    if (!text || !user) return;
    setNewComment('');

    try {
      // One batch, so the comment and the count on the post never disagree.
      const postRef = doc(firestore, 'posts', postId);
      const batch = writeBatch(firestore);
      batch.set(doc(collection(postRef, 'comments')), {
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Student',
        text,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, { commentsCount: increment(1) });
      await batch.commit();
    } catch (err) {
      console.warn('Error saving comment:', err);
      setNewComment(text);
      Alert.alert('Comment not saved', 'Please check your connection and try again.');
    }
  };

  let status = '';
  if (loadFailed) status = 'Could not load comments. Please try again.';
  else if (!comments) status = 'Loading comments...';
  else if (comments.length === 0) status = 'No comments yet. Be the first!';

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Comments</Text>
            <Pressable onPress={onClose} accessibilityRole="button">
              <Text style={styles.closeBtn}>Close</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {status ? <Text style={styles.status}>{status}</Text> : null}
            {comments?.map((comment) => (
              <View key={comment.id} style={styles.item}>
                <Text style={styles.author}>{comment.authorName}</Text>
                <Text style={styles.text}>{comment.text}</Text>
              </View>
            ))}
          </ScrollView>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Write a comment..."
              placeholderTextColor="#737688"
              maxLength={MAX_COMMENT_LENGTH}
              value={newComment}
              onChangeText={setNewComment}
              submitBehavior="submit"
              onSubmitEditing={(e) => submitComment(e.nativeEvent.text)} // Return can arrive before the last letter reaches state, so take the text from the event
            />
            <Pressable onPress={() => submitComment(newComment)} style={styles.submitBtn} accessibilityRole="button">
              <Text style={styles.submitTxt}>Post</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  content: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28, maxHeight: '80%', minHeight: '50%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottomWidth: 0.5, borderBottomColor: '#e5e7eb' },
  title: { fontSize: 18, fontWeight: '700', color: '#191c1e' },
  closeBtn: { fontSize: 16, color: '#003ec7' },
  list: { marginTop: 16, flex: 1 },
  status: { textAlign: 'center', color: '#737688', marginTop: 32 },
  item: { marginBottom: 12 },
  author: { fontSize: 14, fontWeight: '600', color: '#191c1e' },
  text: { fontSize: 14, color: '#434656', marginTop: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, borderTopWidth: 0.5, borderTopColor: '#e5e7eb', paddingTop: 16 },
  input: { flex: 1, backgroundColor: '#eceef0', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, color: '#191c1e' },
  submitBtn: { marginLeft: 12, backgroundColor: '#003ec7', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  submitTxt: { color: 'white', fontWeight: '600' },
});

export default CommentsModal;

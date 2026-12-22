import React, { useEffect, useState } from 'react';
import { collection, doc, increment, onSnapshot, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { firestore } from '../../config/firebaseConfig';

type Comment = { id: string; authorName: string; text: string };

export const PostComments: React.FC<{ postId: string; user: any; userData: any }> = ({ postId, user, userData }) => {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(firestore, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map((d) => ({
        id: d.id,
        authorName: d.data().authorName || 'Student',
        text: d.data().text || '',
      })));
    }, (err) => {
      console.warn('Error loading comments:', err);
      setError('Could not load comments. Please check your connection.');
    });
  }, [postId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    setError('');
    try {
      // One batch, so the comment and the count on the post never disagree.
      const postRef = doc(firestore, 'posts', postId);
      const batch = writeBatch(firestore);
      batch.set(doc(collection(postRef, 'comments')), {
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Student',
        text: trimmed,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, { commentsCount: increment(1) });
      await batch.commit();
    } catch (err) {
      console.warn('Error saving comment:', err);
      setText(trimmed);
      setError('Comment not saved. Please try again.');
    }
  };

  return (
    <section className="comments fade-in" aria-label="Comments">
      {!comments && !error ? <p className="comments-note">Loading comments...</p> : null}
      {comments?.length === 0 ? <p className="comments-note">No comments yet. Be the first!</p> : null}
      {comments?.map((comment) => (
        <div key={comment.id} className="comment">
          <strong>{comment.authorName}</strong>
          <p>{comment.text}</p>
        </div>
      ))}
      {error ? <p className="comments-error" role="alert">{error}</p> : null}
      <form onSubmit={submit}>
        <input
          type="text"
          placeholder="Write a comment..."
          aria-label="Write a comment"
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>Post</button>
      </form>
    </section>
  );
};

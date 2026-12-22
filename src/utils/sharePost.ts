import { Alert, Share } from 'react-native';

export type Post = { id: string; user: string; text: string };

export const sharePost = async (post: Post) => {
  try {
    await Share.share({ message: `${post.user} on College Hub: ${post.text}` });
  } catch (err) {
    console.warn('Error sharing post:', err);
    Alert.alert('Could not share', 'Please try again.');
  }
};

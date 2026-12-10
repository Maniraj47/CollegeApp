// React Native <Image> cannot render SVG, so initials avatars are always requested as PNG.
export const avatarUrl = (photoUrl?: string | null, name?: string | null) => {
  if (photoUrl) {
    return photoUrl.replace('api.dicebear.com/7.x/initials/svg', 'api.dicebear.com/7.x/initials/png');
  }
  const seed = encodeURIComponent(name?.trim() || 'Student');
  return `https://api.dicebear.com/7.x/initials/png?seed=${seed}`;
};

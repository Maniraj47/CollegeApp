type FirestoreTime = { toDate?: () => Date } | null | undefined;

// Clock time for today, date for anything older. A record still being saved has no time yet.
export const timeLabel = (createdAt: FirestoreTime, now = new Date()) => {
  const date = createdAt?.toDate?.();
  if (!date) return 'Just now';
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' });
};

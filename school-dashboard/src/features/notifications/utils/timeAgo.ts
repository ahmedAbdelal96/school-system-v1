/**
 * Returns a human-readable relative time string (e.g. "5 min ago", "منذ 5 دقائق")
 */
export function timeAgo(dateStr: string, locale: string = 'en'): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  const isAr = locale === 'ar';

  if (seconds < 60) {
    return isAr ? 'الآن' : 'Just now';
  }
  if (minutes < 60) {
    return isAr ? `منذ ${minutes} دقيقة` : `${minutes}m ago`;
  }
  if (hours < 24) {
    return isAr ? `منذ ${hours} ساعة` : `${hours}h ago`;
  }
  if (days < 7) {
    return isAr ? `منذ ${days} يوم` : `${days}d ago`;
  }
  if (weeks < 5) {
    return isAr ? `منذ ${weeks} أسبوع` : `${weeks}w ago`;
  }
  return isAr ? `منذ ${months} شهر` : `${months}mo ago`;
}

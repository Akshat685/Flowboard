/**
 * Whole calendar days from the user's today until the due date (negative when overdue).
 * A due date is a day without a time, stored as midnight UTC, so its day is read in UTC.
 * "Today" is the user's local day. Comparing both as UTC days avoids daylight-saving shifts.
 */
function daysUntil(due) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  return (dueDay - today) / (24 * 60 * 60 * 1000);
}

/**
 * Determine the urgency status of a due date relative to the user's local time.
 * Returns null | 'overdue' | 'due-soon' | 'upcoming'.
 */
export function dueDateStatus(dueDate) {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return null;

  const days = daysUntil(due);
  if (days < 0) return 'overdue';
  // Today or tomorrow
  return days < 2 ? 'due-soon' : 'upcoming';
}

const shortMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Return a human-readable label for a due-date badge.
 * Examples: "2 days overdue", "Due today", "Due tomorrow", "Due Oct 3".
 */
export function formatDueDate(dueDate) {
  if (!dueDate) return '';
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return '';

  const diffDays = daysUntil(due);

  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return overdue === 1 ? '1 day overdue' : `${overdue} days overdue`;
  }
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  return `Due ${shortMonths[due.getUTCMonth()]} ${due.getUTCDate()}`;
}

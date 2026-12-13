// Pure formatting helpers.

export function summary(count) {
  if (count === 0) return 'No items';
  return count === 1 ? '1 item' : `${count} items`;
}

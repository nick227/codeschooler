// The categories the tracker understands. The <select> in index.html uses
// the same ids.
export const CATEGORIES = [
  { id: 'food', label: 'Food' },
  { id: 'transport', label: 'Transport' },
  { id: 'housing', label: 'Housing' },
  { id: 'fun', label: 'Fun' },
];

export function categoryLabel(id) {
  const category = CATEGORIES.find((item) => item.id === id);
  return category ? category.label : id;
}

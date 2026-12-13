// Turns records into the text people see.

export function itemLabel(item) {
  return `${item.name} (#${item.id}) · ${item.role}`;
}

export function itemLabels(items) {
  return items.map(itemLabel);
}

// Cart rules. A cart is an array of lines { id, name, priceCents, qty }.
// Every function returns a new array; none of them change the cart they get.

export function addItem(cart, product) {
  const existing = cart.find((line) => line.id === product.id);
  if (existing) {
    return cart.map((line) => (line.id === product.id ? { ...line, qty: line.qty + 1 } : line));
  }
  return [...cart, { id: product.id, name: product.name, priceCents: product.priceCents, qty: 1 }];
}

export function subtotalCents(cart) {
  return cart.reduce((sum, line) => sum + line.priceCents * line.qty, 0);
}

export function setQuantity(cart, id, qty) {
  if (qty <= 0) return cart.filter((line) => line.id !== id);
  return cart.map((line) => (line.id === id ? { ...line, qty } : line));
}

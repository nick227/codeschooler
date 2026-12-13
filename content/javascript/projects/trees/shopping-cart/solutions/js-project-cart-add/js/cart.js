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
  // Milestone 2: the sum of priceCents × qty for every line.
  return 0;
}

export function setQuantity(cart, id, qty) {
  // Milestone 4: set the line's qty; a qty of 0 or less removes the line.
  return cart;
}

// Cart rules. A cart is an array of lines { id, name, priceCents, qty }.
// Every function returns a new array; none of them change the cart they get.

export function addItem(cart, product) {
  // Milestone 1: if the product is already in the cart, return a cart where
  // that line's qty is one higher. Otherwise append { id, name, priceCents, qty: 1 }.
  return cart;
}

export function subtotalCents(cart) {
  // Milestone 2: the sum of priceCents × qty for every line.
  return 0;
}

export function setQuantity(cart, id, qty) {
  // Milestone 4: set the line's qty; a qty of 0 or less removes the line.
  return cart;
}

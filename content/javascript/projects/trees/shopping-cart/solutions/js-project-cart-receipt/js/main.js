import products from '../data/products.json';
import promos from '../data/promos.json';
import { addItem, setQuantity } from './cart.js';
import { createCartCheckout, noDiscount, pricingForCode } from './pricing.js';
import { renderProducts } from './catalog.js';
import { renderCart } from './receipt.js';

// Owns the cart and the current pricing, and re-renders after every change.
export function mountShop(app, { catalog = products, codes = promos } = {}) {
  const elements = {
    lines: app.querySelector('#cart-lines'),
    subtotal: app.querySelector('#cart-subtotal'),
    total: app.querySelector('#cart-total'),
    empty: app.querySelector('#cart-empty'),
  };
  let cart = [];
  let checkout = createCartCheckout(noDiscount);

  function update() {
    renderCart(elements, cart, checkout);
  }

  renderProducts(app.querySelector('#products'), catalog);

  app.querySelector('#products').addEventListener('click', (event) => {
    const button = event.target.closest('.add');
    if (!button) return;
    const product = catalog.find((item) => item.id === button.dataset.id);
    if (!product) return;
    cart = addItem(cart, product);
    update();
  });
  // Milestone 4: handle the − / + buttons in #cart-lines and the promo form.

  update();
}

const app = document.getElementById('shop-app');
if (app) mountShop(app);

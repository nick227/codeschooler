import { formatCents } from './money.js';

// Renders the product list. Complete: each Add button carries data-id.
export function renderProducts(list, products) {
  list.replaceChildren(...products.map((product) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = product.name;
    const price = document.createElement('span');
    price.className = 'price';
    price.textContent = formatCents(product.priceCents);
    const add = document.createElement('button');
    add.setAttribute('type', 'button');
    add.className = 'add';
    add.dataset.id = product.id;
    add.textContent = 'Add';
    add.setAttribute('aria-label', `Add ${product.name}`);
    item.append(name, price, add);
    return item;
  }));
}

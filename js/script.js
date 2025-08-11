// Shared script for e-commerce app
const apiProducts = 'data/products.json';
let products = [];

// Ensure user is logged in
async function ensureAuth() {
  const u = localStorage.getItem('ecom_user');
  if (!u && location.pathname.indexOf('login.html') === -1) {
    location = 'login.html';
  }
}
ensureAuth();

// Load products from JSON
async function loadProducts() {
  const r = await fetch(apiProducts);
  products = await r.json();
  renderCategories();
  renderProducts(products);
}

// Render category filter buttons
function renderCategories() {
  const cats = ['All', ...new Set(products.map(p => p.category))];
  const wrap = document.getElementById('categories');
  if (!wrap) return;
  wrap.innerHTML = '';
  cats.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm btn-outline-secondary m-1';
    btn.textContent = c;
    btn.onclick = () => {
      if (c === 'All') renderProducts(products);
      else renderProducts(products.filter(p => p.category === c));
    };
    wrap.appendChild(btn);
  });
}

// Render products in grid
function renderProducts(list) {
  const row = document.getElementById('productsRow');
  if (!row) return;
  row.innerHTML = '';
  list.forEach(p => {
    const col = document.createElement('div');
    col.className = 'col-md-3 mb-3';
    col.innerHTML = `
      <div class="card h-100">
        <img src="${p.image}" class="card-img-top" alt="${p.name}">
        <div class="card-body">
          <h5 class="card-title">${p.name}</h5>
          <p>₹${p.price}</p>
          <button class="btn btn-primary addBtn">Add</button>
        </div>
      </div>`;
    col.querySelector('.addBtn').onclick = () => addToCart(p.id);
    row.appendChild(col);
  });
}

// Add product to cart
function addToCart(id) {
  const cart = JSON.parse(localStorage.getItem('ecom_cart') || '[]');
  const item = cart.find(i => i.id === id);
  if (item) item.qty++;
  else cart.push({ id, qty: 1 });
  localStorage.setItem('ecom_cart', JSON.stringify(cart));
  updateCartCount();
}

// Update cart item count in navbar
function updateCartCount() {
  const cnt = document.getElementById('cartCount');
  if (!cnt) return;
  const cart = JSON.parse(localStorage.getItem('ecom_cart') || '[]');
  cnt.textContent = cart.reduce((s, i) => s + i.qty, 0);
}

// Render cart page
function renderCartPage() {
  const wrap = document.getElementById('cartWrap');
  if (!wrap) return;
  const cart = JSON.parse(localStorage.getItem('ecom_cart') || '[]');
  if (cart.length === 0) {
    wrap.innerHTML = '<p>Cart is empty</p>';
    return;
  }
  let html = `
    <table class="table">
      <thead>
        <tr><th>Product</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr>
      </thead><tbody>`;
  let total = 0;
  cart.forEach(ci => {
    const p = products.find(x => x.id === ci.id);
    const line = p.price * ci.qty;
    total += line;
    html += `
      <tr>
        <td>${p.name}</td>
        <td>₹${p.price}</td>
        <td>
          <input type="number" min="1" value="${ci.qty}" data-id="${ci.id}" class="form-control qtyInput" style="width:80px">
        </td>
        <td>₹${line}</td>
        <td>
          <button class="btn btn-sm btn-danger rem" data-id="${ci.id}">Remove</button>
        </td>
      </tr>`;
  });
  html += `</tbody></table><h4>Total: ₹${total}</h4>`;
  wrap.innerHTML = html;

  // Remove buttons
  document.querySelectorAll('.rem').forEach(b => b.onclick = (e) => {
    const id = +e.target.dataset.id;
    removeFromCart(id);
    renderCartPage();
    updateCartCount();
  });

  // Quantity update
  document.querySelectorAll('.qtyInput').forEach(inp => inp.onchange = (e) => {
    const id = +e.target.dataset.id;
    updateQty(id, +e.target.value);
    renderCartPage();
    updateCartCount();
  });

  // Payment button
  const payBtn = document.getElementById('payBtn');
  if (payBtn) payBtn.onclick = () => mockPay(total);
}

// Remove item from cart
function removeFromCart(id) {
  let cart = JSON.parse(localStorage.getItem('ecom_cart') || '[]');
  cart = cart.filter(i => i.id !== id);
  localStorage.setItem('ecom_cart', JSON.stringify(cart));
}

// Update quantity in cart
function updateQty(id, qty) {
  let cart = JSON.parse(localStorage.getItem('ecom_cart') || '[]');
  const it = cart.find(i => i.id === id);
  if (it) {
    it.qty = qty;
    localStorage.setItem('ecom_cart', JSON.stringify(cart));
  }
}

// Mock payment (replace with Razorpay in production)
function mockPay(total) {
  alert('Payment success. Total: ₹' + total);
  localStorage.setItem('last_invoice', JSON.stringify({
    items: JSON.parse(localStorage.getItem('ecom_cart') || '[]'),
    total,
    ts: new Date().toISOString()
  }));
  localStorage.removeItem('ecom_cart');
  updateCartCount();
  const a = document.getElementById('invoiceLink');
  if (a) {
    a.classList.remove('d-none');
  }
}

// Render invoice page
async function renderInvoice() {
  const wrap = document.getElementById('invoiceWrap');
  if (!wrap) return;
  const inv = JSON.parse(localStorage.getItem('last_invoice') || 'null');
  if (!inv) {
    wrap.innerHTML = '<p>No invoice found.</p>';
    return;
  }
  if (products.length === 0) {
    await loadProducts();
  }
  let html = `
    <h3>Invoice</h3>
    <p>Date: ${new Date(inv.ts).toLocaleString()}</p>
    <table class="table">
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>`;
  inv.items.forEach(i => {
    const p = products.find(x => x.id === i.id);
    html += `<tr><td>${p.name}</td><td>${i.qty}</td><td>₹${p.price * i.qty}</td></tr>`;
  });
  html += `</tbody></table><h4>Total ₹${inv.total}</h4>
    <button id="downloadPdf" class="btn btn-primary">Download PDF</button>`;
  wrap.innerHTML = html;

  document.getElementById('downloadPdf').onclick = () => downloadPdf(inv);
}

// Download invoice as PDF using jsPDF
function downloadPdf(inv) {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) {
    alert('jsPDF not loaded');
    return;
  }

  const doc = new jsPDF();

  // Title
  doc.setFontSize(18);
  doc.text("Invoice", 14, 20);

  // Date
  doc.setFontSize(12);
  doc.text("Date: " + new Date(inv.ts).toLocaleString(), 14, 30);

  // Table headers
  let startY = 40;
  doc.text("Item", 14, startY);
  doc.text("Qty", 100, startY);
  doc.text("Price", 140, startY);

  // Table rows
  startY += 10;
  inv.items.forEach(i => {
    const p = products.find(x => x.id === i.id);
    doc.text(p.name, 14, startY);
    doc.text(String(i.qty), 100, startY);
    doc.text("₹" + (p.price * i.qty), 140, startY);
    startY += 10;
  });

  // Total
  doc.setFontSize(14);
  doc.text("Total: ₹" + inv.total, 14, startY + 10);

  // Save PDF
  doc.save("invoice.pdf");
}
function logout() {
  localStorage.removeItem('ecom_user');
  localStorage.removeItem('ecom_cart');
  location = 'login.html';
}
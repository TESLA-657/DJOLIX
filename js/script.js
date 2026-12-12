"use strict";

const WHATSAPP_NUMBER = "224623622004"; // Indicatif international, chiffres uniquement (ex. 224XXXXXXXXX).
const CART_KEY = "jeef-cart-v2";
const SITE_BASE_URL = new URL("../", document.currentScript.src);

const elements = {
  grid: document.querySelector("#product-grid"),
  categories: document.querySelector("#category-list"),
  search: document.querySelector("#product-search"),
  sort: document.querySelector("#sort-select"),
  results: document.querySelector("#results-count"),
  empty: document.querySelector("#empty-state"),
  cart: document.querySelector("#panier"),
  cartItems: document.querySelector("#cart-items"),
  cartCount: document.querySelector("#cart-count"),
  productDialog: document.querySelector("#product-dialog"),
  productDetail: document.querySelector("#product-detail"),
  toast: document.querySelector("#toast")
};

let products = [];
let categories = [];
let selectedCategory = "Tous";
let catalogReady = false;
let toastTimer;
let detailConfirmationTimer;
let cart = loadCart();

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), 3200);
}

function initializeBrandLogos() {
  document.querySelectorAll(".brand-logo").forEach(image => {
    const showLogo = () => {
      image.closest(".brand-mark").classList.add("has-logo");
      image.hidden = false;
    };
    image.addEventListener("load", showLogo, { once: true });
    image.addEventListener("error", () => {
      image.hidden = true;
    }, { once: true });
    if (image.complete && image.naturalWidth > 0) showLogo();
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatPrice(price) {
  return `${Number(price || 0).toLocaleString("fr-FR")} GNF`;
}

function getPublicUrl(path) {
  const value = String(path ?? "").trim();
  if (!value) return "";
  const relativePath = value.replace(/^[\\/]+/, "");
  const url = new URL(relativePath, SITE_BASE_URL);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Le lien de l’image doit utiliser HTTPS.");
  }
  return url.href;
}

async function fetchJson(relativePath) {
  const url = new URL(relativePath, SITE_BASE_URL);
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`Chargement impossible (${response.status}) : ${url.pathname}`);
  }
  return response.json();
}

function loadCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(stored)) throw new TypeError("Le panier enregistré n’est pas une liste.");
    return stored.filter(item =>
      item && typeof item.id === "string" && Number.isInteger(item.quantity) && item.quantity > 0
    );
  } catch (error) {
    console.error("Impossible de lire le panier enregistré.", error);
    showToast("Le panier sauvegardé n’a pas pu être lu.");
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (error) {
    console.error("Impossible d’enregistrer le panier.", error);
    showToast("Le panier n’a pas pu être enregistré dans ce navigateur.");
  }
}

function categoryName(categoryId) {
  return categories.find(category => category.id === categoryId)?.nom || "Catégorie";
}

function renderCategories() {
  const categoryIds = new Set(products.map(product => product.categorie));
  const visibleCategories = categories.filter(category => categoryIds.has(category.id));
  if (selectedCategory !== "Tous" && !visibleCategories.some(category => category.id === selectedCategory)) {
    selectedCategory = "Tous";
  }
  const choices = [
    { id: "Tous", nom: "Tous" },
    ...visibleCategories.sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
  ];
  elements.categories.innerHTML = choices.map(category => `
    <button class="category-chip${category.id === selectedCategory ? " active" : ""}" type="button" data-category="${escapeHtml(category.id)}" aria-pressed="${category.id === selectedCategory}">
      ${escapeHtml(category.nom)}
    </button>
  `).join("");
}

function getVisibleProducts() {
  const query = elements.search.value.trim().toLocaleLowerCase("fr");
  const visible = products.filter(product => {
    const matchesCategory = selectedCategory === "Tous" || product.categorie === selectedCategory;
    const searchable = [product.nom, categoryName(product.categorie), product.description]
      .join(" ").toLocaleLowerCase("fr");
    return matchesCategory && searchable.includes(query);
  });
  const sortBy = elements.sort.value;
  if (sortBy === "price-asc") visible.sort((a, b) => a.prix - b.prix);
  if (sortBy === "price-desc") visible.sort((a, b) => b.prix - a.prix);
  if (sortBy === "name") visible.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  return visible;
}

function renderProducts() {
  if (!catalogReady) return;
  renderCategories();
  const visible = getVisibleProducts();
  elements.results.textContent = `${visible.length} article${visible.length > 1 ? "s" : ""}`;
  elements.empty.hidden = visible.length > 0;
  elements.grid.hidden = visible.length === 0;
  elements.grid.innerHTML = visible.map(product => {
    const imageUrl = getPublicUrl(product.image);
    const status = product.disponible ? "Disponible" : "Non disponible";
    const statusClass = product.disponible ? "available" : "unavailable";
    return `
      <article class="product-card" tabindex="0" role="button" data-open-product="${escapeHtml(product.id)}" aria-label="Voir ${escapeHtml(product.nom)}">
        <div class="product-image-wrap">
          <img class="product-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.nom)}" loading="lazy">
          <span class="product-tag ${statusClass}">${status}</span>
        </div>
        <div class="product-info">
          <div><p class="product-category">${escapeHtml(categoryName(product.categorie))}</p><h3 class="product-name">${escapeHtml(product.nom)}</h3></div>
          <span class="product-price">${formatPrice(product.prix)}</span>
        </div>
      </article>
    `;
  }).join("");
}

function renderCart() {
  if (!catalogReady) return;
  cart = cart.filter(item => products.some(product => product.id === item.id && product.disponible));
  saveCart();
  elements.cartCount.textContent = String(cart.reduce((sum, item) => sum + item.quantity, 0));
  elements.cart.hidden = cart.length === 0;
  if (cart.length === 0) return;

  const total = cart.reduce((sum, item) => {
    const product = products.find(entry => entry.id === item.id);
    return sum + product.prix * item.quantity;
  }, 0);
  elements.cartItems.innerHTML = cart.map(item => {
    const product = products.find(entry => entry.id === item.id);
    return `
      <article class="cart-item">
        <img src="${escapeHtml(getPublicUrl(product.image))}" alt="${escapeHtml(product.nom)}">
        <div><h3 class="cart-item-name">${escapeHtml(product.nom)}</h3><p class="cart-item-category">${escapeHtml(categoryName(product.categorie))} · ${formatPrice(product.prix)}</p></div>
        <div class="quantity-control" aria-label="Quantité de ${escapeHtml(product.nom)}">
          <button type="button" data-quantity="${escapeHtml(product.id)}" data-change="-1" aria-label="Diminuer la quantité">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-quantity="${escapeHtml(product.id)}" data-change="1" aria-label="Augmenter la quantité">+</button>
        </div>
        <span class="cart-item-price">${formatPrice(product.prix * item.quantity)}</span>
        <button class="remove-item" type="button" data-remove-item="${escapeHtml(product.id)}">Retirer</button>
      </article>
    `;
  }).join("");
  document.querySelector("#cart-subtotal").textContent = formatPrice(total);
  document.querySelector("#cart-total").textContent = formatPrice(total);
}

function addToCart(productId) {
  const product = products.find(entry => entry.id === productId);
  if (!product || !product.disponible) {
    showToast("Ce produit n’est pas disponible actuellement.");
    return false;
  }
  const existing = cart.find(item => item.id === productId);
  if (existing) existing.quantity += 1;
  else cart.push({ id: productId, quantity: 1 });
  saveCart();
  renderCart();
  return true;
}

function showDetailConfirmation() {
  const confirmation = elements.productDetail.querySelector(".detail-confirmation");
  if (!confirmation) return;
  window.clearTimeout(detailConfirmationTimer);
  confirmation.hidden = false;
  requestAnimationFrame(() => confirmation.classList.add("visible"));
  detailConfirmationTimer = window.setTimeout(() => {
    confirmation.classList.remove("visible");
    window.setTimeout(() => {
      confirmation.hidden = true;
    }, 200);
  }, 2800);
}

function getOrderMessage(items) {
  const lines = ["Bonjour, je souhaite commander :"];
  let total = 0;
  items.forEach(item => {
    const product = products.find(entry => entry.id === item.id);
    if (!product || !product.disponible) return;
    const lineTotal = product.prix * item.quantity;
    total += lineTotal;
    lines.push(`• ${product.nom} — Prix : ${formatPrice(product.prix)} — Quantité : ${item.quantity} — Total : ${formatPrice(lineTotal)}`);
  });
  lines.push(`Total : ${formatPrice(total)}`);
  return lines.join("\n");
}

function orderOnWhatsApp(items) {
  if (!items.length) {
    showToast("Aucun produit disponible dans cette commande.");
    return;
  }
  if (!WHATSAPP_NUMBER) {
    showToast("Ajoutez le numéro WhatsApp du vendeur dans js/script.js.");
    return;
  }
  const number = WHATSAPP_NUMBER.replace(/\D/g, "");
  const url = `https://wa.me/${number}?text=${encodeURIComponent(getOrderMessage(items))}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function openProduct(productId) {
  const product = products.find(entry => entry.id === productId);
  if (!product) return;
  const similar = products
    .filter(entry => entry.id !== productId && entry.categorie === product.categorie)
    .slice(0, 4);
  const purchaseButtons = product.disponible
    ? `<button class="button button-outline" type="button" data-add-cart="${escapeHtml(product.id)}">Ajouter au panier <span aria-hidden="true">+</span></button>
       <button class="button button-dark" type="button" data-order-product="${escapeHtml(product.id)}">Commander via WhatsApp <span aria-hidden="true">↗</span></button>`
    : `<p class="unavailable-note">Ce produit n’est pas disponible pour le moment.</p>`;
  const availability = product.disponible
    ? `<p class="detail-availability">Disponible</p>`
    : "";
  elements.productDetail.innerHTML = `
    <div class="detail-layout">
      <img class="detail-image" src="${escapeHtml(getPublicUrl(product.image))}" alt="${escapeHtml(product.nom)}">
      <div class="detail-copy">
        <p class="eyebrow"><span class="eyebrow-line"></span> ${escapeHtml(categoryName(product.categorie))}</p>
        <h2>${escapeHtml(product.nom)}</h2>
        <p class="detail-price">${formatPrice(product.prix)}</p>
        ${availability}
        <p class="detail-confirmation" role="status" aria-live="polite" hidden>
          <span aria-hidden="true">✓</span> Produit ajouté au panier
        </p>
        <p class="detail-description">${escapeHtml(product.description)}</p>
        <div class="detail-actions">${purchaseButtons}</div>
        ${similar.length ? `<h3 class="similar-title">Vous aimerez aussi</h3><div class="similar-products">${similar.map(entry => `<img class="similar-product" src="${escapeHtml(getPublicUrl(entry.image))}" alt="${escapeHtml(entry.nom)}" title="${escapeHtml(entry.nom)}" data-similar-product="${escapeHtml(entry.id)}">`).join("")}</div>` : ""}
      </div>
    </div>
  `;
  elements.productDialog.showModal();
}

function showCatalogError(error) {
  console.error("Le catalogue n’a pas pu être chargé.", error);
  elements.results.textContent = "Le catalogue est momentanément indisponible.";
  elements.grid.hidden = true;
  elements.empty.hidden = false;
  elements.empty.querySelector("h3").textContent = "Catalogue indisponible";
  elements.empty.querySelector("p").textContent = "Réessayez plus tard ou contactez la boutique si le problème persiste.";
  document.querySelector("#clear-filters").hidden = true;
}

async function loadCatalog() {
  try {
    const [productData, categoryData] = await Promise.all([
      fetchJson("data/products.json"),
      fetchJson("data/categories.json")
    ]);
    if (!Array.isArray(productData) || !Array.isArray(categoryData)) {
      throw new TypeError("Les fichiers de catalogue doivent contenir des tableaux JSON.");
    }
    products = productData;
    categories = categoryData;
    catalogReady = true;
    renderProducts();
    renderCart();
  } catch (error) {
    showCatalogError(error);
  }
}

elements.search.addEventListener("input", renderProducts);
elements.sort.addEventListener("change", renderProducts);
elements.categories.addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  selectedCategory = button.dataset.category;
  renderProducts();
});

elements.grid.addEventListener("click", event => {
  const card = event.target.closest("[data-open-product]");
  if (card) openProduct(card.dataset.openProduct);
});
elements.grid.addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-open-product]")) {
    event.preventDefault();
    openProduct(event.target.dataset.openProduct);
  }
});

elements.productDetail.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add-cart]");
  const orderButton = event.target.closest("[data-order-product]");
  const similarButton = event.target.closest("[data-similar-product]");
  if (addButton && addToCart(addButton.dataset.addCart)) showDetailConfirmation();
  if (orderButton) orderOnWhatsApp([{ id: orderButton.dataset.orderProduct, quantity: 1 }]);
  if (similarButton) openProduct(similarButton.dataset.similarProduct);
});

elements.cartItems.addEventListener("click", event => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove-item]");
  if (quantityButton) {
    const item = cart.find(entry => entry.id === quantityButton.dataset.quantity);
    if (!item) return;
    item.quantity += Number(quantityButton.dataset.change);
    if (item.quantity <= 0) cart = cart.filter(entry => entry.id !== item.id);
    renderCart();
  }
  if (removeButton) {
    cart = cart.filter(entry => entry.id !== removeButton.dataset.removeItem);
    renderCart();
  }
});

document.querySelector("#cart-jump").addEventListener("click", () => {
  if (cart.length) elements.cart.scrollIntoView({ behavior: "smooth" });
  else showToast("Votre panier est encore vide.");
});
const menuToggle = document.querySelector("#menu-toggle");
const mainNavigation = document.querySelector("#main-navigation");

function closeMobileMenu() {
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Ouvrir le menu");
  mainNavigation.classList.remove("is-open");
}

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Ouvrir le menu" : "Fermer le menu");
  mainNavigation.classList.toggle("is-open", !isOpen);
});

mainNavigation.addEventListener("click", event => {
  if (event.target.closest("a")) closeMobileMenu();
});

window.addEventListener("resize", () => {
  if (window.matchMedia("(min-width: 701px)").matches) closeMobileMenu();
});

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", event => {
    const targetId = link.getAttribute("href");
    const target = targetId === "#" ? null : document.querySelector(targetId);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", targetId);
    closeMobileMenu();
  });
});

document.querySelector("#checkout-cart").addEventListener("click", () => orderOnWhatsApp(cart));
document.querySelector("#clear-cart").addEventListener("click", () => {
  cart = [];
  saveCart();
  renderCart();
  showToast("Votre panier a été vidé.");
});
document.querySelector("#clear-filters").addEventListener("click", () => {
  elements.search.value = "";
  selectedCategory = "Tous";
  renderProducts();
});
document.querySelector("[data-close-dialog]").addEventListener("click", () => elements.productDialog.close());
document.querySelector("#footer-whatsapp").addEventListener("click", event => {
  event.preventDefault();
  if (!WHATSAPP_NUMBER) {
    showToast("Ajoutez le numéro WhatsApp du vendeur dans js/script.js.");
    return;
  }
  const number = WHATSAPP_NUMBER.replace(/\D/g, "");
  window.open(`https://wa.me/${number}?text=${encodeURIComponent("Bonjour, je souhaite obtenir des renseignements sur votre boutique.")}`, "_blank", "noopener,noreferrer");
});

document.querySelector("#current-year").textContent = String(new Date().getFullYear());
initializeBrandLogos();
loadCatalog();

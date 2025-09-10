// service.js

// Charger les produits depuis l'API
async function loadProducts() {
    try {
        const response = await fetch('/api/products');
        const products = await response.json();
        return products.reduce((acc, product) => {
            if (!acc[product.category]) acc[product.category] = [];
            acc[product.category].push(product);
            return acc;
        }, {});
    } catch (error) {
        console.error('Error loading products:', error);
        return {};
    }
}

// Charger les catégories depuis l'API
async function loadCategories() {
    try {
        const response = await fetch('/api/categories');
        if (!response.ok) throw new Error('Error loading categories');
        return await response.json();
    } catch (error) {
        console.error('Error loading categories:', error);
        return [];
    }
}

// Charger les sports depuis l'API
async function loadSports() {
    try {
        const response = await fetch('/api/sports');
        if (!response.ok) throw new Error('Error loading sports');
        return await response.json();
    } catch (error) {
        console.error('Error loading sports:', error);
        return [];
    }
}

// Variables globales
let productsByCategory = {};
let allProducts = [];
let cart = [];
let categories = [];
let sports = [];

// DOM Elements
const carts = document.querySelector(".cart");
const totals = document.querySelector(".totalprice");
const closed = document.querySelector(".closecarts");
const shop = document.getElementById("shop");
const overlay = document.querySelector(".overlay");
const productDom = document.querySelector(".product");
const bars = document.getElementById("bars");
const media = document.querySelector(".display");
const close = document.querySelector(".closecart");
const buybtn = document.getElementById("buys");
const searchInput = document.getElementById("nameinput");
const searchButton = document.querySelector(".searchbox button");
const filterContainer = document.querySelector(".filter-container");

// Initialisation
async function init() {
    productsByCategory = await loadProducts();
    allProducts = Object.values(productsByCategory).flat();
    categories = await loadCategories();
    sports = await loadSports();
    
    await loadUserCart();
    displayProducts(allProducts);
    setupEventListeners();
    updateFilterButtons();
}

// Mettre à jour les boutons de filtre avec les catégories et sports de la base de données
function updateFilterButtons() {
    if (!filterContainer) return;
    
    // Mettre à jour les filtres de catégorie
    const categoryButtons = filterContainer.querySelector('#category-buttons');
    if (categoryButtons) {
        categoryButtons.innerHTML = '<button class="filter-btn active" data-filter="all">Tous</button>';
        
        categories.forEach(category => {
            const button = document.createElement('button');
            button.className = 'filter-btn';
            button.dataset.filter = category.name;
            button.textContent = category.name;
            categoryButtons.appendChild(button);
        });
    }
    
    // Mettre à jour les filtres de sport
    const sportButtons = filterContainer.querySelector('#sport-buttons');
    if (sportButtons) {
        sportButtons.innerHTML = '<button class="filter-btn active" data-filter="all">Tous</button>';
        
        sports.forEach(sport => {
            const button = document.createElement('button');
            button.className = 'filter-btn';
            button.dataset.filter = sport;
            button.textContent = sport;
            sportButtons.appendChild(button);
        });
    }
    
    // Réattacher les écouteurs d'événements
    setupFilterEventListeners();
}

// Configurer les écouteurs d'événements pour les filtres
function setupFilterEventListeners() {
    const filterButtons = document.querySelectorAll(".filter-btn");
    
    filterButtons.forEach(button => {
        button.addEventListener("click", (e) => {
            const filterValue = e.target.dataset.filter;
            const filterType = e.target.parentElement.parentElement.querySelector('.filter-title').textContent;
            
            // Mettre à jour les filtres actifs
            document.querySelectorAll('.filter-btn').forEach(btn => {
                if (btn.parentElement === e.target.parentElement) {
                    btn.classList.remove('active');
                }
            });
            e.target.classList.add('active');
            
            // Déterminer le type de filtre
            if (filterType === 'Genre') {
                currentFilters.gender = filterValue;
            } else if (filterType === 'Catégorie') {
                currentFilters.category = filterValue;
            } else if (filterType === 'Sport') {
                currentFilters.sport = filterValue;
            }
            
            applyFilters();
        });
    });
}

// Configurer les écouteurs d'événements
function setupEventListeners() {
    // Filtres
    setupFilterEventListeners();

    // Recherche
    searchButton.addEventListener("click", handleSearch);
    searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleSearch();
    });

    // Panier
    closed.onclick = () => {
        carts.style.transform = "translateX(100%)";
        overlay.style.visibility = "hidden";
    };

    shop.onclick = () => {
        carts.style.transform = "translateX(0%)";
        overlay.style.visibility = "visible";
    };

    // Navigation mobile
    bars.onclick = () => media.style.transform = "translateX(0%)";
    close.onclick = () => media.style.transform = "translateX(-100%)";
}

// Variables pour les filtres
let currentFilters = {
    gender: 'all',
    category: 'all',
    sport: 'all'
};

// Appliquer les filtres
function applyFilters() {
    let filteredProducts = allProducts;
    
    // Filtrer par genre
    if (currentFilters.gender !== 'all') {
        filteredProducts = filteredProducts.filter(product => 
            product.gender === currentFilters.gender || product.gender === 'unisex'
        );
    }
    
    // Filtrer par catégorie
    if (currentFilters.category !== 'all') {
        filteredProducts = filteredProducts.filter(product => 
            product.category === currentFilters.category
        );
    }
    
    // Filtrer par sport
    if (currentFilters.sport !== 'all') {
        filteredProducts = filteredProducts.filter(product => 
            product.sport === currentFilters.sport
        );
    }
    
    displayProducts(filteredProducts);
}

// Recherche
function handleSearch() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    if (!searchTerm) {
        applyFilters();
        return;
    }

    const filteredProducts = allProducts.filter(product =>
        product.name.toLowerCase().includes(searchTerm) ||
        (product.description && product.description.toLowerCase().includes(searchTerm)) ||
        (product.sport && product.sport.toLowerCase().includes(searchTerm)) ||
        (product.category && product.category.toLowerCase().includes(searchTerm))
    );
    displayProducts(filteredProducts);
}

// Charger le panier
async function loadUserCart() {
    try {
        const response = await fetch('/api/user/cart', { credentials: 'include' });
        cart = response.ok ? await response.json() : [];
        displaycart();
    } catch (error) {
        console.error('Error loading user cart:', error);
        cart = [];
    }
}

// Affichage des produits
function displayProducts(products) {
    productDom.innerHTML = products.map(item => `
        <div class="box" onclick="viewProductDetail(${item.id})">
            <img src="${item.img}" class="products-img" alt="${item.name}" onerror="this.src='/images/placeholder.jpg'">
            <h1 class="title">${item.name}</h1>
            <div class="price"><p>${item.price.toFixed(2)} DH</p></div>
            <button class="boxbtns" onclick="event.stopPropagation(); addToCart(${item.id})">Ajouter au panier</button>
        </div>
    `).join('');
}

// Voir détails produit
function viewProductDetail(productId) {
    localStorage.setItem('selectedProductId', productId);
    window.location.href = '/product-detail.html';
}

// Ajouter au panier
async function addToCart(productId) {
    const productToAdd = allProducts.find(item => item.id == productId);
    if (!productToAdd) return;

    try {
        const response = await fetch('/api/user/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ productId, quantity: 1 })
        });

        if (response.ok) {
            cart = (await response.json()).cart;
            alert("Produit ajouté au panier !");
            displaycart();
        } else alert("Erreur lors de l'ajout au panier");
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

// Ajouter au panier depuis la page détail
async function addToCartFromDetail(productId, size, quantity) {
    const productToAdd = allProducts.find(item => item.id == productId);
    if (!productToAdd) return;

    try {
        const response = await fetch('/api/user/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ productId, size, quantity })
        });

        if (response.ok) {
            cart = (await response.json()).cart;
            alert("Produit ajouté au panier !");
            displaycart();
        } else alert("Erreur lors de l'ajout au panier");
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

// Affichage du panier
function displaycart() {
    const cartBox = document.querySelector(".cartbox");
    if (cart.length === 0) {
        cartBox.innerHTML = `<h1>Votre panier est vide.</h1>`;
    } else {
        cartBox.innerHTML = cart.map((item, key) => `
            <div class="cartcontent">
                <img src="${item.img}" onerror="this.src='/images/placeholder.jpg'">
                <div class="detail">
                    <p class="name">${item.name}</p>
                    <p class="price">${item.price.toFixed(2)} DH</p>
                    ${item.size ? `<p class="size">Taille: ${item.size}</p>` : ''}
                    <div class="quantities">
                        <p>Quantité</p>
                        <input type="number" value="${item.quantity}" class="quantity" min="1" data-id="${item.productId}">
                    </div>
                </div>
                <div class="btnsnum">
                    <i onclick="removeFromCart(${key})" class="fa fa-trash"></i>
                </div>
            </div>
        `).join('');

        // Modifier quantité
        document.querySelectorAll(".quantity").forEach(input => {
            input.addEventListener("change", async (e) => {
                const newQuantity = parseInt(e.target.value) || 1;
                const productId = parseInt(e.target.dataset.id);

                try {
                    const response = await fetch(`/api/user/cart/${productId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ quantity: newQuantity })
                    });
                    if (response.ok) cart = (await response.json()).cart;
                    updatetotal();
                } catch (error) {
                    console.error('Error updating quantity:', error);
                }
            });
        });
    }
    updatetotal();
}

// Supprimer un produit
async function removeFromCart(key) {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cet article de votre panier ?")) return;
    const productId = cart[key].productId;

    try {
        const response = await fetch(`/api/user/cart/${productId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        if (response.ok) cart = (await response.json()).cart;
        displaycart();
    } catch (error) {
        console.error('Error removing item:', error);
    }
}

// Mettre à jour total
function updatetotal() {
    const totalprice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    totals.innerText = totalprice.toFixed(2) + " DH";
}

// Vider le panier
async function clearCart() {
    if (!confirm("Êtes-vous sûr de vouloir vider votre panier ?")) return;

    try {
        const response = await fetch('/api/user/cart/clear', {
            method: 'DELETE',
            credentials: 'include'
        });

        if (response.ok) {
            cart = [];
            displaycart();
            alert("Panier vidé avec succès");
        } else throw new Error('Failed to clear cart');
    } catch (error) {
        console.error('Error clearing cart:', error);
        alert("Erreur lors de la suppression du panier. Veuillez réessayer.");
    }
}

// Commander
buybtn.addEventListener("click", () => {
    if (cart.length === 0) alert("Votre panier est vide");
    else {
        localStorage.setItem('tempCart', JSON.stringify(cart));
        localStorage.setItem('tempTotal', cart.reduce((sum, item) => sum + (item.price * item.quantity), 0));
        window.location.href = "/form";
    }
});

// Initialiser l'application
init();

// Déconnexion
function logout() {
    fetch('/logout').then(() => window.location.href = '/login');
}

// Écouteur bouton Clear Cart
document.getElementById("clear-cart-btn")?.addEventListener("click", clearCart);
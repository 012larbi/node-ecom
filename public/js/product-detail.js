// Charger les détails du produit
async function loadProductDetail() {
    const productId = localStorage.getItem('selectedProductId');
    if (!productId) {
        showError('No product selected');
        return;
    }

    try {
        const response = await fetch(`/api/products/${productId}`);
        if (!response.ok) {
            throw new Error('Product not found');
        }
        
        const product = await response.json();
        displayProductDetail(product);
    } catch (error) {
        console.error('Error loading product:', error);
        showError('Product not found or loading error');
    }
}

// Afficher les détails du produit
function displayProductDetail(product) {
    const productDetail = document.getElementById('productDetail');
    
    productDetail.innerHTML = `
        <div class="product-content">
            <div class="product-image-section">
                <img src="${product.img}" alt="${product.name}" class="product-image" 
                     onerror="this.src='/images/placeholder.jpg'">
            </div>
            
            <div class="product-info">
                <h1 class="product-title">${product.name}</h1>
                <div class="product-price">$${product.price.toFixed(2)}</div>
                <div class="product-category">${product.category}</div>
                
                <div class="product-description">
                    <h3>Description</h3>
                    <p>${product.description || 'No description available for this product.'}</p>
                </div>
                
                <div class="size-selection">
                    <h3>Select your size</h3>
                    <div class="size-options">
                        ${['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'].map(size => `
                            <label class="size-option">
                                <input type="radio" name="size" value="${size}" required>
                                <span>${size}</span>
                            </label>
                        `).join('')}
                    </div>
                </div>
                
                <div class="quantity-selection">
                    <h3>Quantity</h3>
                    <div class="quantity-selector">
                        <button class="quantity-btn" type="button" onclick="decreaseQuantity()">-</button>
                        <input type="number" id="quantity" name="quantity" value="1" min="1" max="10" 
                               class="quantity-input" onchange="validateQuantity()">
                        <button class="quantity-btn" type="button" onclick="increaseQuantity()">+</button>
                    </div>
                </div>
                
                <button class="add-to-cart-btn" onclick="addToCart()">
                    <i class="fa fa-shopping-cart"></i> Add to Cart
                </button>
            </div>
        </div>
    `;
}

// Augmenter la quantité
function increaseQuantity() {
    const quantityInput = document.getElementById('quantity');
    if (quantityInput.value < 10) {
        quantityInput.value = parseInt(quantityInput.value) + 1;
    }
}

// Diminuer la quantité
function decreaseQuantity() {
    const quantityInput = document.getElementById('quantity');
    if (quantityInput.value > 1) {
        quantityInput.value = parseInt(quantityInput.value) - 1;
    }
}

// Valider la quantité
function validateQuantity() {
    const quantityInput = document.getElementById('quantity');
    let value = parseInt(quantityInput.value);
    
    if (isNaN(value) || value < 1) {
        quantityInput.value = 1;
    } else if (value > 10) {
        quantityInput.value = 10;
    }
}

// Ajouter au panier
async function addToCart() {
    const productId = localStorage.getItem('selectedProductId');
    const size = document.querySelector('input[name="size"]:checked');
    const quantity = document.getElementById('quantity').value;

    // Validation
    if (!size) {
        alert('⚠️ Please select a size');
        return;
    }

    if (quantity < 1 || quantity > 10) {
        alert('⚠️ Please select a quantity between 1 and 10');
        return;
    }

    try {
        const response = await fetch('/api/user/cart', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                productId: parseInt(productId),
                size: size.value,
                quantity: parseInt(quantity)
            })
        });

        if (response.ok) {
            showSuccessModal();
        } else {
            const error = await response.json();
            alert(`❌ Error: ${error.error || 'Failed to add to cart'}`);
        }
    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('❌ Network error. Please try again.');
    }
}

// Afficher le modal de succès
function showSuccessModal() {
    const modal = document.getElementById('successModal');
    modal.style.display = 'block';
}

// Fermer le modal
function closeModal() {
    const modal = document.getElementById('successModal');
    modal.style.display = 'none';
}

// Continuer les achats
function continueShopping() {
    closeModal();
    window.location.href = '/service.html';
}

// Voir le panier
function viewCart() {
    closeModal();
    window.location.href = '/service.html';
}

// Afficher une erreur
function showError(message) {
    const productDetail = document.getElementById('productDetail');
    productDetail.innerHTML = `
        <div class="error">
            <h2>❌ ${message}</h2>
            <p>The product you are looking for does not exist or has been removed.</p>
            <a href="/service">Return to products</a>
        </div>
    `;
}

// Fermer le modal en cliquant à l'extérieur
window.onclick = function(event) {
    const modal = document.getElementById('successModal');
    if (event.target === modal) {
        closeModal();
    }
}

// Fermer le modal avec la touche Échap
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeModal();
    }
});

// Initialiser
document.addEventListener('DOMContentLoaded', function() {
    loadProductDetail();
    
    // Configurer le bouton de fermeture du modal
    document.querySelector('.close-modal').addEventListener('click', closeModal);
});
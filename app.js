require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const app = express();
const port = 3000;

/* =========================
   Connexion MongoDB
   ========================= */
mongoose.connect('mongodb://localhost:27017/sportpro', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => console.log('✅ Connecté à MongoDB'))
  .catch((err) => console.error('❌ Erreur de connexion MongoDB:', err));

/* =========================
   Schémas Mongoose
   ========================= */
const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  isAdmin: { type: Boolean, default: false },
  phone: { type: String, required: false },
  createdAt: { type: Date, default: Date.now },
  cart: {
    type: [{
      productId: Number,
      quantity: { type: Number, default: 1 },
      name: String,
      price: Number,
      img: String,
      category: String,
      description: String,
    }],
    default: [],
  },
});

const ProductSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  img: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String, default: 'No description available' },
});

const OrderSchema = new mongoose.Schema({
  orderId: { type: String, unique: true, sparse: true },
  userEmail: String,
  userName: String,
  userPhone: String,
  city: String,
  deliveryMethod: String,
  paymentMethod: String,
  products: [
    {
      id: Number,
      name: String,
      price: Number,
      quantity: Number,
      image: String
    }
  ],
  subtotal: Number,
  deliveryCost: Number,
  totalPrice: Number,
  status: { type: String, default: 'pending' },
  createdAt: { type: Date, default: Date.now }
});

// Index pour orderId
OrderSchema.index({ orderId: 1 }, { unique: true, sparse: true });

/* =========================
   Modèles
   ========================= */
const User = mongoose.model('User', UserSchema);
const Product = mongoose.model('Product', ProductSchema);
const Order = mongoose.model('Order', OrderSchema);

/* =========================
   Système de Recommandation AI
   ========================= */
class AdvancedAIRecommendation {
    constructor() {
        this.userVectors = new Map();
        this.itemVectors = new Map();
        this.isTrained = false;
        console.log('🤖 Système AI initialisé');
    }

    // Préparation des données
    async prepareData(products, orders) {
        try {
            console.log('🔄 Préparation des données pour l\'AI...');
            
            // 1. Vectoriser les produits
            this._vectorizeProducts(products);
            
            // 2. Créer les profils utilisateur
            this._createUserProfiles(orders);
            
            this.isTrained = true;
            console.log('✅ Modèle AI préparé avec succès');
        } catch (error) {
            console.error('❌ Erreur préparation données AI:', error);
        }
    }

    _vectorizeProducts(products) {
        console.log('📊 Vectorisation des produits...');
        products.forEach(product => {
            this.itemVectors.set(product.id, {
                product: product,
                features: this._extractFeatures(product)
            });
        });
    }

    _extractFeatures(product) {
        const name = (product.name || '').toLowerCase();
        const desc = (product.description || '').toLowerCase();
        const category = (product.category || '').toLowerCase();
        
        return {
            nike: name.includes('nike') || category.includes('nike') ? 1 : 0,
            adidas: name.includes('adidas') || category.includes('adidas') ? 1 : 0,
            puma: name.includes('puma') || category.includes('puma') ? 1 : 0,
            reebok: name.includes('reebok') || category.includes('reebok') ? 1 : 0,
            gucci: name.includes('gucci') || category.includes('gucci') ? 1 : 0,
            vans: name.includes('vans') || category.includes('vans') ? 1 : 0,
            running: name.includes('run') || desc.includes('run') ? 1 : 0,
            sport: name.includes('sport') || desc.includes('sport') ? 1 : 0,
            casual: name.includes('casual') || desc.includes('casual') ? 1 : 0,
            price: Math.min(parseFloat(product.price) / 500, 1),
            footwear: name.includes('shoe') || name.includes('foot') || name.includes('chaussure') ? 1 : 0
        };
    }

    _createUserProfiles(orders) {
        console.log('👥 Création des profils utilisateur...');
        this.userVectors = new Map();

        orders.forEach(order => {
            if (!this.userVectors.has(order.userEmail)) {
                this.userVectors.set(order.userEmail, {
                    preferences: {},
                    history: []
                });
            }

            const userProfile = this.userVectors.get(order.userEmail);
            
            order.products.forEach(product => {
                userProfile.history.push(product.id);
                
                const productFeatures = this.itemVectors.get(product.id)?.features;
                if (productFeatures) {
                    for (const [key, value] of Object.entries(productFeatures)) {
                        userProfile.preferences[key] = (userProfile.preferences[key] || 0) + value;
                    }
                }
            });
        });
    }

    _cosineSimilarity(vecA, vecB) {
        const keys = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
        let dotProduct = 0;
        let magnitudeA = 0;
        let magnitudeB = 0;

        for (const key of keys) {
            const a = vecA[key] || 0;
            const b = vecB[key] || 0;
            dotProduct += a * b;
            magnitudeA += a * a;
            magnitudeB += b * b;
        }

        magnitudeA = Math.sqrt(magnitudeA);
        magnitudeB = Math.sqrt(magnitudeB);

        return magnitudeA && magnitudeB ? dotProduct / (magnitudeA * magnitudeB) : 0;
    }

    getRecommendations(userEmail, limit = 6) {
        if (!this.isTrained || !this.userVectors.has(userEmail)) {
            return this.getPopularProducts(limit);
        }

        const userProfile = this.userVectors.get(userEmail);
        const userVector = userProfile.preferences;
        const userHistory = new Set(userProfile.history);

        const scores = [];

        for (const [productId, productData] of this.itemVectors) {
            if (!userHistory.has(productId)) {
                const similarity = this._cosineSimilarity(userVector, productData.features);
                scores.push({
                    product: productData.product,
                    score: similarity,
                    productId: productId
                });
            }
        }

        return scores
            .sort((a, b) => b.score - a.score)
            .slice(0, limit)
            .map(item => item.product)
            .filter(product => product !== undefined);
    }

    getPopularProducts(limit = 6) {
        const products = Array.from(this.itemVectors.values())
            .map(item => item.product)
            .filter(product => product !== undefined);
        
        return products
            .sort((a, b) => b.price - a.price)
            .slice(0, limit);
    }
}

// Initialisation du système AI
const aiRecommender = new AdvancedAIRecommendation();

/* =========================
   Seed initial
   ========================= */
async function initialize() {
  const adminExists = await User.findOne({ email: 'admin@admin.ma' });
  if (!adminExists) {
    const hashedPassword = await bcrypt.hash('admin', 10);
    await new User({
      email: 'admin@admin.ma',
      password: hashedPassword,
      isAdmin: true,
    }).save();
    console.log('👤 Compte admin créé');
  }

  const productsCount = await Product.countDocuments();
  if (productsCount === 0) {
    const demoProducts = [
      {
        id: 1,
        name: 'BLACK NIKE FOOTWEAR',
        price: 190,
        img: 'https://c8.alamy.com/comp/D260WC/black-nike-running-shoe-D260WC.jpg',
        category: 'Nike',
        description: 'Chaussure de running Nike noire confortable et stylée.',
      },
      {
        id: 2,
        name: 'BLACK REEBOK FOOTWEAR',
        price: 100,
        img: 'https://reebok.bynder.com/transform/07f4327b-5292-4a3e-b1cb-7e3d81aa5daa/100069910_SLC_eCom-tif?io=transform:fit,width:500&quality=100',
        category: 'Reebok',
        description: 'Chaussure Reebok noire pour un usage quotidien et sportif.',
      },
    ];
    await Product.insertMany(demoProducts);
    console.log('👟 Produits démo créés');
  }
}

/* =========================
   Middlewares
   ========================= */
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'votre_secret_ultra_securise',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false },
}));

/* =========================
   Vues (pages)
   ========================= */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

/* =========================
   Routes principales
   ========================= */
app.get('/', (req, res) => {
  if (req.session.userId && req.session.isAdmin) {
    return res.redirect('/admin');
  } else {
    res.sendFile(path.join(__dirname, 'views', 'foot.html'));
  }
});

app.get('/service', (_req, res) => res.sendFile(path.join(__dirname, 'views', 'service.html')));
app.get('/form', (_req, res) => res.sendFile(path.join(__dirname, 'views', 'form.html')));
app.get('/pay', (_req, res) => res.sendFile(path.join(__dirname, 'views', 'pay.html')));
app.get('/product-detail', (_req, res) => res.sendFile(path.join(__dirname, 'views', 'product-detail.html')));

/* =========================
   Authentification
   ========================= */
app.get('/login', (req, res) => {
  if (req.session.userId) {
    if (req.session.isAdmin) {
      return res.redirect('/admin');
    } else {
      return res.redirect('/');
    }
  }
  res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.render('login', { error: 'Email non trouvé' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.render('login', { error: 'Mot de passe incorrect' });

    req.session.userId = user.email;
    req.session.isAdmin = user.isAdmin;
    
    if (user.isAdmin) {
      res.redirect('/admin');
    } else {
      res.redirect('/');
    }
  } catch (err) {
    console.error(err);
    res.render('login', { error: 'Erreur lors de la connexion' });
  }
});

app.get('/register', (_req, res) => res.render('register', { error: null }));

app.post('/register', async (req, res) => {
  const { email, password, phone } = req.body;
  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.render('register', { error: 'Email déjà utilisé' });

    const hashedPassword = await bcrypt.hash(password, 10);
    await new User({ email, password: hashedPassword, phone }).save();

    res.redirect('/login');
  } catch (err) {
    console.error(err);
    res.render('register', { error: "Erreur lors de l'inscription" });
  }
});

/* =========================
   Produits (API)
   ========================= */
app.get('/api/products', async (_req, res) => {
  try {
    const products = await Product.find({});
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const product = await Product.findOne({ id: productId });
    if (!product) return res.status(404).json({ error: 'Produit non trouvé' });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.post('/api/products', async (req, res) => {
  if (!req.session.isAdmin) return res.status(403).json({ error: 'Accès non autorisé' });

  try {
    const { id, name, price, img, category, description } = req.body;

    const existing = await Product.findOne({ id });
    if (existing) {
      return res.status(400).json({ error: 'Un produit avec cet ID existe déjà' });
    }

    const newProduct = new Product({
      id,
      name,
      price,
      img,
      category,
      description: description || 'No description available',
    });

    await newProduct.save();
    res.json({ success: true, product: newProduct });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const updated = await Product.findOneAndUpdate({ id: productId }, req.body, { new: true });
    if (!updated) return res.status(404).json({ error: 'Produit non trouvé' });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    const deleted = await Product.findOneAndDelete({ id: productId });
    if (!deleted) return res.status(404).json({ error: 'Produit non trouvé' });
    res.json({ success: true, message: 'Produit supprimé avec succès' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/* =========================
   Panier utilisateur (API)
   ========================= */
app.get('/api/user/cart', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté' });
  try {
    const user = await User.findOne({ email: req.session.userId });
    res.json(user.cart);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.post('/api/user/cart', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté' });
  try {
    const { productId, quantity = 1 } = req.body;
    const product = await Product.findOne({ id: productId });
    if (!product) return res.status(404).json({ error: 'Produit non trouvé' });

    const user = await User.findOne({ email: req.session.userId });
    const existingItem = user.cart.find((item) => item.productId === productId);

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      user.cart.push({
        productId: product.id,
        quantity,
        name: product.name,
        price: product.price,
        img: product.img,
        category: product.category,
        description: product.description,
      });
    }

    await user.save();
    res.json({ success: true, cart: user.cart });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.put('/api/user/cart/:productId', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté' });
  try {
    const { quantity } = req.body;
    const user = await User.findOne({ email: req.session.userId });
    const item = user.cart.find((i) => i.productId == req.params.productId);
    if (!item) return res.status(404).json({ error: 'Produit non trouvé dans le panier' });
    item.quantity = quantity;
    await user.save();
    res.json({ success: true, cart: user.cart });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.delete('/api/user/cart/:productId', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté' });
  try {
    const user = await User.findOne({ email: req.session.userId });
    user.cart = user.cart.filter((item) => item.productId != req.params.productId);
    await user.save();
    res.json({ success: true, cart: user.cart });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.delete('/api/user/cart/clear', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Non connecté' });
  try {
    const user = await User.findOne({ email: req.session.userId });
    user.cart = [];
    await user.save();
    res.json({ success: true, cart: user.cart });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/* =========================
   Commandes (API)
   ========================= */
app.post('/api/orders', async (req, res) => {
  try {
    const {
      userEmail,
      userName,
      userPhone,
      city,
      deliveryMethod,
      paymentMethod,
      products = [],
      subtotal = 0,
      deliveryCost = 0,
      totalPrice = 0,
    } = req.body;

    if (!userName || !userPhone || !products.length || !userEmail) {
      return res.status(400).json({ 
        success: false, 
        error: 'Données manquantes: nom, téléphone, email ou produits requis' 
      });
    }

    const orderId = 'ORD' + Date.now() + Math.floor(Math.random() * 1000);

    const order = new Order({
      orderId: orderId,
      userEmail: userEmail,
      userName: userName,
      userPhone: userPhone,
      city: city || 'Non spécifié',
      deliveryMethod: deliveryMethod || 'Non spécifié',
      paymentMethod: paymentMethod || 'Non spécifié',
      products: products,
      subtotal: subtotal,
      deliveryCost: deliveryCost,
      totalPrice: totalPrice,
      status: 'pending'
    });

    const savedOrder = await order.save();

    if (req.session.userId) {
      try {
        const user = await User.findOne({ email: req.session.userId });
        if (user) {
          user.cart = [];
          await user.save();
        }
      } catch (err) {
        console.error('Erreur vidange panier:', err);
      }
    }

    res.json({ 
      success: true, 
      orderId: savedOrder.orderId, 
      message: 'Commande enregistrée avec succès' 
    });
    
  } catch (err) {
    console.error('Erreur sauvegarde commande:', err);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur serveur: ' + err.message 
    });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Erreur récupération commandes:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/orders/recent', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(10);
    res.json(orders);
  } catch (err) {
    console.error('Erreur commandes récentes:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.patch('/api/orders/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id, 
      { status }, 
      { new: true }
    );
    
    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }
    
    res.json({ success: true, order });
  } catch (err) {
    console.error('Erreur mise à jour commande:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'pending' });
    const totalCustomers = await User.countDocuments({ isAdmin: false });
    
    const revenueResult = await Order.aggregate([
      { $group: { _id: null, total: { $sum: '$totalPrice' } } }
    ]);
    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;
    
    res.json({
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalRevenue: totalRevenue.toFixed(2)
    });
  } catch (err) {
    console.error('Erreur statistiques:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({ isAdmin: false }).select('-password').sort({ createdAt: -1 });
    
    const usersWithOrders = await Promise.all(users.map(async (user) => {
      const orderCount = await Order.countDocuments({ userEmail: user.email });
      return {
        ...user.toObject(),
        orders: orderCount
      };
    }));
    
    res.json(usersWithOrders);
  } catch (err) {
    console.error('Erreur récupération utilisateurs:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/* =========================
   Système de Recommandation AI
   ========================= */
app.get('/api/ai/recommendations/:userEmail', async (req, res) => {
  try {
    const userEmail = req.params.userEmail;
    
    if (!aiRecommender.isTrained) {
      const products = await Product.find({});
      const orders = await Order.find({});
      await aiRecommender.prepareData(products, orders);
    }

    const recommendations = aiRecommender.getRecommendations(userEmail);
    
    res.json({
      success: true,
      recommendations,
      aiGenerated: true,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Erreur recommandations AI:', error);
    const fallback = await Product.find().limit(6);
    res.json({
      success: true,
      recommendations: fallback,
      aiGenerated: false,
      fallback: true
    });
  }
});

/* =========================
   Session / Admin
   ========================= */
app.get('/check-session', (req, res) => {
  res.json({
    userId: req.session.userId || null,
    isAdmin: req.session.isAdmin || false,
  });
});

app.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error(err);
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

app.get('/admin', (req, res) => {
  if (!req.session.userId) {
    return res.redirect('/login?redirect=admin');
  }
  
  User.findOne({ email: req.session.userId })
    .then(user => {
      if (user && user.isAdmin) {
        res.sendFile(path.join(__dirname, 'views', 'admin.html'));
      } else {
        res.status(403).send('Access denied. Admin privileges required.');
      }
    })
    .catch(err => {
      console.error('Error checking admin status:', err);
      res.status(500).send('Server error');
    });
});

app.get('/api/test-orders', async (req, res) => {
  try {
    const dbStatus = mongoose.connection.readyState;
    const dbStatusText = ['déconnecté', 'connecté', 'connexion en cours', 'déconnexion en cours'][dbStatus] || 'inconnu';
    
    res.json({
      dbStatus: `${dbStatus} (${dbStatusText})`,
      test: 'réussi',
      message: 'Connexion MongoDB fonctionnelle'
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
      message: 'Problème avec la base de données'
    });
  }
});

app.get('/admin/check', (req, res) => {
  if (!req.session.userId) {
    return res.json({ isAdmin: false, isLoggedIn: false });
  }
  
  User.findOne({ email: req.session.userId })
    .then(user => {
      if (user && user.isAdmin) {
        res.json({ isAdmin: true, isLoggedIn: true });
      } else {
        res.json({ isAdmin: false, isLoggedIn: true });
      }
    })
    .catch(err => {
      console.error('Error checking admin status:', err);
      res.json({ isAdmin: false, isLoggedIn: false, error: 'Server error' });
    });
});

app.get('/api/orders/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }
    res.json(order);
  } catch (err) {
    console.error('Erreur récupération commande:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/user/data', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Non connecté' });
  }
  
  try {
    const userOrders = await Order.find({ userEmail: req.session.userId })
      .sort({ createdAt: -1 })
      .limit(20);
    
    const user = await User.findOne({ email: req.session.userId });
    
    res.json({
      orders: userOrders,
      userProfile: {
        email: user.email,
        createdAt: user.createdAt,
        orderCount: userOrders.length
      }
    });
  } catch (err) {
    console.error('Erreur données utilisateur:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/api/user/real-data', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Non connecté' });
  }
  
  try {
    const userOrders = await Order.find({ userEmail: req.session.userId });
    const user = await User.findOne({ email: req.session.userId });
    const allProducts = await Product.find({});
    
    res.json({
      success: true,
      orders: userOrders,
      userProfile: {
        email: user.email,
        orderCount: userOrders.length,
        joinDate: user.createdAt
      },
      products: allProducts
    });
    
  } catch (err) {
    console.error('Erreur données utilisateur:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/* =========================
   Initialisation AI
   ========================= */
async function trainAIRecommendationModel() {
    try {
        console.log('🎯 Démarrage de l\'entraînement AI...');
        const products = await Product.find({});
        const orders = await Order.find({});
        
        await aiRecommender.prepareData(products, orders);
        console.log('✅ Entraînement AI terminé avec succès');
    } catch (error) {
        console.error('❌ Erreur entraînement AI:', error);
    }
}

/* =========================
   Lancement serveur
   ========================= */
app.listen(port, async () => {
  await initialize();
  console.log(`🚀 Serveur démarré sur http://localhost:${port}`);
  
  // Démarrer l'entraînement AI après le démarrage
  setTimeout(() => {
    trainAIRecommendationModel();
  }, 5000);
});

// Ré-entraînement périodique (toutes les 6 heures)
setInterval(() => {
  if (aiRecommender.isTrained) {
    console.log('🔄 Rafraîchissement des données AI...');
    trainAIRecommendationModel();
  }
}, 6 * 60 * 60 * 1000);



// =========================
// Schéma pour les catégories
// =========================
const CategorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, required: true, enum: ['clothing', 'shoes', 'equipment', 'accessories'] },
  sports: [{ type: String }],
  createdAt: { type: Date, default: Date.now }
});

const Category = mongoose.model('Category', CategorySchema);

// =========================
// Modification du schéma Product pour inclure les nouveaux champs
// =========================
ProductSchema.add({
  gender: { type: String, default: 'unisex' },
  sport: { type: String, default: '' },
  sizes: [{ type: String }],
  colors: [{ type: String }]
});

// =========================
// Routes API pour les catégories
// =========================
// =========================
// Routes API pour les catégories
// =========================
// =========================
// Routes API pour les catégories (CRUD complet)
// =========================

// GET - Récupérer toutes les catégories
// =========================
// Routes API pour les catégories (CRUD complet)
// =========================

// GET - Récupérer toutes les catégories
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.json(categories);
  } catch (err) {
    console.error('Erreur récupération catégories:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET - Récupérer une catégorie spécifique
app.get('/api/categories/:id', async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Catégorie non trouvée' });
    }
    res.json(category);
  } catch (err) {
    console.error('Erreur récupération catégorie:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST - Créer une nouvelle catégorie
app.post('/api/categories', async (req, res) => {
  if (!req.session.isAdmin) return res.status(403).json({ error: 'Accès non autorisé' });

  try {
    const { name, type, sports } = req.body;

    const existing = await Category.findOne({ name });
    if (existing) {
      return res.status(400).json({ error: 'Une catégorie avec ce nom existe déjà' });
    }

    const newCategory = new Category({
      name,
      type,
      sports: sports || []
    });

    await newCategory.save();
    res.json({ success: true, category: newCategory });
  } catch (err) {
    console.error('Erreur création catégorie:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT - Modifier une catégorie existante
app.put('/api/categories/:id', async (req, res) => {
  if (!req.session.isAdmin) return res.status(403).json({ error: 'Accès non autorisé' });

  try {
    const { name, type, sports } = req.body;

    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Catégorie non trouvée' });
    }

    // Vérifier si le nom est déjà utilisé par une autre catégorie
    if (name !== category.name) {
      const existing = await Category.findOne({ name });
      if (existing) {
        return res.status(400).json({ error: 'Une catégorie avec ce nom existe déjà' });
      }
    }

    category.name = name;
    category.type = type;
    category.sports = sports || [];

    await category.save();
    res.json({ success: true, category });
  } catch (err) {
    console.error('Erreur modification catégorie:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE - Supprimer une catégorie
app.delete('/api/categories/:id', async (req, res) => {
  if (!req.session.isAdmin) return res.status(403).json({ error: 'Accès non autorisé' });

  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Catégorie non trouvée' });
    }

    // Vérifier si la catégorie est utilisée par des produits
    const productsCount = await Product.countDocuments({ category: category.name });
    if (productsCount > 0) {
      return res.status(400).json({ 
        error: 'Impossible de supprimer cette catégorie car elle est utilisée par des produits' 
      });
    }

    await Category.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Catégorie supprimée avec succès' });
  } catch (err) {
    console.error('Erreur suppression catégorie:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET - Récupérer tous les sports distincts
app.get('/api/sports', async (req, res) => {
  try {
    // Récupérer tous les sports distincts depuis les catégories
    const categories = await Category.find({});
    const allSports = categories.flatMap(cat => cat.sports || []);
    const uniqueSports = [...new Set(allSports)].sort();
    
    res.json(uniqueSports);
  } catch (err) {
    console.error('Erreur récupération sports:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}); 
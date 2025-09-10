const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');

// Simuler une base de données (remplacez par une vraie DB comme MongoDB)
const users = [];

// Page de Login
router.get('/login', (req, res) => {
    res.render('login');
});

// Page de Register
router.get('/register', (req, res) => {
    res.render('register');
});

// Traitement du Formulaire de Register
router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    users.push({ email, password: hashedPassword });
    res.redirect('/login');
});

// Traitement du Formulaire de Login
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    const user = users.find(u => u.email === email);
    if (!user) return res.status(400).send('Email non trouvé');

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).send('Mot de passe incorrect');

    req.session.userId = user.email; // Créer une session
    res.redirect('/dashboard'); // Rediriger vers le tableau de bord
});

module.exports = router;
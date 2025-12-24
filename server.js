require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// --- MONGODB CONNECTION ---
mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
        console.log('✅ Connected to MongoDB Atlas');
        
        // --- DEBUG: LIST COLLECTIONS ---
        // This helps verify if we are looking at the right database
        try {
            const collections = await mongoose.connection.db.listCollections().toArray();
            console.log('📂 Collections found in DB:', collections.map(c => c.name));
        } catch (e) {
            console.log('⚠️ Could not list collections:', e.message);
        }
    })
    .catch(err => console.error('❌ Database Connection Error:', err));



// --- 1. PLAYER SCHEMA ---
const playerSchema = new mongoose.Schema({
    player_id: { type: String, required: true, unique: true },
    username: { type: String, required: true }, 
    email: { type: String, required: true },
    country: String,
    gender: String,
    join_date: { type: Date, default: Date.now },
    level: { type: Number, default: 1 },
    total_score: { type: Number, default: 0 },
    is_premium: { type: Boolean, default: false }
}, { collection: 'Players' }); // Force collection name

// --- 2. GAME SCHEMA ---
const gameSchema = new mongoose.Schema({
    game_id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    genre: String,
    release_year: Number,
    developer: String,
    price: { type: Number, default: 0 }, 
    rating: { type: Number, default: 0 }
}, { collection: 'Games' });

// --- 3. PURCHASE SCHEMA ---
const purchaseSchema = new mongoose.Schema({
    purchase_id: { type: String, required: true, unique: true },
    player_id: { type: String, required: true },
    item_id: { type: String, required: true },
    price: Number,
    currency: String,
    purchase_date: { type: Date, default: Date.now },
    platform: String
}, { collection: 'Purchases' });

// --- 4. PAYMENT SCHEMA ---
const paymentSchema = new mongoose.Schema({
    payment_id: { type: String, required: true, unique: true },
    player_id: { type: String, required: true },
    amount: Number,
    method: String,
    currency: String,
    payment_date: { type: Date, default: Date.now },
    purchase_id: String
}, { collection: 'Payment' });

// --- 5. SCORE SCHEMA ---
const scoreSchema = new mongoose.Schema({
    score_id: { type: String, required: true, unique: true },
    player_id: { type: String, required: true },
    match_id: String,
    points: Number,
    kills: Number,
    assists: Number,
    result: String,
    recorded_at: { type: Date, default: Date.now }
}, { collection: 'Scores' });

// --- 6. ACHIEVEMENT SCHEMA ---
const achievementSchema = new mongoose.Schema({
    achievement_id: { type: String, required: true, unique: true },
    title: String,
    description: String,
    reward_points: Number,
    game_id: String
}, { collection: 'Achievements' });

// --- MODELS ---
const Player = mongoose.model('Player', playerSchema);
const Game = mongoose.model('Game', gameSchema);
const Purchase = mongoose.model('Purchase', purchaseSchema);
const Payment = mongoose.model('Payment', paymentSchema);
const Score = mongoose.model('Score', scoreSchema);
const Achievement = mongoose.model('Achievement', achievementSchema);

// --- ROUTES ---

// LOGIN
app.post('/api/login', async (req, res) => {
    const { id, pass } = req.body;
    if (id === 'admin' && pass === 'admin123') {
        return res.json({ success: true, role: 'admin', user: { username: 'Administrator' } });
    }
    try {
        const player = await Player.findOne({ player_id: id });
        if (player && player.username === pass) {
            return res.json({ success: true, role: 'player', user: player });
        }
        res.status(401).json({ success: false, message: 'Invalid ID or Username' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ADMIN ANALYTICS
app.get('/api/admin/stats', async (req, res) => {
    try {
        const counts = await Promise.all([
            Player.countDocuments(),
            Game.countDocuments(),
            Purchase.countDocuments(),
            Payment.countDocuments(),
            Score.countDocuments(),
            Achievement.countDocuments()
        ]);
        
        const payments = await Payment.find();
        const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

        res.json({
            players: counts[0],
            games: counts[1],
            purchases: counts[2],
            payments: counts[3],
            scores: counts[4],
            achievements: counts[5],
            revenue: totalRevenue
        });
    } catch (err) { 
        console.error("Stats Error:", err);
        res.status(500).json({ error: err.message }); 
    }
});

// --- GENERIC CRUD HANDLERS ---
const createCrud = (route, Model) => {
    app.get(route, async (req, res) => {
        try {
            const filter = req.query || {};
            const data = await Model.find(filter);
            res.json(data);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.post(route, async (req, res) => {
        try {
            const doc = new Model(req.body);
            await doc.save();
            res.json(doc);
        } catch (err) { res.status(400).json({ error: err.message }); }
    });
    app.delete(`${route}/:id`, async (req, res) => {
        try {
            await Model.findByIdAndDelete(req.params.id);
            res.json({ success: true });
        } catch (err) { res.status(500).json({ error: err.message }); }
    });
};

createCrud('/api/players', Player);
createCrud('/api/games', Game);
createCrud('/api/purchases', Purchase);
createCrud('/api/payments', Payment);
createCrud('/api/scores', Score);
createCrud('/api/achievements', Achievement);

// START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
Commit 1: Added comment for testing


// server.js


require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');
const path = require('path');
const fs = require('fs');

const app = express();

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || 'afterschool';

let db, lessonsCollection, ordersCollection;

// ----- MIDDLEWARE -----
app.use(cors());
app.use(express.json());

// Logger middleware
app.use((req, res, next) => {
  const now = new Date().toISOString();
  console.log(`[${now}] ${req.method} ${req.url}`);
  next();
});
app.use('/images', express.static(path.join(__dirname, 'public', 'images')));

// Static image middleware with error if file missing
app.get('/images/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, 'public', 'images', filename);

  fs.access(filePath, fs.constants.F_OK, (err) => {
    if (err) {
      console.error(`Image not found: ${filename}`);
      return res.status(404).json({ error: 'Image file does not exist' });
    }
    res.sendFile(filePath);
  });
});

// ----- ROUTES -----

// GET /lessons
app.get('/lessons', async (req, res) => {
  try {
    const lessons = await lessonsCollection.find({}).toArray();
    res.json(lessons);
  } catch (err) {
    console.error('Error fetching lessons', err);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

// GET /search?query=...
app.get('/search', async (req, res) => {
  try {
    const q = (req.query.query || '').trim();

    if (!q) {
      const allLessons = await lessonsCollection.find({}).toArray();
      return res.json(allLessons);
    }

    const regex = new RegExp(q, 'i');
    const numeric = Number(q);
    const numericFilter = isNaN(numeric)
      ? []
      : [{ price: numeric }, { space: numeric }];

    const filter = {
      $or: [
        { subject: regex },
        { location: regex },
        ...numericFilter
      ]
    };

    const results = await lessonsCollection.find(filter).toArray();
    res.json(results);
  } catch (err) {
    console.error('Error in search', err);
    res.status(500).json({ error: 'Search failed' });
  }
});

// POST /orders - create new order
app.post('/orders', async (req, res) => {
  try {
    const { name, phone, items } = req.body;

    if (!name || !phone || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Invalid order payload' });
    }

    const orderDoc = {
      name,
      phone,
      items: items.map(item => ({
        lessonId: new ObjectId(item.lessonId),
        quantity: item.quantity
      })),
      createdAt: new Date()
    };

    const result = await ordersCollection.insertOne(orderDoc);

    res.status(201).json({
      message: 'Order created successfully',
      orderId: result.insertedId
    });
  } catch (err) {
    console.error('Error creating order', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// PUT /lessons/:id - update lesson (e.g. space)
app.put('/lessons/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const updateData = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid lesson ID' });
    }

    delete updateData._id;

    const result = await lessonsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    res.json({ message: 'Lesson updated successfully' });
  } catch (err) {
    console.error('Error updating lesson', err);
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

// ----- CONNECT TO DB AND START SERVER -----

async function start() {
  try {
    const client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log('Connected to MongoDB');

    db = client.db(DB_NAME);
    lessonsCollection = db.collection('lessons');
    ordersCollection = db.collection('orders');

    app.listen(PORT, () => {
      console.log(`Express server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();
// Commit test: added comment

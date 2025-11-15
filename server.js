require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));

// semua route masuk dari /api/*
app.use('/api', require('./routes/api'));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

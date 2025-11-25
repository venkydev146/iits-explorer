// server.js - IIT Explorer (clean + auth middleware)
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config(); // optional if you use .env for MONGO_URL or JWT_SECRET

const IIT = require("./models/IIT");
const Admin = require("./models/Admin");
const Contact = require("./models/Contact"); // optional: create Contact model file or keep inline

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/iitExplorer";
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey"; // change in prod

app.use(cors());
app.use(express.json());

// ---------------------
// 1) Connect to MongoDB
// ---------------------
mongoose
  .connect(MONGO_URL)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log("MongoDB Error:", err));

// ---------------------
// 2) (Optional) Contact model if you didn't create models/Contact.js
// ---------------------
/* If you already created models/Contact.js, remove this block.
   This inline model is provided so server works if Contact model file is not present.
*/
if (!Contact) {
  const contactSchema = new mongoose.Schema({
    name: String,
    email: String,
    message: String,
    date: { type: Date, default: Date.now }
  });
  // If require("./models/Contact") failed, fallback to defining here:
  // Note: In Node require(...) returns undefined if file missing, but to be safe we check.
}

// ---------------------
// 3) Auth middleware
// ---------------------
function authMiddleware(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) {
    return res.status(401).json({ success: false, message: "No token provided" });
  }

  try {
    jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
}

// ---------------------
// 4) Admin auth routes
// ---------------------
app.post("/api/admin/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.json({ success: false, message: "Missing username or password" });

    const existingAdmin = await Admin.findOne({ username });
    if (existingAdmin) return res.json({ success: false, message: "Admin already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const admin = new Admin({ username, password: hashedPassword });
    await admin.save();

    res.json({ success: true, message: "Admin registered successfully" });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/api/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.json({ success: false, message: "Missing username or password" });

    const admin = await Admin.findOne({ username });
    if (!admin) return res.json({ success: false, message: "Invalid username" });

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.json({ success: false, message: "Invalid password" });

    const token = jwt.sign({ id: admin._id }, JWT_SECRET, { expiresIn: "1d" });
    res.json({ success: true, token });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ---------------------
// 5) Contact APIs
// ---------------------
app.post("/api/contact", async (req, res) => {
  try {
    const { name, email, message } = req.body;
    if (!name || !email || !message) return res.status(400).json({ success: false, message: "All fields required" });

    const newMessage = new Contact({ name, email, message });
    await newMessage.save();
    res.json({ success: true, message: "Message saved" });
  } catch (err) {
    console.error("Contact save error:", err);
    res.status(500).json({ success: false, message: "Error saving message" });
  }
});

// GET contact messages (protected - admin only)
app.get("/api/contact", authMiddleware, async (req, res) => {
  try {
    const msgs = await Contact.find().sort({ date: -1 });
    res.json(msgs);
  } catch (err) {
    console.error("Fetch messages error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ---------------------
// 6) IIT CRUD APIs
//    NOTE: GET routes are public (so iits.html and iit-details.html work without token)
// ---------------------

// Create IIT (protected)
app.post("/api/iits", authMiddleware, async (req, res) => {
  try {
    const data = req.body;
    // ensure courses default if missing
    data.courses = data.courses || { btech: [], mtech: [], dualDegree: [], other: [] };
    const newIIT = new IIT(data);
    await newIIT.save();
    res.json({ success: true, message: "IIT added successfully", iit: newIIT });
  } catch (err) {
    console.error("Add IIT error:", err);
    res.status(500).json({ success: false, message: "Error adding IIT" });
  }
});

// Update IIT (protected)
app.put("/api/iits/:id", authMiddleware, async (req, res) => {
  try {
    await IIT.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, message: "IIT updated successfully" });
  } catch (err) {
    console.error("Update IIT error:", err);
    res.status(500).json({ success: false, message: "Error updating IIT" });
  }
});

// Delete IIT (protected)
app.delete("/api/iits/:id", authMiddleware, async (req, res) => {
  try {
    await IIT.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "IIT deleted successfully" });
  } catch (err) {
    console.error("Delete IIT error:", err);
    res.status(500).json({ success: false, message: "Error deleting IIT" });
  }
});

// Get all IITs (public)
app.get("/api/iits", async (req, res) => {
  try {
    const allIITs = await IIT.find();
    res.json(allIITs);
  } catch (err) {
    console.error("Fetch IITs error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get single IIT by id (public)
app.get("/api/iits/:id", async (req, res) => {
  try {
    const iit = await IIT.findById(req.params.id);
    if (!iit) return res.status(404).json({ success: false, message: "IIT not found" });
    res.json(iit);
  } catch (err) {
    console.error("Fetch IIT error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ---------------------
// 7) Start server
// ---------------------
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// ---------- MongoDB connection ----------
mongoose
  .connect("mongodb://127.0.0.1:27017/librarydb")
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log("MongoDB error:", err.message));

// ---------- Models ----------
const Member = mongoose.model(
  "Member",
  new mongoose.Schema({
    name: { type: String, required: true },
  })
);

const Book = mongoose.model(
  "Book",
  new mongoose.Schema({
    title: { type: String, required: true },
    author: { type: String, required: true },
    isIssued: { type: Boolean, default: false },
    issuedTo: { type: mongoose.Schema.Types.ObjectId, ref: "Member", default: null },
    issuedDate: { type: Date, default: null },
  })
);

// ---------- Member APIs ----------
app.get("/members", async (req, res) => {
  res.json(await Member.find());
});

app.post("/members", async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ message: "Member name is required" });
  res.status(201).json(await Member.create({ name }));
});

// ---------- Book APIs ----------
// All books
app.get("/books", async (req, res) => {
  res.json(await Book.find().populate("issuedTo", "name"));
});

// Add book
app.post("/books", async (req, res) => {
  const { title, author } = req.body;
  if (!title || !author)
    return res.status(400).json({ message: "Title and author are required" });
  res.status(201).json(await Book.create({ title, author }));
});

// Currently issued books
app.get("/issued", async (req, res) => {
  const books = await Book.find({ isIssued: true }).populate("issuedTo", "name");
  res.json(books);
});

// Issue book  (body: { bookId, memberId })
app.post("/issue", async (req, res) => {
  const { bookId, memberId } = req.body;
  if (!bookId || !memberId)
    return res.status(400).json({ message: "bookId and memberId are required" });

  const member = await Member.findById(memberId);
  if (!member) return res.status(404).json({ message: "Member not found" });

  // Update only if book is NOT already issued (safe, single step)
  const book = await Book.findOneAndUpdate(
    { _id: bookId, isIssued: false },
    { isIssued: true, issuedTo: memberId, issuedDate: new Date() },
    { new: true }
  );

  if (!book) {
    const exists = await Book.findById(bookId);
    if (!exists) return res.status(404).json({ message: "Book not found" });
    return res.status(400).json({ message: "Book is already issued" });
  }
  res.json({ message: "Book issued successfully", book });
});

// Return book  (body: { bookId })
app.post("/return", async (req, res) => {
  const { bookId } = req.body;
  const book = await Book.findOneAndUpdate(
    { _id: bookId, isIssued: true },
    { isIssued: false, issuedTo: null, issuedDate: null },
    { new: true }
  );

  if (!book) {
    const exists = await Book.findById(bookId);
    if (!exists) return res.status(404).json({ message: "Book not found" });
    return res.status(400).json({ message: "Book is not issued" });
  }
  res.json({ message: "Book returned successfully", book });
});

app.listen(5000, () => console.log("Server running on http://localhost:5000"));

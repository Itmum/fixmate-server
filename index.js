import "dotenv/config"; // loads the values from .env into process.env
import express from "express";
import cors from "cors";
import { MongoClient } from "mongodb";

const app = express();
const port = process.env.PORT || 5000;

// --- Middleware (runs before every route) ---

// Allow our Next.js client (port 3000) to call this API from the browser
app.use(cors({ origin: process.env.CLIENT_URL }));

// Read JSON sent in the request body → available as req.body
app.use(express.json());

// --- Database ---

// One client for the whole app (connection string comes from .env)
const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.DB_NAME);

// Check the connection once when the server starts
async function connectDB() {
  try {
    await client.connect();
    await db.command({ ping: 1 });
    console.log("Connected to MongoDB ✅");
  } catch (error) {
    console.log("MongoDB connection failed ❌", error.message);
  }
}
connectDB();

// --- Routes ---

// Test route: open http://localhost:5000 to check the server is running
app.get("/", (req, res) => {
  res.send("FixMate server is running");
});

app.listen(port, () => {
  console.log(`FixMate server listening on port ${port}`);
});

import "dotenv/config"; // loads the values from .env into process.env
import express from "express";
import cors from "cors";

const app = express();
const port = process.env.PORT || 5000;

// --- Middleware (runs before every route) ---

// Allow our Next.js client (port 3000) to call this API from the browser
app.use(cors({ origin: process.env.CLIENT_URL }));

// Read JSON sent in the request body → available as req.body
app.use(express.json());

// --- Routes ---

// Test route: open http://localhost:5000 to check the server is running
app.get("/", (req, res) => {
  res.send("FixMate server is running");
});

app.listen(port, () => {
  console.log(`FixMate server listening on port ${port}`);
});

import express from "express";

const app = express();
const port = 5000;

// Test route: open http://localhost:5000 to check the server is running
app.get("/", (req, res) => {
  res.send("FixMate server is running");
});

app.listen(port, () => {
  console.log(`FixMate server listening on port ${port}`);
});

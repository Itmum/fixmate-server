import "dotenv/config"; // loads the values from .env into process.env
import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from "mongodb";

const app = express();
const port = process.env.PORT || 5000;

// --- Middleware (runs before every route) ---

// Allow our Next.js client (port 3000) to call this API from the browser
app.use(cors({ origin: process.env.CLIENT_URL }));

// Read JSON sent in the request body → available as req.body
app.use(express.json());

// --- Database ---

// Our collections — filled in by connectDB() below
// (MongoDB creates them automatically on the first insert)
let servicesCollection;
let bookingsCollection;
let usersCollection; // made by Better Auth (sign up)

// Connect to MongoDB — but only if we are not connected yet.
// Why not just connect once at the start? On Vercel, if that ONE try fails
// (e.g. a short network hiccup), the MongoDB client stays broken
// ("Topology is closed") until the next deploy. This way, a failed try
// is simply tried again on the next request.
async function connectDB() {
  if (servicesCollection) {
    return; // already connected → nothing to do
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect(); // if this fails, the request gets an error and the next request tries again
  const db = client.db(process.env.DB_NAME);

  servicesCollection = db.collection("services");
  bookingsCollection = db.collection("bookings");
  usersCollection = db.collection("user");
  console.log("Connected to MongoDB ✅");
}

// Runs before every route: make sure the database is connected first
app.use(async (req, res, next) => {
  await connectDB();
  next();
});

// --- Routes ---
//
// MAP OF ALL ROUTES (method + URL → who uses it)
//
// Public (customers / visitors) — only approved services
//   GET    /api/services?search=&category=&sort= → Services page (the list)
//   GET    /api/services/:id        → Service Details page (one service)
//   GET    /api/featured-services   → Home page (the 6 newest)
//
// Technician dashboard — their own services, any status
//   GET    /api/my-services?email=  → My Services page (the list)
//   GET    /api/my-services/:id     → Edit Service page (one service)
//   POST   /api/services            → Add Service form (create)
//   PATCH  /api/services/:id        → Edit Service form (update)
//   DELETE /api/services/:id        → Delete button (remove)
//
// Admin dashboard — every service from every technician
//   GET    /api/admin/services?status=            → Manage Services page (the list)
//   PATCH  /api/admin/services/:id/status  → Approve / Reject buttons
//   GET    /api/admin/users                → Admin overview + Manage Users page
//   PATCH  /api/admin/users/:id/role       → Role dropdown on Manage Users
//   GET    /api/admin/bookings?status=     → All Bookings page
//
// Bookings (repair requests)
//   POST   /api/bookings            → Request Repair form (customer)
//   GET    /api/bookings/my?email=  → My Bookings page (customer)
//   PATCH  /api/bookings/:id/cancel → Cancel button (customer)
//   GET    /api/bookings/technician?email=&status= → Booking Requests page (technician)
//   PATCH  /api/bookings/:id/status → Accept / Reject / Start Work / Mark Completed

// Test route: open http://localhost:5000 to check the server is running
app.get("/", (req, res) => {
  res.send("FixMate server is running");
});

// GET /api/services → all services shown on the public pages
// Only services approved by the admin AND turned on by the technician
// Optional: ?search=screen  &category=AC  &sort=price-asc (or price-desc, newest)
app.get("/api/services", async (req, res) => {
  const { search, category, sort } = req.query;

  const query = { approvalStatus: "approved", isAvailable: true };

  // Search: title contains the text ("i" = ignore upper/lower case)
  if (search) {
    query.title = { $regex: search, $options: "i" };
  }

  // Category: exact match, e.g. "AC"
  if (category) {
    query.category = category;
  }

  // Sort: 1 = small to big, -1 = big to small. Newest first by default.
  let sortBy = { createdAt: -1 };
  if (sort === "price-asc") {
    sortBy = { basePrice: 1 };
  } else if (sort === "price-desc") {
    sortBy = { basePrice: -1 };
  }

  const services = await servicesCollection.find(query).sort(sortBy).toArray();
  res.send(services);
});

// GET /api/featured-services → the 6 newest public services (Home page)
app.get("/api/featured-services", async (req, res) => {
  const query = { approvalStatus: "approved", isAvailable: true };
  const services = await servicesCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .limit(6) // only 6
    .toArray();
  res.send(services);
});

// GET /api/services/:id → one service (for the Service Details page)
app.get("/api/services/:id", async (req, res) => {
  const id = req.params.id;

  // A wrong id (e.g. "abc") would crash new ObjectId(), so check it first
  if (!ObjectId.isValid(id)) {
    return res.status(404).send({ message: "Service not found" });
  }

  // Same rule as the list: only approved + available services are public
  const query = {
    _id: new ObjectId(id),
    approvalStatus: "approved",
    isAvailable: true,
  };
  const service = await servicesCollection.findOne(query);

  if (!service) {
    return res.status(404).send({ message: "Service not found" });
  }
  res.send(service);
});

// GET /api/my-services?email=... → all services of ONE technician
// (pending, approved and rejected — for the technician's "My Services" page)
// Later we will take the email from the login token instead of the URL.
app.get("/api/my-services", async (req, res) => {
  const email = req.query.email; // the part after "?email="

  const query = { technicianEmail: email };
  const services = await servicesCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .toArray();
  res.send(services);
});

// GET /api/my-services/:id → one service, any status (for the technician's Edit page)
app.get("/api/my-services/:id", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const service = await servicesCollection.findOne(query);
  res.send(service);
});

// POST /api/services → a technician adds a new service
// (Later we will check the login token so only real technicians can do this.)
app.post("/api/services", async (req, res) => {
  // Take only the fields we expect from the form (ignore anything else)
  const {
    title,
    category,
    description,
    image,
    basePrice,
    estimatedDuration,
    serviceMode,
    serviceArea,
    technicianName,
    technicianEmail,
  } = req.body;

  // Simple check: these fields must be filled in
  if (!title || !category || !description || !basePrice || !technicianEmail) {
    return res
      .status(400)
      .send({ message: "Please fill in all required fields" });
  }

  const newService = {
    title,
    category,
    description,
    image,
    basePrice: Number(basePrice), // the form sends text → store as a number
    estimatedDuration,
    serviceMode,
    serviceArea,
    technicianName,
    technicianEmail,
    approvalStatus: "pending", // admin must approve before it shows on the site
    isAvailable: true,
    createdAt: new Date(),
  };

  const result = await servicesCollection.insertOne(newService);
  res.status(201).send(result); // 201 = "created"
});

// PATCH /api/services/:id → a technician edits a service
app.patch("/api/services/:id", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };

  // $set = change only these fields, keep the rest
  const updateDoc = {
    $set: {
      ...req.body, // the new values from the form
      basePrice: Number(req.body.basePrice), // text → number
      approvalStatus: "pending", // changed → admin checks it again
    },
  };

  const result = await servicesCollection.updateOne(query, updateDoc);
  res.send(result);
});

// DELETE /api/services/:id → delete one service
app.delete("/api/services/:id", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const result = await servicesCollection.deleteOne(query);
  res.send(result);
});

// GET /api/admin/services → ALL services, any status, any technician (admin only)
// Optional filter: ?status=pending (or approved, rejected)
app.get("/api/admin/services", async (req, res) => {
  const status = req.query.status;

  const query = {}; // empty query = everything
  if (status) {
    query.approvalStatus = status;
  }

  const services = await servicesCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .toArray();

  // Put the pending services at the top, so the admin sees them first
  const pending = services.filter(
    (service) => service.approvalStatus === "pending",
  );
  const others = services.filter(
    (service) => service.approvalStatus !== "pending",
  );
  res.send([...pending, ...others]);
});

// PATCH /api/admin/services/:id/status → admin approves or rejects a service
// The page sends { status: "approved" } or { status: "rejected" }
app.patch("/api/admin/services/:id/status", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const updateDoc = {
    $set: { approvalStatus: req.body.status },
  };
  const result = await servicesCollection.updateOne(query, updateDoc);
  res.send(result);
});

// GET /api/admin/users → every user (admin only)
app.get("/api/admin/users", async (req, res) => {
  const users = await usersCollection
    .find()
    .sort({ createdAt: -1 }) // newest first
    .toArray();
  res.send(users);
});

// PATCH /api/admin/users/:id/role → admin changes a user's role
// The page sends { role: "customer" } or "technician" or "admin"
app.patch("/api/admin/users/:id/role", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const updateDoc = {
    $set: { role: req.body.role },
  };
  const result = await usersCollection.updateOne(query, updateDoc);
  res.send(result);
});

// GET /api/admin/bookings → every booking on FixMate (admin only)
// Optional filter: ?status=requested (or accepted, in-progress, completed, rejected, cancelled)
app.get("/api/admin/bookings", async (req, res) => {
  const status = req.query.status;

  const query = {}; // empty query = everything
  if (status) {
    query.status = status;
  }

  const bookings = await bookingsCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .toArray();
  res.send(bookings);
});

// POST /api/bookings → a customer sends a repair request
app.post("/api/bookings", async (req, res) => {
  const booking = req.body; // the form + copied service info

  // Rule: one customer can't have two ACTIVE requests for the same service.
  // $in = "status is one of these"
  const query = {
    serviceId: booking.serviceId,
    customerEmail: booking.customerEmail,
    status: { $in: ["requested", "accepted", "in-progress"] },
  };
  const alreadyBooked = await bookingsCollection.findOne(query);
  if (alreadyBooked) {
    return res
      .status(400)
      .send({ message: "You already have an active request for this service" });
  }

  // Every new booking starts like this
  booking.status = "requested";
  booking.paymentStatus = "unpaid";
  booking.finalAmount = booking.basePrice; // the technician can change it when completing
  booking.preferredDate = new Date(booking.preferredDate); // text → real date
  booking.createdAt = new Date();

  const result = await bookingsCollection.insertOne(booking);
  res.status(201).send(result);
});

// GET /api/bookings/my?email=... → all bookings of ONE customer
app.get("/api/bookings/my", async (req, res) => {
  const email = req.query.email;
  const query = { customerEmail: email };
  const bookings = await bookingsCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .toArray();
  res.send(bookings);
});

// PATCH /api/bookings/:id/cancel → a customer cancels a request
app.patch("/api/bookings/:id/cancel", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const updateDoc = {
    $set: { status: "cancelled" },
  };
  const result = await bookingsCollection.updateOne(query, updateDoc);
  res.send(result);
});

// GET /api/bookings/technician?email=... → all requests for ONE technician's services
// Optional filter: &status=requested (or accepted, in-progress, completed ...)
app.get("/api/bookings/technician", async (req, res) => {
  const email = req.query.email;
  const status = req.query.status;

  const query = { technicianEmail: email };
  // Only add the status to the query when the page sends one ("All" sends nothing)
  if (status) {
    query.status = status;
  }

  const bookings = await bookingsCollection
    .find(query)
    .sort({ createdAt: -1 }) // newest first
    .toArray();
  res.send(bookings);
});

// PATCH /api/bookings/:id/status → the technician moves the job to the next step
// The page sends { status: "accepted" } (or "rejected", "in-progress", "completed").
// For "completed" it also sends { finalAmount: 45 }.
app.patch("/api/bookings/:id/status", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };

  const newData = { status: req.body.status };
  if (req.body.finalAmount) {
    newData.finalAmount = Number(req.body.finalAmount); // text → number
  }

  const updateDoc = { $set: newData };
  const result = await bookingsCollection.updateOne(query, updateDoc);
  res.send(result);
});

app.listen(port, () => {
  console.log(`FixMate server listening on port ${port}`);
});

export default app;

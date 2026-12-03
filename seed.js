// Adds test accounts and sample services so the site has data to show.
// (Same idea as the TurfBook seed file from class.)
//
// Before running:
//   1. The client (Next.js) must be running → accounts are made through
//      Better Auth's sign-up, so passwords are saved safely (hashed)
//   2. The server folder needs its .env file
//
// Run it with:  npm run seed
// Running it twice is safe: existing accounts and services are skipped.

import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.DB_NAME);
const servicesCollection = db.collection("services");
const usersCollection = db.collection("user"); // Better Auth's users

const CLIENT_URL = process.env.CLIENT_URL;

// ---------- 1. Test accounts (all use the same password) ----------
const PASSWORD = "Test1234";

const accounts = [
  { name: "FixMate Admin", email: "admin@fixmate.test", role: "admin" },
  { name: "Rakib Hasan", email: "rakib@fixmate.test", role: "technician" },
  { name: "Sabbir Khan", email: "sabbir@fixmate.test", role: "technician" },
  { name: "Nadia Ahmed", email: "customer@fixmate.test", role: "customer" },
];

async function createAccounts() {
  for (const account of accounts) {
    // Already in the database → skip it
    const existing = await usersCollection.findOne({ email: account.email });
    if (existing) {
      console.log("Already exists:", account.email);
      continue;
    }

    // Sign up through Better Auth (the same thing the Sign Up page does).
    // You can't sign up as "admin", so the admin signs up as a customer first...
    const role = account.role === "admin" ? "customer" : account.role;
    const res = await fetch(`${CLIENT_URL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: CLIENT_URL },
      body: JSON.stringify({ ...account, role, password: PASSWORD }),
    });
    if (!res.ok) {
      console.log("Sign up failed for", account.email, "— is the client running?");
      continue;
    }

    // ...and then we change the role to "admin" directly in the database
    await usersCollection.updateOne({ email: account.email }, { $set: { role: account.role } });
    console.log("Created:", account.email, `(${account.role})`);
  }
}

// ---------- 2. Sample services ----------

// The two technicians above own these services
const rakib = { technicianName: "Rakib Hasan", technicianEmail: "rakib@fixmate.test" };
const sabbir = { technicianName: "Sabbir Khan", technicianEmail: "sabbir@fixmate.test" };

// Placeholder image until real photos are uploaded with ImgBB
// (.png because Next.js <Image> does not allow SVG by default)
const image = (text) => `https://placehold.co/600x400/FFE9DF/FF5A1F.png?text=${encodeURIComponent(text)}`;

const services = [
  {
    title: "iPhone Screen Replacement",
    category: "Smartphone",
    description: "Replace a cracked or unresponsive iPhone display with a high-quality screen. Includes a touch and Face ID test.",
    image: image("Smartphone"),
    basePrice: 25,
    estimatedDuration: "1-2 hours",
    serviceMode: "Home Visit",
    serviceArea: "Dhanmondi, Dhaka",
    ...rakib,
  },
  {
    title: "Split AC Full Servicing",
    category: "AC",
    description: "Jet wash of the indoor coil and filters, outdoor unit cleaning, gas pressure check and cooling test.",
    image: image("AC"),
    basePrice: 30,
    estimatedDuration: "2-3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Gulshan, Dhaka",
    ...sabbir,
  },
  {
    title: "Laptop Deep Clean & Thermal Paste",
    category: "Laptop & PC",
    description: "Open, dust-clean and re-paste your laptop to fix overheating and loud fans.",
    image: image("Laptop & PC"),
    basePrice: 18,
    estimatedDuration: "1 day",
    serviceMode: "Shop Drop-off",
    serviceArea: "Mirpur, Dhaka",
    ...rakib,
  },
  {
    title: "Refrigerator Gas Refill",
    category: "Refrigerator",
    description: "Find and fix the leak, then refill the refrigerant so your fridge cools properly again.",
    image: image("Refrigerator"),
    basePrice: 35,
    estimatedDuration: "3-4 hours",
    serviceMode: "Home Visit",
    serviceArea: "Uttara, Dhaka",
    ...sabbir,
  },
  {
    title: "LED TV Backlight Repair",
    category: "TV",
    description: "Fix a TV that has sound but no picture by replacing the faulty backlight strips.",
    image: image("TV"),
    basePrice: 40,
    estimatedDuration: "2 days",
    serviceMode: "Shop Drop-off",
    serviceArea: "Banani, Dhaka",
    ...rakib,
  },
  {
    title: "Home Electrical Wiring Fix",
    category: "Electrical",
    description: "Repair faulty switches, sockets and wiring, and find the cause of tripping breakers.",
    image: image("Electrical"),
    basePrice: 15,
    estimatedDuration: "1-3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Bashundhara, Dhaka",
    ...sabbir,
  },
];

async function seed() {
  await createAccounts();

  const count = await servicesCollection.countDocuments();
  if (count > 0) {
    console.log(`Skipped: services already has ${count} documents.`);
  } else {
    // Add the fields every new service gets (approved so they show on the site)
    const docs = services.map((service) => ({
      ...service,
      approvalStatus: "approved",
      isAvailable: true,
      createdAt: new Date(),
    }));
    const result = await servicesCollection.insertMany(docs);
    console.log(`Added ${result.insertedCount} services ✅`);
  }
  await client.close();
}

seed();

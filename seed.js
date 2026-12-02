// Adds sample services to the database so the site has data to show.
// Run it with:  npm run seed
// It only inserts when the "services" collection is empty, so running it twice is safe.

import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.DB_NAME);
const servicesCollection = db.collection("services");

// Two technicians (their accounts will be created later with Better Auth)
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

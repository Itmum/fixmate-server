// Turns an existing account into an admin.
// Sign-up can't create admins (so nobody can make themselves one), so we do it here.
//
// How to use:
//   1. Sign up normally on the website (e.g. admin@fixmate.com)
//   2. Run:  npm run make-admin admin@fixmate.com
//   3. Sign out and sign in again → you are an admin

import "dotenv/config";
import { MongoClient } from "mongodb";

const email = process.argv[2]; // the email typed after the command

if (!email) {
  console.log("Please add an email, e.g.  npm run make-admin admin@fixmate.com");
  process.exit();
}

const client = new MongoClient(process.env.MONGODB_URI);
const usersCollection = client.db(process.env.DB_NAME).collection("user"); // Better Auth's users

const result = await usersCollection.updateOne({ email: email }, { $set: { role: "admin" } });

if (result.matchedCount === 0) {
  console.log(`No account found with the email ${email}. Sign up first.`);
} else {
  console.log(`${email} is now an admin ✅`);
}

await client.close();

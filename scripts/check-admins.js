require('dotenv').config();
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;

async function main() {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  console.log('Collections:', collections.map((c) => c.name));
  for (const c of collections) {
    if (/user/i.test(c.name)) {
      const docs = await db.collection(c.name).find({}).limit(20).toArray();
      console.log(`--- ${c.name} ---`);
      for (const d of docs) {
        console.log(JSON.stringify({ ...d, password: d.password ? d.password.slice(0, 7) + '...' : undefined }));
      }
    }
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });

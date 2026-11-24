const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../src/models/User');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const fullName = process.env.CREATE_ADMIN_FULL_NAME?.trim();
const phone = process.env.CREATE_ADMIN_PHONE?.trim();
const password = process.env.CREATE_ADMIN_PASSWORD;
const uri = process.env.MONGODB_URI;

if (!fullName || fullName.length < 2 || fullName.length > 100) {
  throw new Error('CREATE_ADMIN_FULL_NAME must contain between 2 and 100 characters.');
}
if (!phone || !/^\+228[0-9]{8}$/.test(phone)) {
  throw new Error('CREATE_ADMIN_PHONE must use the format +228XXXXXXXX.');
}
if (!password || password.length < 12 || password.length > 200) {
  throw new Error('CREATE_ADMIN_PASSWORD must contain between 12 and 200 characters.');
}
if (!uri) {
  throw new Error('MONGODB_URI is not configured in api/.env.');
}

async function createAdmin() {
  await mongoose.connect(uri);

  try {
    const existingUser = await User.findOne({ phone });
    if (existingUser) {
      throw new Error('An account with this phone already exists; no account was changed.');
    }

    await User.create({
      fullName,
      phone,
      password,
      roles: ['ADMIN'],
      status: 'ACTIVE',
    });

    console.log('Administrator account created successfully.');
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

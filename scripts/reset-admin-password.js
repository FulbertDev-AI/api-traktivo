const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../src/models/User');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const phone = process.env.RESET_ADMIN_PHONE?.trim();
const password = process.env.RESET_ADMIN_PASSWORD;
const uri = process.env.MONGODB_URI;

if (!phone || !/^\+228[0-9]{8}$/.test(phone)) {
  throw new Error('RESET_ADMIN_PHONE must use the format +228XXXXXXXX.');
}
if (!password || password.length < 12 || password.length > 200) {
  throw new Error('RESET_ADMIN_PASSWORD must contain between 12 and 200 characters.');
}
if (!uri) {
  throw new Error('MONGODB_URI is not configured in api/.env.');
}

async function resetAdminPassword() {
  await mongoose.connect(uri);

  try {
    const user = await User.findOne({ phone, roles: 'ADMIN' });
    if (!user || ['SUSPENDED', 'CLOSED'].includes(user.status)) {
      throw new Error('No eligible administrator account was found; no account was changed.');
    }

    user.password = password;
    await user.save();
    console.log('Administrator password reset successfully.');
  } finally {
    await mongoose.disconnect();
  }
}

resetAdminPassword().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

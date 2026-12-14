import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import AdminUser from '../models/AdminUser.js';

async function seedAdmin() {
  if (!process.env.MONGODB_URI) {
    console.error('[Seed] Please set MONGODB_URI in server/.env before running npm run seed.');
    process.exit(1);
  }

  await connectDB();

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@krishimitra.in';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';

  const existingAdmin = await AdminUser.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await AdminUser.create({
      name: 'KrishiMitra Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`[Seed] Admin user created: ${adminEmail}`);
  } else {
    console.log(`[Seed] Admin user already exists: ${adminEmail}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error('[Seed] Fatal error:', err);
  process.exit(1);
});

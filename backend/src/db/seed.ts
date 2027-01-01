import mongoose from "mongoose";
import { connectMongo, ensureSeeded } from "@/lib/mongodb";

async function main() {
  await connectMongo();
  await ensureSeeded();
  console.log("CraftBox-AI MongoDB core reference data (materials & craft knowledge) seeded.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

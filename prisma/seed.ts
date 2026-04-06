import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash("bynd2026", 10);

  await prisma.user.upsert({
    where: { email: "iris@bynddigital.co" },
    update: {},
    create: {
      name: "Iris Lopez",
      email: "iris@bynddigital.co",
      password: hashedPassword,
      role: "admin",
    },
  });

  console.log("User created successfully!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
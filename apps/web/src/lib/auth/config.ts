import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { GoogleProvider } from "better-auth/providers/google";
import { prisma } from "../db/client";

export const auth = betterAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: {
    strategy: "database",
  },
  database: prismaAdapter(prisma),
});

export type Session = typeof auth.$Infer.Session;

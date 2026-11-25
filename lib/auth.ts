import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { isAdminEmail } from "@/lib/admin-emails";
import connectDB from "@/lib/db";
import User from "@/models/User";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;

        if (!email || !password) {
          throw new Error("Please enter email and password");
        }

        await connectDB();
        const user = await User.findOne({ email }).select("+password");

        if (!user || !user.password) {
          throw new Error("No user found");
        }

        if (user.status === "suspended" && !isAdminEmail(user.email)) {
          throw new Error("Account suspended");
        }

        const isPasswordCorrect = await bcrypt.compare(
          password,
          user.password
        );

        if (!isPasswordCorrect) {
          throw new Error("Incorrect password");
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          role: isAdminEmail(user.email) ? "admin" : "user",
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      const email = user?.email ?? token.email;
      if (!email) {
        token.accountStatus = "suspended";
        token.role = "user";
        return token;
      }

      await connectDB();
      const currentUser = await User.findOne({ email })
        .select("email name status")
        .lean();
      const accountIsActive =
        currentUser !== null &&
        (currentUser.status !== "suspended" || isAdminEmail(email));

      token.accountStatus = accountIsActive ? "active" : "suspended";
      token.role =
        accountIsActive && isAdminEmail(email) ? "admin" : "user";
      if (accountIsActive && currentUser) {
        token.email = currentUser.email;
        token.name = currentUser.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.isActive = token.accountStatus !== "suspended";
        session.user.role = session.user.isActive
          ? token.role ?? "user"
          : "user";
        if (!session.user.isActive) {
          session.user.email = null;
          session.user.name = null;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  secret: process.env.NEXTAUTH_SECRET,
};
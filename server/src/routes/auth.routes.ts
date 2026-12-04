
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const credentialsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }
  return secret;
}

function setAuthCookie(res: import("express").Response, userId: string) {
  const token = jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: "7d",
  });

  const isProduction = process.env.NODE_ENV === "production";

  res.cookie("cse_session", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post("/register", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Please provide a valid name, email, and password (8–72 characters).",
    });
  }

  try {
    const name = parsed.data.name;
    const email = parsed.data.email.toLowerCase();

    const existing = await User.findOne({ email }).select("+passwordHash");

    if (existing) {
      return res.status(409).json({ message: "Unable to register with this email." });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.create({ name, email, passwordHash });

    setAuthCookie(res, user.id);

    return res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({ message: "Unable to register with this email." });
    }

    console.error("Registration failed");
    return res.status(500).json({ message: "Registration failed." });
  }
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid email or password." });
  }

  try {
    const email = parsed.data.email.toLowerCase();

    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    setAuthCookie(res, user.id);

    return res.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch {
    console.error("Login failed");
    return res.status(500).json({ message: "Login failed." });
  }
});

router.post("/logout", (_req, res) => {
  const isProduction = process.env.NODE_ENV === "production";

  res.clearCookie("cse_session", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  });
  
  return res.json({ message: "Logged out." });
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.userId).select("name email");

  if (!user) {
    return res.status(401).json({ message: "User not found." });
  }

  return res.json({
    user: { id: user.id, name: user.name, email: user.email },
  });
});

export default router;

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { findUser } from "./review-data";
import type { Role } from "./db";

const cookieName = "crystal_session";
const maxAge = 60 * 60 * 8;

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function secureEqual(a: string, b: string) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
}

export async function startSession(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must have at least 32 characters.");
  const expiry = Math.floor(Date.now() / 1000) + maxAge;
  const payload = `${id}.${expiry}`;
  (await cookies()).set(cookieName, `${payload}.${signature(payload, secret)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge,
  });
}

export async function endSession() {
  (await cookies()).delete(cookieName);
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  const secret = process.env.SESSION_SECRET;
  if (!token || !secret || secret.length < 32) return null;

  await io();
  const [id, expiry, mac, extra] = token.split(".");
  if (!id || !expiry || !mac || extra !== undefined ||
    !/^\d+$/.test(expiry) || Number(expiry) <= Date.now() / 1000 ||
    !secureEqual(mac, signature(`${id}.${expiry}`, secret))) return null;

  return findUser(id);
});

export function dashboardFor(role: Role) {
  return role === "MANAGER" ? "/manager" : "/employee";
}

export async function requireRole(role: Role) {
  const user = await getUser();
  if (!user) redirect("/");
  if (user.role !== role) redirect(dashboardFor(user.role));
  return user;
}

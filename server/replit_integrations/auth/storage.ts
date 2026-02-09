import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq, sql, count, isNotNull } from "drizzle-orm";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserAnalytics(id: string, data: { locale?: string; timezone?: string; country?: string; city?: string }): Promise<void>;
  updateUserInterests(id: string, interests: string[]): Promise<void>;
  getAllUsers(): Promise<User[]>;
  getUserStats(): Promise<{
    totalUsers: number;
    activeToday: number;
    locationBreakdown: { country: string; count: number }[];
    localeBreakdown: { locale: string; count: number }[];
    interestBreakdown: { interest: string; count: number }[];
  }>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          loginCount: sql`COALESCE(${users.loginCount}, 0) + 1`,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserAnalytics(id: string, data: { locale?: string; timezone?: string; country?: string; city?: string }): Promise<void> {
    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (data.locale) updateData.locale = data.locale;
    if (data.timezone) updateData.timezone = data.timezone;
    if (data.country) updateData.country = data.country;
    if (data.city) updateData.city = data.city;
    await db.update(users).set(updateData).where(eq(users.id, id));
  }

  async updateUserInterests(id: string, interests: string[]): Promise<void> {
    await db.update(users).set({ interests, updatedAt: new Date() }).where(eq(users.id, id));
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users).orderBy(users.createdAt);
  }

  async getUserStats() {
    const allUsers = await db.select().from(users);
    const totalUsers = allUsers.length;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const activeToday = allUsers.filter(u => u.lastLoginAt && u.lastLoginAt >= todayStart).length;

    const countryMap = new Map<string, number>();
    const localeMap = new Map<string, number>();
    const interestMap = new Map<string, number>();

    for (const u of allUsers) {
      if (u.country) countryMap.set(u.country, (countryMap.get(u.country) || 0) + 1);
      if (u.locale) localeMap.set(u.locale, (localeMap.get(u.locale) || 0) + 1);
      if (u.interests) {
        for (const interest of u.interests) {
          interestMap.set(interest, (interestMap.get(interest) || 0) + 1);
        }
      }
    }

    return {
      totalUsers,
      activeToday,
      locationBreakdown: Array.from(countryMap.entries()).map(([country, count]) => ({ country, count })).sort((a, b) => b.count - a.count),
      localeBreakdown: Array.from(localeMap.entries()).map(([locale, count]) => ({ locale, count })).sort((a, b) => b.count - a.count),
      interestBreakdown: Array.from(interestMap.entries()).map(([interest, count]) => ({ interest, count })).sort((a, b) => b.count - a.count),
    };
  }
}

export const authStorage = new AuthStorage();

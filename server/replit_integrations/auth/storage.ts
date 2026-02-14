import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq, sql, count, isNotNull } from "drizzle-orm";
import crypto from "crypto";

function generateApprovalCode(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserAnalytics(id: string, data: { locale?: string; timezone?: string; country?: string; city?: string }): Promise<void>;
  updateUserInterests(id: string, interests: string[]): Promise<void>;
  getAllUsers(): Promise<User[]>;
  getPendingUsers(): Promise<User[]>;
  approveUser(id: string): Promise<{ code: string }>;
  rejectUser(id: string): Promise<void>;
  verifyApprovalCode(userId: string, code: string): Promise<boolean>;
  isUserApproved(id: string): Promise<boolean>;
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

  private readonly MASTER_ADMIN_ID = "54481349";

  async upsertUser(userData: UpsertUser): Promise<User> {
    const isMasterAdmin = userData.id === this.MASTER_ADMIN_ID;
    const existing = await this.getUser(userData.id!);

    if (existing) {
      const updateData: Record<string, any> = {
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        profileImageUrl: userData.profileImageUrl,
        loginCount: sql`COALESCE(${users.loginCount}, 0) + 1`,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      };
      if (isMasterAdmin) {
        updateData.status = "approved";
        updateData.isAdmin = true;
      }
      const [user] = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, userData.id!))
        .returning();
      return user;
    }

    if (userData.email) {
      const [existingByEmail] = await db.select().from(users).where(eq(users.email, userData.email));
      if (existingByEmail) {
        const updateData: Record<string, any> = {
          id: userData.id,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          loginCount: sql`COALESCE(${users.loginCount}, 0) + 1`,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        };
        if (isMasterAdmin) {
          updateData.status = "approved";
          updateData.isAdmin = true;
        }
        const [user] = await db
          .update(users)
          .set(updateData)
          .where(eq(users.email, userData.email))
          .returning();
        return user;
      }
    }

    if (isMasterAdmin) {
      const [user] = await db
        .insert(users)
        .values({
          ...userData,
          status: "approved",
          isAdmin: true,
          loginCount: 1,
          lastLoginAt: new Date(),
        })
        .returning();
      return user;
    }

    const adminExists = await db.select().from(users).where(eq(users.isAdmin, true));
    const hasAdmin = adminExists.length > 0;

    const [user] = await db
      .insert(users)
      .values({
        ...userData,
        status: hasAdmin ? "pending" : "approved",
        isAdmin: hasAdmin ? false : true,
        loginCount: 1,
        lastLoginAt: new Date(),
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

  async getPendingUsers(): Promise<User[]> {
    return db.select().from(users).where(eq(users.status, "pending"));
  }

  async approveUser(id: string): Promise<{ code: string }> {
    const code = generateApprovalCode();
    await db.update(users).set({
      status: "approved_pending_code",
      approvalCode: code,
      updatedAt: new Date(),
    }).where(eq(users.id, id));
    return { code };
  }

  async rejectUser(id: string): Promise<void> {
    await db.update(users).set({
      status: "rejected",
      updatedAt: new Date(),
    }).where(eq(users.id, id));
  }

  async verifyApprovalCode(userId: string, code: string): Promise<boolean> {
    const user = await this.getUser(userId);
    if (!user) return false;
    if (user.status !== "approved_pending_code") return false;
    if (user.approvalCode !== code.toUpperCase()) return false;

    await db.update(users).set({
      status: "approved",
      approvalCode: null,
      updatedAt: new Date(),
    }).where(eq(users.id, userId));
    return true;
  }

  async isUserApproved(id: string): Promise<boolean> {
    const user = await this.getUser(id);
    if (!user) return false;
    return user.status === "approved";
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

import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/auth/analytics", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { locale, timezone, country, city } = req.body;
      await authStorage.updateUserAnalytics(userId, { locale, timezone, country, city });
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating analytics:", error);
      res.status(500).json({ message: "Failed to update analytics" });
    }
  });

  app.get("/api/analytics/users", isAuthenticated, async (_req: any, res) => {
    try {
      const stats = await authStorage.getUserStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching user stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  app.get("/api/analytics/users/list", isAuthenticated, async (_req: any, res) => {
    try {
      const allUsers = await authStorage.getAllUsers();
      const safeUsers = allUsers.map(u => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        profileImageUrl: u.profileImageUrl,
        locale: u.locale,
        timezone: u.timezone,
        country: u.country,
        city: u.city,
        interests: u.interests,
        loginCount: u.loginCount,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      }));
      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching users list:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/auth/interests", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { interests } = req.body;
      if (!Array.isArray(interests)) {
        return res.status(400).json({ message: "interests must be an array" });
      }
      await authStorage.updateUserInterests(userId, interests);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating interests:", error);
      res.status(500).json({ message: "Failed to update interests" });
    }
  });
}

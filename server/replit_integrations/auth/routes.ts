import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

function isAdmin(req: any, res: any, next: any) {
  const userId = req.user?.claims?.sub;
  if (!userId) return res.status(401).json({ message: "Unauthorized" });

  authStorage.getUser(userId).then(user => {
    if (!user || !user.isAdmin) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  }).catch(() => res.status(500).json({ message: "Error" }));
}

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

  app.post("/api/auth/verify-code", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { code } = req.body;
      if (!code) return res.status(400).json({ message: "Code is required" });

      const success = await authStorage.verifyApprovalCode(userId, code);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(400).json({ message: "Invalid code" });
      }
    } catch (error) {
      console.error("Error verifying code:", error);
      res.status(500).json({ message: "Failed to verify code" });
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

  app.get("/api/admin/pending-users", isAuthenticated, isAdmin, async (_req: any, res) => {
    try {
      const pending = await authStorage.getPendingUsers();
      res.json(pending.map(u => ({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        profileImageUrl: u.profileImageUrl,
        status: u.status,
        createdAt: u.createdAt,
      })));
    } catch (error) {
      console.error("Error fetching pending users:", error);
      res.status(500).json({ message: "Failed to fetch pending users" });
    }
  });

  app.get("/api/admin/all-users", isAuthenticated, isAdmin, async (_req: any, res) => {
    try {
      const allUsers = await authStorage.getAllUsers();
      res.json(allUsers.map(u => ({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        profileImageUrl: u.profileImageUrl,
        status: u.status,
        approvalCode: u.approvalCode,
        isAdmin: u.isAdmin,
        loginCount: u.loginCount,
        lastLoginAt: u.lastLoginAt,
        country: u.country,
        city: u.city,
        locale: u.locale,
        createdAt: u.createdAt,
      })));
    } catch (error) {
      console.error("Error fetching all users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/approve/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const result = await authStorage.approveUser(id);
      res.json({ success: true, code: result.code });
    } catch (error) {
      console.error("Error approving user:", error);
      res.status(500).json({ message: "Failed to approve user" });
    }
  });

  app.post("/api/admin/reject/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      await authStorage.rejectUser(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error rejecting user:", error);
      res.status(500).json({ message: "Failed to reject user" });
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

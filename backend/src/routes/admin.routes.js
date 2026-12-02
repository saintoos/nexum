const express = require("express");
const { authenticateToken, requireRole } = require("../middlewares/auth.middleware");
const router = express.Router();
const adminController = require("../controllers/admin.controller");

// Middleware keamanan level admin untuk seluruh endpoint di bawah
router.use(authenticateToken);
router.use(requireRole("ADMIN"));

/**
 * Daftar Seluruh Pengguna
 * GET /api/admin/users
 */
router.get("/users", adminController.getAllUsers);

/**
 * Ubah Status Aktif Pengguna
 * PATCH /api/admin/users/:id/status
 */
router.patch("/users/:id/status", adminController.changeUserStatus);

/**
 * Reset Password Pengguna oleh Admin
 * PATCH /api/admin/users/:id/password
 */
router.patch("/users/:id/password", adminController.resetUserPassword);

/**
 * Hapus Akun Pengguna
 * DELETE /api/admin/users/:id
 */
router.delete("/users/:id", adminController.deleteUser);

/**
 * Statistik Platform NEXUM
 * GET /api/admin/statistics
 */
router.get("/statistics", adminController.getStatistics);

/**
 * Status Operasional Sistem
 * GET /api/admin/system-status
 */
router.get("/system-status", adminController.getSystemStatus);

/**
 * Riwayat Audit Log Aktivitas Sistem
 * GET /api/admin/logs
 */
router.get("/logs", adminController.getActivityLogs);

/**
 * Ambil Konfigurasi Aktif (Bobot SAW & Aturan Rasio Finansial)
 * GET /api/admin/configs
 */
router.get("/configs", adminController.getConfigs);

/**
 * Perbarui Konfigurasi Bobot SAW Lokasi
 * PUT /api/admin/configs/location
 */
router.put("/configs/location", adminController.updateLocationConfig);

/**
 * Perbarui Konfigurasi Aturan Rasio Finansial SAK EMKM
 * PUT /api/admin/configs/financial
 */
router.put("/configs/financial", adminController.updateFinancialConfig);

module.exports = router;

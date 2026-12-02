const bcrypt = require("bcryptjs");
const prisma = require("../lib/prisma");
const {
  userRepository,
  activityLogRepository,
  analysisConfigRepository,
} = require("../repositories");

/**
 * Service untuk logika bisnis Pengelolaan Sistem & Administrasi (Admin Role)
 */
const adminService = {
  /**
   * Mengambil daftar pengguna dengan filter, pencarian, dan paginasi
   * @param {Object} query
   * @param {number} [query.page=1]
   * @param {number} [query.limit=10]
   * @param {string} [query.search]
   * @param {string} [query.role]
   * @param {string|boolean} [query.isActive]
   */
  async getUsers(query = {}) {
    let isActiveFilter;
    if (query.isActive !== undefined) {
      if (typeof query.isActive === "boolean") {
        isActiveFilter = query.isActive;
      } else if (typeof query.isActive === "string") {
        if (query.isActive.toLowerCase() === "true") isActiveFilter = true;
        if (query.isActive.toLowerCase() === "false") isActiveFilter = false;
      }
    }

    return userRepository.findManyWithPagination({
      page: query.page,
      limit: query.limit,
      search: query.search || "",
      role: query.role,
      isActive: isActiveFilter,
    });
  },

  /**
   * Mengubah status aktif/nonaktif akun pengguna
   * @param {string} targetUserId
   * @param {boolean} isActive
   * @param {Object} adminUser - Data admin yang mengeksekusi aksi
   */
  async changeUserStatus(targetUserId, isActive, adminUser) {
    if (typeof isActive !== "boolean") {
      const error = new Error("Parameter isActive wajib bertipe boolean (true/false).");
      error.status = 400;
      error.code = "INVALID_STATUS_PARAM";
      throw error;
    }

    // 1. Verifikasi target user ada di database
    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      const error = new Error("Pengguna target tidak ditemukan.");
      error.status = 404;
      error.code = "USER_NOT_FOUND";
      throw error;
    }

    // 2. Proteksi pertahanan diri: Admin tidak boleh menonaktifkan akunnya sendiri
    if (targetUserId === adminUser.id && !isActive) {
      const error = new Error("Anda tidak dapat menonaktifkan akun administrator Anda sendiri demi keamanan sesi.");
      error.status = 400;
      error.code = "SELF_DEACTIVATION_PROHIBITED";
      throw error;
    }

    // 3. Perbarui status user
    const updatedUser = await userRepository.updateStatus(targetUserId, isActive);

    // 4. Catat aktivitas audit
    activityLogRepository
      .create({
        userId: adminUser.id,
        eventType: "ADMIN_UPDATE_USER_STATUS",
        level: "WARN",
        component: "ADMIN",
        message: `Admin ${adminUser.email} mengubah status pengguna ${targetUser.email} menjadi ${isActive ? "AKTIF" : "NONAKTIF"}`,
        metadata: {
          targetUserId,
          targetEmail: targetUser.email,
          newStatus: isActive,
        },
      })
      .catch(() => {});

    return updatedUser;
  },

  /**
   * Menghapus akun pengguna beserta seluruh data relasinya secara permanen
   * @param {string} targetUserId
   * @param {Object} adminUser
   */
  async deleteUser(targetUserId, adminUser) {
    // 1. Verifikasi target user ada di database
    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      const error = new Error("Pengguna target tidak ditemukan.");
      error.status = 404;
      error.code = "USER_NOT_FOUND";
      throw error;
    }

    // 2. Proteksi pertahanan diri: Admin tidak boleh menghapus akunnya sendiri
    if (targetUserId === adminUser.id) {
      const error = new Error("Anda tidak dapat menghapus akun administrator Anda sendiri.");
      error.status = 400;
      error.code = "SELF_DELETION_PROHIBITED";
      throw error;
    }

    // 3. Eksekusi penghapusan kaskade transaksional
    await userRepository.deleteWithRelations(targetUserId);

    // 4. Catat log audit aksi destruktif
    activityLogRepository
      .create({
        userId: adminUser.id,
        eventType: "ADMIN_DELETE_USER",
        level: "CRITICAL",
        component: "ADMIN",
        message: `Admin ${adminUser.email} menghapus pengguna ${targetUser.email} beserta seluruh data relasi`,
        metadata: {
          deletedUserId: targetUserId,
          deletedUserEmail: targetUser.email,
          deletedUserRole: targetUser.role,
        },
      })
      .catch(() => {});

    return {
      deletedUserId: targetUserId,
      email: targetUser.email,
    };
  },

  /**
   * Mengatur ulang kata sandi pengguna oleh Admin
   * @param {string} targetUserId
   * @param {string} newPassword
   * @param {Object} adminUser
   */
  async resetUserPassword(targetUserId, newPassword, adminUser) {
    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
      const error = new Error("Kata sandi baru minimal 6 karakter.");
      error.status = 400;
      error.code = "INVALID_PASSWORD";
      throw error;
    }

    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      const error = new Error("Pengguna target tidak ditemukan.");
      error.status = 404;
      error.code = "USER_NOT_FOUND";
      throw error;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await userRepository.update(targetUserId, { passwordHash });

    activityLogRepository
      .create({
        userId: adminUser?.id || null,
        eventType: "ADMIN_RESET_USER_PASSWORD",
        level: "WARN",
        component: "ADMIN",
        message: `Admin ${adminUser?.email || "system"} mengatur ulang kata sandi pengguna ${targetUser.email}`,
        metadata: { targetUserId, targetEmail: targetUser.email },
      })
      .catch(() => {});

    return {
      userId: targetUserId,
      email: targetUser.email,
    };
  },

  /**
   * Menghasilkan ringkasan metrik statistik platform NEXUM
   */
  async getStatistics() {
    const [
      totalUsers,
      activeUsers,
      totalBusinessProfiles,
      totalLocationAnalyses,
      totalFinancialAnalyses,
      totalChatMessages,
      recentLogsResult,
      rolesDistribution,
      locationScoreAgg,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.businessProfile.count(),
      prisma.locationAnalysis.count(),
      prisma.financialAnalysis.count(),
      prisma.chatMessage.count(),
      activityLogRepository.findManyWithPagination({ page: 1, limit: 10 }),
      prisma.user.groupBy({
        by: ["role"],
        _count: { id: true },
      }),
      prisma.locationAnalysis.aggregate({
        _avg: { score: true },
      }),
    ]);

    const roleBreakdown = rolesDistribution.reduce((acc, curr) => {
      acc[curr.role] = curr._count.id;
      return acc;
    }, {});

    return {
      overview: {
        totalUsers,
        activeUsers,
        inactiveUsers: Math.max(0, totalUsers - activeUsers),
        totalBusinessProfiles,
        totalLocationAnalyses,
        avgLocationScore: Number(
          parseFloat(locationScoreAgg?._avg?.score ?? 0).toFixed(1)
        ),
        totalFinancialAnalyses,
        totalChatMessages,
      },
      roles: {
        admin: roleBreakdown["ADMIN"] || 0,
        umkm: roleBreakdown["UMKM"] || 0,
      },
      recentActivities: recentLogsResult.records || [],
    };
  },

  /**
   * Mengambil riwayat log aktivitas/audit sistem dari database
   * @param {Object} query
   */
  async getActivityLogs(query = {}) {
    return activityLogRepository.findManyWithPagination({
      page: query.page,
      limit: query.limit || 50,
      level: query.level || undefined,
      eventType: query.eventType || undefined,
      userId: query.userId || undefined,
    });
  },

  /**
   * Mengambil status operasional dan kesehatan sistem (Health Check)
   */
  async getSystemStatus() {
    // 1. Latensi Database
    const startDbPing = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - startDbPing;

    // 2. Konfigurasi Aktif Sistem
    const [activeLocationConfig, activeFinancialConfig] = await Promise.all([
      analysisConfigRepository.findActiveByModule("LOCATION"),
      analysisConfigRepository.findActiveByModule("FINANCIAL"),
    ]);

    // 3. Status Memori & Uptime
    const memory = process.memoryUsage();

    return {
      status: "OPERATIONAL",
      environment: process.env.NODE_ENV || "development",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        status: "CONNECTED",
        latencyMs: dbLatencyMs,
      },
      activeConfigs: {
        location: activeLocationConfig
          ? {
              version: activeLocationConfig.versionNumber,
              threshold: activeLocationConfig.parameters?.threshold,
            }
          : null,
        financial: activeFinancialConfig
          ? {
              version: activeFinancialConfig.versionNumber,
              thresholds: activeFinancialConfig.parameters?.thresholds,
            }
          : null,
      },
      server: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        memoryUsage: {
          heapUsedMb: (memory.heapUsed / 1024 / 1024).toFixed(2),
          heapTotalMb: (memory.heapTotal / 1024 / 1024).toFixed(2),
          rssMb: (memory.rss / 1024 / 1024).toFixed(2),
        },
      },
    };
  },

  /**
   * Mengambil konfigurasi aktif untuk modul LOCATION dan FINANCIAL
   */
  async getConfigs() {
    const locationService = require("./location.service");
    const financialService = require("./financial.service");

    const [locationConfig, financialConfig] = await Promise.all([
      locationService.getActiveLocationConfig(),
      financialService.getActiveFinancialConfig(),
    ]);

    return {
      location: locationConfig,
      financial: financialConfig,
    };
  },

  /**
   * Memperbarui konfigurasi bobot SAW & threshold lokasi (membuat versi aktif baru)
   * @param {Object} payload
   * @param {Object} adminUser
   */
  async updateLocationConfig(payload, adminUser) {
    const { weights, threshold, benchmarkRent, note } = payload || {};
    if (!weights || typeof weights !== "object") {
      const error = new Error("Parameter weights wajib disertakan.");
      error.status = 400;
      error.code = "INVALID_WEIGHTS";
      throw error;
    }

    const wRent = Number(weights.rentCost ?? 0.3);
    const wComp = Number(weights.competitorCount ?? 0.25);
    const wAccess = Number(weights.accessibility ?? 0.2);
    const wMarket = Number(weights.marketPotential ?? 0.25);
    const sum = wRent + wComp + wAccess + wMarket;

    if (Math.abs(sum - 1.0) > 0.01) {
      const error = new Error("Total bobot kriteria SAW wajib berjumlah tepat 100% (1.00).");
      error.status = 400;
      error.code = "INVALID_WEIGHT_SUM";
      throw error;
    }

    const existing = await analysisConfigRepository.findManyByModule("LOCATION");
    const nextVersion = existing.length > 0 ? Math.max(...existing.map((c) => c.versionNumber)) + 1 : 1;

    const newConfig = await analysisConfigRepository.create({
      module: "LOCATION",
      versionNumber: nextVersion,
      isActive: false,
      createdById: adminUser?.id || null,
      parameters: {
        weights: {
          rentCost: parseFloat(wRent.toFixed(4)),
          competitorCount: parseFloat(wComp.toFixed(4)),
          accessibility: parseFloat(wAccess.toFixed(4)),
          marketPotential: parseFloat(wMarket.toFixed(4)),
        },
        threshold: Number(threshold ?? 65.0),
        benchmarkRent: Number(benchmarkRent ?? 10000000),
      },
      note: note || `Pembaruan bobot SAW v${nextVersion} oleh Admin`,
    });

    const activated = await analysisConfigRepository.activateConfig(newConfig.id, "LOCATION");

    activityLogRepository
      .create({
        userId: adminUser?.id || null,
        eventType: "ADMIN_UPDATE_LOCATION_CONFIG",
        level: "INFO",
        component: "ADMIN",
        message: `Admin ${adminUser?.email || "system"} memperbarui bobot SAW Lokasi ke v${nextVersion}`,
        metadata: activated.parameters,
      })
      .catch(() => {});

    return activated;
  },

  /**
   * Memperbarui konfigurasi aturan rasio & bobot finansial SAK EMKM (membuat versi aktif baru)
   * @param {Object} payload
   * @param {Object} adminUser
   */
  async updateFinancialConfig(payload, adminUser) {
    const { benchmarks, dangerThresholds, weights, thresholds, note } = payload || {};
    if (!benchmarks || typeof benchmarks !== "object") {
      const error = new Error("Parameter benchmarks rasio wajib disertakan.");
      error.status = 400;
      error.code = "INVALID_BENCHMARKS";
      throw error;
    }

    const existing = await analysisConfigRepository.findManyByModule("FINANCIAL");
    const nextVersion = existing.length > 0 ? Math.max(...existing.map((c) => c.versionNumber)) + 1 : 1;

    const newConfig = await analysisConfigRepository.create({
      module: "FINANCIAL",
      versionNumber: nextVersion,
      isActive: false,
      createdById: adminUser?.id || null,
      parameters: {
        benchmarks: {
          crMinHealthy: Number(benchmarks.crMinHealthy ?? 1.5),
          qrMinHealthy: Number(benchmarks.qrMinHealthy ?? 1.0),
          npmMinHealthy: Number(benchmarks.npmMinHealthy ?? 10.0),
          gpmMinHealthy: Number(benchmarks.gpmMinHealthy ?? 25.0),
          darMaxHealthy: Number(benchmarks.darMaxHealthy ?? 50.0),
          derMaxHealthy: Number(benchmarks.derMaxHealthy ?? 100.0),
        },
        dangerThresholds: {
          crDanger: Number(dangerThresholds?.crDanger ?? 1.0),
          qrDanger: Number(dangerThresholds?.qrDanger ?? 0.7),
          npmDanger: Number(dangerThresholds?.npmDanger ?? 0.0),
          gpmDanger: Number(dangerThresholds?.gpmDanger ?? 15.0),
          darDanger: Number(dangerThresholds?.darDanger ?? 70.0),
          derDanger: Number(dangerThresholds?.derDanger ?? 200.0),
        },
        weights: weights || {
          CR: 0.15,
          QR: 0.15,
          NPM: 0.2,
          GPM: 0.1,
          DAR: 0.1,
          DER: 0.15,
        },
        thresholds: {
          healthyMax: Number(thresholds?.healthyMax ?? 33.9),
          warningMax: Number(thresholds?.warningMax ?? 66.9),
        },
      },
      note: note || `Pembaruan aturan rasio SAK EMKM v${nextVersion} oleh Admin`,
    });

    const activated = await analysisConfigRepository.activateConfig(newConfig.id, "FINANCIAL");

    activityLogRepository
      .create({
        userId: adminUser?.id || null,
        eventType: "ADMIN_UPDATE_FINANCIAL_CONFIG",
        level: "INFO",
        component: "ADMIN",
        message: `Admin ${adminUser?.email || "system"} memperbarui aturan rasio SAK EMKM ke v${nextVersion}`,
        metadata: activated.parameters,
      })
      .catch(() => {});

    return activated;
  },
};

module.exports = adminService;

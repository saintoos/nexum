const prisma = require("../lib/prisma");

/**
 * Sanitasi string agar aman disimpan ke PostgreSQL dengan server_encoding WIN1252 / UTF8
 * Mencegah error 22P05 saat AI mengembalikan non-breaking hyphen, em-dash, atau simbol khusus
 */
function sanitizeForDb(str) {
  if (!str || typeof str !== "string") return str;

  let s = str
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, "'")
    .replace(/[\u2026]/g, "...")
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, "*")
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ");

  return s.replace(/[^\x00-\x7F\xA0-\xFF]/g, (ch) => {
    const safeMap = {
      "€": "EUR", "…": "...", "‘": "'", "’": "'", "“": "'", "”": "'",
      "•": "*", "–": "-", "—": "-", "™": "(TM)", "©": "(C)", "®": "(R)",
      "✓": "[v]", "✔": "[v]", "✕": "[x]", "✖": "[x]", "★": "*", "☆": "*",
      "→": "->", "←": "<-", "↔": "<->", "▲": "^", "▼": "v",
    };
    return safeMap[ch] !== undefined ? safeMap[ch] : "";
  });
}

/**
 * Repository untuk model ChatMessage
 */
const chatMessageRepository = {
  /**
   * Menyimpan pesan obrolan konsultasi AI baru
   * @param {Object} data
   * @param {Object} [tx]
   */
  async create(data, tx = prisma) {
    const sanitizedData = {
      ...data,
      content: sanitizeForDb(data.content),
    };
    return tx.chatMessage.create({
      data: sanitizedData,
    });
  },

  /**
   * Mengambil riwayat obrolan milik user
   * @param {string} userId
   * @param {Object} [options]
   * @param {number} [options.limit=50]
   * @param {"asc"|"desc"} [options.orderBy="asc"]
   * @param {Object} [tx]
   */
  async findByUserId(
    userId,
    { limit = 50, orderBy = "asc", requestType = "CHAT" } = {},
    tx = prisma
  ) {
    const where = { userId };
    if (requestType) {
      where.requestType = requestType;
    }
    return tx.chatMessage.findMany({
      where,
      take: limit,
      orderBy: { createdAt: orderBy },
    });
  },

  /**
   * Menghapus seluruh riwayat obrolan milik user
   * @param {string} userId
   * @param {Object} [options]
   * @param {string} [options.requestType="CHAT"]
   * @param {Object} [tx]
   */
  async deleteByUserId(userId, { requestType = "CHAT" } = {}, tx = prisma) {
    const where = { userId };
    if (requestType) {
      where.requestType = requestType;
    }
    return tx.chatMessage.deleteMany({
      where,
    });
  },

  /**
   * Menghitung total pesan milik user
   * @param {string} userId
   * @param {Object} [tx]
   */
  async countByUserId(userId, tx = prisma) {
    return tx.chatMessage.count({
      where: { userId },
    });
  },
};

module.exports = chatMessageRepository;

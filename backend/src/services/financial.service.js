const xlsx = require("xlsx");
const {
  financialAnalysisRepository,
  financialPeriodRepository,
  businessProfileRepository,
  analysisConfigRepository,
} = require("../repositories");

/**
 * Service untuk logika bisnis Laporan Keuangan & Deteksi Risiko Usaha (SAK EMKM)
 */
const financialService = {
  /**
   * Mengambil atau membuat konfigurasi aktif modul FINANCIAL
   */
  async getActiveFinancialConfig() {
    let config = await analysisConfigRepository.findActiveByModule("FINANCIAL");
    if (!config) {
      const existing = await analysisConfigRepository.findManyByModule("FINANCIAL");
      if (existing && existing.length > 0) {
        config = await analysisConfigRepository.activateConfig(existing[0].id, "FINANCIAL");
      } else {
        config = await analysisConfigRepository.create({
          module: "FINANCIAL",
          versionNumber: 1,
          isActive: true,
          parameters: {
            benchmarks: {
              crMinHealthy: 1.5,
              qrMinHealthy: 1.0,
              npmMinHealthy: 10.0,
              gpmMinHealthy: 25.0,
              darMaxHealthy: 50.0,
              derMaxHealthy: 100.0,
            },
            thresholds: {
              healthyMax: 33.9,
              warningMax: 66.9,
            },
          },
          note: "Konfigurasi bawaan sistem untuk Deteksi Risiko Keuangan SAK EMKM",
        });
      }
    }
    return config;
  },

  /**
   * Membaca dan memvalidasi berkas Excel (.xlsx) dari memory buffer
   * Mendukung:
   * 1. Multi-periode tabular horizontal (kolom Periode, Pendapatan, HPP, ...)
   * 2. Format vertikal SAK EMKM: Form Praktis ("Input Sederhana UMKM")
   * 3. Format standar SAK EMKM terpisah ("1. Laba Rugi" & "2. Posisi Keuangan (Neraca)")
   * @param {Buffer} buffer
   */
  parseExcelBuffer(buffer) {
    if (!buffer || buffer.length === 0) {
      const error = new Error("Berkas Excel tidak valid atau kosong.");
      error.status = 400;
      error.code = "FILE_EMPTY";
      throw error;
    }

    const workbook = xlsx.read(buffer, { type: "buffer", cellDates: true });
    if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) {
      const error = new Error("Berkas Excel tidak memiliki lembar kerja (worksheet).");
      error.status = 400;
      error.code = "INVALID_SHEET";
      throw error;
    }

    const normalizeKey = (key) =>
      String(key || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

    const parseNumeric = (val) => {
      if (val === null || val === undefined || val === "") return null;
      if (typeof val === "number") return isNaN(val) ? null : val;
      const str = String(val).trim();
      if (/^\d+-\d+$/.test(str)) return null;

      let clean = str.replace(/[Rp\s.]/g, "").replace(/,/g, ".");
      if (clean.startsWith("(") && clean.endsWith(")")) {
        clean = "-" + clean.slice(1, -1);
      }
      const n = parseFloat(clean);
      return isNaN(n) ? null : n;
    };

    const parseIndonesianDate = (str) => {
      if (!str) return null;
      if (str instanceof Date && !isNaN(str.getTime())) return str;
      if (typeof str === "number") {
        const epoch = new Date(Date.UTC(1899, 11, 30));
        return new Date(epoch.getTime() + str * 86400000);
      }

      const s = String(str).trim();
      const months = {
        januari: 0, jan: 0,
        februari: 1, feb: 1,
        maret: 2, mar: 2,
        april: 3, apr: 3,
        mei: 4,
        juni: 5, jun: 5,
        juli: 6, jul: 6,
        agustus: 7, agu: 7, ags: 7,
        september: 8, sep: 8,
        oktober: 9, okt: 9,
        november: 10, nov: 10,
        desember: 11, des: 11,
      };

      const regex = /(?:periode\s+berakhir\s*:?|per\s*:?|tanggal\s*:?|periode\s*:?)?\s*(\d{1,2})?\s*([a-zA-Z]+)\s*(\d{4})/i;
      const m = s.match(regex);
      if (m) {
        const day = m[1] ? parseInt(m[1], 10) : 1;
        const mKey = m[2].toLowerCase();
        const year = parseInt(m[3], 10);
        if (months[mKey] !== undefined) {
          return new Date(Date.UTC(year, months[mKey], day));
        }
      }

      const isoParsed = new Date(s);
      if (!isNaN(isoParsed.getTime())) return isoParsed;
      return null;
    };

    const sheetsData = [];
    let globalDetectedDate = null;

    for (const name of workbook.SheetNames) {
      const ws = workbook.Sheets[name];
      if (!ws) continue;
      const grid = xlsx.utils.sheet_to_json(ws, { header: 1, defval: null });
      sheetsData.push({ sheetName: name, grid });

      if (!globalDetectedDate) {
        for (let r = 0; r < Math.min(6, grid.length); r++) {
          const rowStr = (grid[r] || []).map((c) => String(c || "")).join(" ");
          const dt = parseIndonesianDate(rowStr);
          if (dt) {
            globalDetectedDate = dt;
            break;
          }
        }
      }
    }

    // =========================================================================
    // METODE 1: Deteksi Format Horizontal Tabular (Tiap baris = 1 Periode)
    // =========================================================================
    for (const { grid } of sheetsData) {
      for (let r = 0; r < Math.min(10, grid.length); r++) {
        const rowClean = (grid[r] || []).map((c) => normalizeKey(c));
        const hasPeriode = rowClean.some((c) => c.includes("periode") || c.includes("bulan") || c.includes("tanggal") || c.includes("date"));
        const hasRevenue = rowClean.some((c) => c.includes("pendapatan") || c.includes("revenue") || c.includes("omzet") || c.includes("penjualan"));
        const hasExpenses = rowClean.some((c) => c.includes("hpp") || c.includes("cogs") || c.includes("beban"));

        if (hasPeriode && (hasRevenue || hasExpenses)) {
          const headerRow = grid[r];
          const dataRows = grid.slice(r + 1);
          const periods = [];

          for (let dr = 0; dr < dataRows.length; dr++) {
            const dRow = dataRows[dr];
            if (!dRow || dRow.length === 0) continue;

            const obj = {};
            headerRow.forEach((h, idx) => {
              if (h) {
                const k = normalizeKey(h);
                obj[k] = dRow[idx];
              }
            });

            const pVal = obj.periode || obj.period || obj.bulan || obj.tanggal || obj.date;
            let pStart = parseIndonesianDate(pVal);
            if (!pStart && dRow.every((v) => v === null || v === "")) continue;
            if (!pStart) pStart = new Date(2026, dr, 1);

            const getNum = (keys, fallback = 0) => {
              for (const k of keys) {
                if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") {
                  const n = parseNumeric(obj[k]);
                  if (n !== null) return n;
                }
              }
              return fallback;
            };

            const revenue = getNum(["revenue", "pendapatan", "omzet", "omset", "penjualan", "sales"], 0);
            const cogs = getNum(["cogs", "hpp", "hargapokokpenjualan", "bebanpokok", "hargapokok"], 0);
            const opex = getNum(["operatingexpense", "bebanoperasional", "biayaoperasional", "opex"], 0);
            const net = getNum(["netincome", "lababersih", "laba", "netprofit", "profit"], revenue - cogs - opex);
            const curAss = getNum(["currentassets", "asetlancar", "aktivalancar", "kas"], 0);
            const inv = getNum(["inventory", "persediaan", "stok", "stock"], 0);
            const totAss = getNum(["totalassets", "totalaset", "totalaktiva"], curAss);
            const curLiab = getNum(["currentliabilities", "liabilitaslancar", "utanglancar", "kewajibanlancar"], 0);
            const totLiab = getNum(["totalliabilities", "totalliabilitas", "totalutang"], curLiab);
            const eq = getNum(["equity", "ekuitas", "modal"], totAss - totLiab);

            if (revenue !== 0 || cogs !== 0 || opex !== 0 || curAss !== 0 || totAss !== 0 || net !== 0) {
              periods.push({
                periodStart: pStart.toISOString().slice(0, 10),
                revenue,
                cogs,
                operatingExpense: opex,
                netIncome: net,
                currentAssets: curAss,
                inventory: inv,
                totalAssets: totAss,
                currentLiabilities: curLiab,
                totalLiabilities: totLiab,
                equity: eq,
              });
            }
          }

          if (periods.length > 0) {
            periods.sort((a, b) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime());
            return periods;
          }
        }
      }
    }

    // =========================================================================
    // METODE 2: Ekstraksi Laporan Keuangan SAK EMKM Vertikal
    // =========================================================================
    const extractAccountPairs = (grid) => {
      const pairs = [];
      for (let r = 0; r < grid.length; r++) {
        const row = grid[r] || [];
        for (let c = 0; c < row.length; c++) {
          const cell = row[c];
          if (cell === null || cell === undefined || cell === "") continue;

          if (typeof cell === "string") {
            const trimmed = cell.trim();
            if (trimmed.length >= 2 && !/^\d+-\d+$/.test(trimmed)) {
              for (let nextC = c + 1; nextC < row.length; nextC++) {
                const nextVal = row[nextC];
                if (nextVal === null || nextVal === undefined || nextVal === "") continue;

                if (typeof nextVal === "string") {
                  const cleanNext = nextVal.trim();
                  if (/^\d+-\d+$/.test(cleanNext)) continue;
                  if (/^(laba\s*rugi|neraca.*)$/i.test(cleanNext)) continue;
                  if (cleanNext.length > 20) break;
                }

                const num = parseNumeric(nextVal);
                if (num !== null) {
                  pairs.push({
                    label: trimmed,
                    clean: normalizeKey(trimmed),
                    val: num,
                  });
                  c = nextC;
                  break;
                }
              }
            }
          }
        }
      }
      return pairs;
    };

    const simpleInputSheet = sheetsData.find((s) => {
      const k = normalizeKey(s.sheetName);
      return k.includes("inputsederhana") || k.includes("templatepraktis") || k.includes("sederhana");
    }) || (sheetsData.length === 1 ? sheetsData[0] : null);

    const labaRugiSheet = sheetsData.find((s) => {
      const k = normalizeKey(s.sheetName);
      return (k.includes("labarugi") || k.includes("incomestatement")) && !k.includes("inputsederhana");
    });

    const neracaSheet = sheetsData.find((s) => {
      const k = normalizeKey(s.sheetName);
      return (k.includes("neraca") || k.includes("posisikeuangan") || k.includes("balancesheet")) && !k.includes("inputsederhana");
    });

    let targetItems = [];
    if (simpleInputSheet) {
      targetItems = extractAccountPairs(simpleInputSheet.grid);
    } else {
      if (labaRugiSheet) targetItems.push(...extractAccountPairs(labaRugiSheet.grid));
      if (neracaSheet) targetItems.push(...extractAccountPairs(neracaSheet.grid));
    }

    if (targetItems.length === 0) {
      for (const s of sheetsData) {
        targetItems.push(...extractAccountPairs(s.grid));
      }
    }

    if (targetItems.length === 0) {
      const error = new Error("Sheet Excel tidak memuat data laporan keuangan yang dapat diproses.");
      error.status = 400;
      error.code = "NO_FINANCIAL_DATA";
      throw error;
    }

    const findVal = (keywords, fallback = 0) => {
      for (const kw of keywords) {
        const cleanKw = normalizeKey(kw);
        const found = targetItems.find((item) => item.clean === cleanKw);
        if (found) return found.val;
      }
      for (const kw of keywords) {
        const cleanKw = normalizeKey(kw);
        const found = targetItems.find((item) => {
          if (cleanKw === "hpp" && item.clean.includes("totalpengeluaran")) return false;
          return item.clean.includes(cleanKw);
        });
        if (found) return found.val;
      }
      return fallback;
    };

    const sumVal = (keywords) => {
      let sum = 0;
      for (const item of targetItems) {
        for (const kw of keywords) {
          const cleanKw = normalizeKey(kw);
          if (item.clean === cleanKw || item.clean.includes(cleanKw)) {
            sum += item.val;
            break;
          }
        }
      }
      return sum;
    };

    // 1. Pendapatan (Omzet)
    const revenue = findVal([
      "totalpendapatanomzet", "totalpendapatanpenjualan", "jumlahpendapatanusaha",
      "pendapatanpenjualanretail", "pendapatanpenjualan", "pendapatanusaha", "totalpendapatan", "omzet", "penjualan"
    ], 0);

    // 2. HPP
    const cogs = findVal([
      "hargapokokpenjualanhpp", "bebanpokokpenjualanhpp", "hargapokokpenjualan",
      "bebanpokokpenjualan", "bebanpokok", "hpp", "cogs"
    ], 0);

    // 3. Beban Operasional
    let operatingExpense = findVal([
      "jumlahbebanoperasional", "totalbebanoperasional"
    ], 0);

    if (operatingExpense === 0) {
      const opexSum = sumVal([
        "bebangajikaryawan", "bebangaji", "bebansewarukotempat", "bebansewa",
        "bebanlistrikairinternet", "bebanlistrik", "bebanoperasionallainnya",
        "bebanperlengkapantokoplastik", "bebanpemeliharaan", "bebanpenyusutan"
      ]);
      if (opexSum > 0) {
        operatingExpense = opexSum;
      } else {
        const totalPengeluaran = findVal(["totalpengeluaranhppsemuabeban", "totalpengeluaran"], 0);
        if (totalPengeluaran > 0 && cogs > 0) {
          operatingExpense = totalPengeluaran - cogs;
        }
      }
    }

    // 4. Laba Bersih
    const netIncome = findVal([
      "labarugibersihbulanini", "labarugibersihusahanetprofit", "labarugibersihusaha",
      "labarugibersih", "lababersih"
    ], revenue - cogs - operatingExpense);

    // 5. Aset Lancar
    let currentAssets = findVal([
      "totalasetlancar", "jumlahasetlancar", "asetlancar"
    ], 0);
    if (currentAssets === 0) {
      currentAssets = sumVal(["kassaldobank", "kas", "saldobank", "piutangpelanggan", "piutang", "persediaanbarangdagang"]);
    }

    // 6. Persediaan
    const inventory = findVal([
      "persediaanbarangdagang", "persediaanbarangdagangan", "persediaanakhir", "persediaan", "stok"
    ], 0);

    // 7. Total Aset
    let totalAssets = findVal([
      "totalkeseluruhanaset", "totalaset", "totalaktiva"
    ], 0);
    if (totalAssets === 0) {
      const asetTetap = findVal(["asettetapperalatanrak", "peralatantokoraketalase", "asettetap"], 0);
      totalAssets = currentAssets + asetTetap;
    }

    // 8. Liabilitas Lancar (Utang Jangka Pendek)
    let currentLiabilities = findVal([
      "totalliabilitaslancarutangjangkapendek", "jumlahliabilitasjangkapendek", "liabilitasjangkapendek",
      "totalliabilitaslancar", "utanglancar"
    ], 0);
    if (currentLiabilities === 0) {
      currentLiabilities = sumVal(["utangusahasupplier", "bebanharusdibayar", "utangusaha", "bebanmasihharusdibayar"]);
    }

    // 9. Total Liabilitas (Utang)
    let totalLiabilities = findVal([
      "totalkeseluruhanutangliabilitas", "totalliabilitasutang", "totalliabilitas", "totalutang"
    ], 0);
    if (totalLiabilities === 0) {
      const utangJangkaPanjang = findVal(["utangbankkursisapokok", "utangbankkurmodalkerja", "utangbank"], 0);
      totalLiabilities = currentLiabilities + utangJangkaPanjang;
    }

    // 10. Ekuitas (Modal)
    const equity = findVal([
      "jumlahekuitas", "modalawalpemilik", "modaldisetorpemilik", "ekuitas"
    ], totalAssets - totalLiabilities);

    const finalDate = globalDetectedDate || new Date(2026, 8, 30);

    return [
      {
        periodStart: finalDate.toISOString().slice(0, 10),
        revenue,
        cogs,
        operatingExpense,
        netIncome,
        currentAssets,
        inventory,
        totalAssets,
        currentLiabilities,
        totalLiabilities,
        equity,
      },
    ];
  },

  /**
   * Menjalankan evaluasi risiko kegagalan usaha (Rule-Based Scoring SAK EMKM)
   * @param {string} userId
   * @param {Object} options
   * @param {Array<Object>} options.periods
   * @param {string} [options.fileName="laporan_keuangan.xlsx"]
   */
  async evaluateRisk(userId, { periods, fileName = "laporan_keuangan.xlsx" }) {
    if (!periods || periods.length === 0) {
      const error = new Error("Data periode keuangan kosong. Minimal 1 periode diperlukan untuk analisis.");
      error.status = 400;
      error.code = "PERIODS_REQUIRED";
      throw error;
    }

    // 1. Pastikan pengguna memiliki profil usaha
    const profile = await businessProfileRepository.findByUserId(userId);
    if (!profile) {
      const error = new Error("Harap lengkapi profil usaha terlebih dahulu sebelum melakukan analisis keuangan.");
      error.status = 400;
      error.code = "PROFILE_REQUIRED";
      throw error;
    }

    // 2. Ambil konfigurasi aktif
    const config = await this.getActiveFinancialConfig();
    const params = config.parameters || {};
    const benchmarks = params.benchmarks || {
      crMinHealthy: 1.5,
      qrMinHealthy: 1.0,
      npmMinHealthy: 10.0,
      gpmMinHealthy: 25.0,
      darMaxHealthy: 50.0,
      derMaxHealthy: 100.0,
    };
    const dangerThresholds = params.dangerThresholds || {
      crDanger: 1.0,
      qrDanger: 0.7,
      npmDanger: 0.0,
      gpmDanger: 15.0,
      darDanger: 70.0,
      derDanger: 200.0,
    };
    const weights = params.weights || {
      CR: 0.15,
      QR: 0.15,
      NPM: 0.2,
      GPM: 0.1,
      DAR: 0.1,
      DER: 0.15,
    };
    const riskThresholds = params.thresholds || {
      healthyMax: 33.9,
      warningMax: 66.9,
    };

    // 3. Hitung Agregasi Rasio Periode Terakhir / Rata-rata
    const latest = periods[periods.length - 1];

    const cr = latest.currentLiabilities > 0 ? latest.currentAssets / latest.currentLiabilities : 2.5;
    const qr = latest.currentLiabilities > 0 ? (latest.currentAssets - latest.inventory) / latest.currentLiabilities : 2.0;
    const npm = latest.revenue > 0 ? (latest.netIncome / latest.revenue) * 100 : 0;
    const gpm = latest.revenue > 0 ? ((latest.revenue - latest.cogs) / latest.revenue) * 100 : 0;
    const dar = latest.totalAssets > 0 ? (latest.totalLiabilities / latest.totalAssets) * 100 : 0;
    const der = latest.equity > 0 ? (latest.totalLiabilities / latest.equity) * 100 : 0;

    const ratios = {
      currentRatio: parseFloat(cr.toFixed(2)),
      quickRatio: parseFloat(qr.toFixed(2)),
      netProfitMargin: parseFloat(npm.toFixed(2)),
      grossProfitMargin: parseFloat(gpm.toFixed(2)),
      debtToAssetRatio: parseFloat(dar.toFixed(2)),
      debtToEquityRatio: parseFloat(der.toFixed(2)),
    };

    // 4. Evaluasi 6 Aturan Rasio Keuangan (Menggunakan Bobot & Ambang Batas Aktif dari Admin)
    let riskPoints = 0;
    const ruleResults = {};

    const pts = (key, level) => {
      const w = Number(weights[key] ?? 0.15);
      return level === "KRITIS" ? Math.round(w * 100) : Math.round(w * 50);
    };

    // R1: Current Ratio
    if (cr < dangerThresholds.crDanger) {
      riskPoints += pts("CR", "KRITIS");
      ruleResults.currentRatio = { status: "KRITIS", message: `Aset lancar tidak cukup menutupi utang jangka pendek (CR < ${dangerThresholds.crDanger}x).` };
    } else if (cr < benchmarks.crMinHealthy) {
      riskPoints += pts("CR", "WASPADA");
      ruleResults.currentRatio = { status: "WASPADA", message: `Likuiditas ketat di bawah batas aman ${benchmarks.crMinHealthy}x.` };
    } else {
      ruleResults.currentRatio = { status: "SEHAT", message: "Likuiditas lancar dan aman." };
    }

    // R2: Quick Ratio
    if (qr < dangerThresholds.qrDanger) {
      riskPoints += pts("QR", "KRITIS");
      ruleResults.quickRatio = { status: "KRITIS", message: `Kas dan piutang tanpa persediaan sangat minim (< ${dangerThresholds.qrDanger}x).` };
    } else if (qr < benchmarks.qrMinHealthy) {
      riskPoints += pts("QR", "WASPADA");
      ruleResults.quickRatio = { status: "WASPADA", message: `Kapasitas pembayaran cepat berada di bawah ${benchmarks.qrMinHealthy}x.` };
    } else {
      ruleResults.quickRatio = { status: "SEHAT", message: "Kapasitas pembayaran cepat memadai." };
    }

    // R3: Net Profit Margin
    if (npm < dangerThresholds.npmDanger) {
      riskPoints += pts("NPM", "KRITIS");
      ruleResults.netProfitMargin = { status: "KRITIS", message: `Margin laba bersih di bawah batas kritis (${dangerThresholds.npmDanger}%).` };
    } else if (npm < benchmarks.npmMinHealthy) {
      riskPoints += pts("NPM", "WASPADA");
      ruleResults.netProfitMargin = { status: "WASPADA", message: `Margin laba bersih tipis (< ${benchmarks.npmMinHealthy}%).` };
    } else {
      ruleResults.netProfitMargin = { status: "SEHAT", message: "Profitabilitas bersih memuaskan." };
    }

    // R4: Gross Profit Margin
    if (gpm < dangerThresholds.gpmDanger) {
      riskPoints += pts("GPM", "KRITIS");
      ruleResults.grossProfitMargin = { status: "KRITIS", message: `Beban HPP terlalu mendominasi omzet penjualan (< ${dangerThresholds.gpmDanger}%).` };
    } else if (gpm < benchmarks.gpmMinHealthy) {
      riskPoints += pts("GPM", "WASPADA");
      ruleResults.grossProfitMargin = { status: "WASPADA", message: `Margin kotor di bawah standar wajar ${benchmarks.gpmMinHealthy}%.` };
    } else {
      ruleResults.grossProfitMargin = { status: "SEHAT", message: "Struktur harga pokok efisien." };
    }

    // R5: Debt to Asset Ratio (DAR)
    if (dar >= dangerThresholds.darDanger) {
      riskPoints += pts("DAR", "KRITIS");
      ruleResults.debtToAssetRatio = { status: "KRITIS", message: `Lebih dari ${dangerThresholds.darDanger}% aset dibiayai oleh liabilitas utang.` };
    } else if (dar > benchmarks.darMaxHealthy) {
      riskPoints += pts("DAR", "WASPADA");
      ruleResults.debtToAssetRatio = { status: "WASPADA", message: `Porsi utang terhadap aset di atas ${benchmarks.darMaxHealthy}%.` };
    } else {
      ruleResults.debtToAssetRatio = { status: "SEHAT", message: "Leverage aset terjaga sehat." };
    }

    // R6: Debt to Equity Ratio (DER)
    if (der >= dangerThresholds.derDanger || latest.equity < 0) {
      riskPoints += pts("DER", "KRITIS");
      ruleResults.debtToEquityRatio = { status: "KRITIS", message: `Utang melampaui batas kritis modal bersih pemilik (≥ ${dangerThresholds.derDanger}%).` };
    } else if (der > benchmarks.derMaxHealthy) {
      riskPoints += pts("DER", "WASPADA");
      ruleResults.debtToEquityRatio = { status: "WASPADA", message: `Utang melampaui modal sendiri (> ${benchmarks.derMaxHealthy}%).` };
    } else {
      ruleResults.debtToEquityRatio = { status: "SEHAT", message: "Modal sendiri mendominasi pendanaan usaha." };
    }

    // 5. Evaluasi 2 Tren & Pola Deteksi Dini (Jika data >= 3 periode)
    const patterns = [];
    const excludedRules = [];
    const warnings = [];

    if (periods.length >= 3) {
      // Tren Omzet (Penurunan berturut-turut)
      const p1 = periods[periods.length - 3].revenue;
      const p2 = periods[periods.length - 2].revenue;
      const p3 = periods[periods.length - 1].revenue;
      if (p3 < p2 && p2 < p1) {
        riskPoints += 15;
        patterns.push({
          type: "REVENUE_CONTRACTION",
          label: "Tren Penurunan Omzet Berturut-turut",
          description: "Pendapatan mengalami penurunan selama 3 periode berturut-turut.",
        });
        warnings.push("Penjualan menurun 3 periode terakhir. Evaluasi efektivitas promosi dan kepuasan pelanggan.");
      }

      // Tren Kerugian Beruntun
      const l1 = periods[periods.length - 3].netIncome;
      const l2 = periods[periods.length - 2].netIncome;
      const l3 = periods[periods.length - 1].netIncome;
      if (l3 < 0 && l2 < 0) {
        riskPoints += 20;
        patterns.push({
          type: "CONSECUTIVE_LOSS",
          label: "Tren Kerugian Berulang",
          description: "Usaha membukukan kerugian berturut-turut pada periode belakangan.",
        });
        warnings.push("Defisit laba bersih terjadi beruntun. Segera lakukan audit beban operasional.");
      }

      // Pola Tekanan Likuiditas
      if (cr < 1.2 && latest.currentAssets < latest.currentLiabilities * 1.1) {
        patterns.push({
          type: "LIQUIDITY_PRESSURE",
          label: "Pola Tekanan Likuiditas",
          description: "Ketersediaan kas mendekati jatuh tempo tagihan lancar.",
        });
      }

      // Pola Himpitan Margin
      if (gpm < 20.0 && npm < 5.0) {
        patterns.push({
          type: "MARGIN_SQUEEZE",
          label: "Pola Himpitan Margin",
          description: "Beban pokok dan operasional menggerus hampir seluruh laba kotor.",
        });
      }
    } else {
      excludedRules.push("TREND_REVENUE_3_PERIODS", "TREND_LOSS_3_PERIODS");
      warnings.push("Analisis tren dinonaktifkan karena data di bawah 3 periode. Unggah minimal 3 periode untuk membuka fitur deteksi pola.");
    }

    // 6. Tentukan Indeks Risiko & Kategori
    const riskIndex = Math.min(100.0, parseFloat(riskPoints.toFixed(2)));
    let riskLevel = "SEHAT";
    if (riskIndex > Number(riskThresholds.warningMax ?? 66.9)) {
      riskLevel = "RISIKO_TINGGI";
    } else if (riskIndex > Number(riskThresholds.healthyMax ?? 33.9)) {
      riskLevel = "WASPADA";
    }

    // 7. Simpan Analisis ke Database
    const periodStart = new Date(periods[0].periodStart);
    const periodEnd = new Date(periods[periods.length - 1].periodStart);

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `FIN-${dateStr}-${randomSuffix}`;

    const savedAnalysis = await financialAnalysisRepository.create({
      code,
      userId,
      businessProfileId: profile.id,
      configId: config.id,
      fileName,
      periodStart,
      periodEnd,
      periodsAnalyzed: periods.length,
      ratios,
      ruleResults,
      patterns,
      excludedRules,
      warnings,
      riskIndex,
      riskLevel,
    });

    // 8. Simpan Periode Keuangan (Upsert Transaksional)
    // Bersihkan baris sampah/dummy yang bernilai 0 terlebih dahulu
    try {
      await financialPeriodRepository.deleteZeroPeriodsByUserId(userId);
    } catch (_) {}

    const validPeriods = periods.filter((p) => {
      const rev = Number(p.revenue) || 0;
      const cogsVal = Number(p.cogs) || 0;
      const opexVal = Number(p.operatingExpense) || 0;
      const netVal = Number(p.netIncome) || 0;
      const assVal = Number(p.totalAssets) || 0;
      return rev !== 0 || cogsVal !== 0 || opexVal !== 0 || netVal !== 0 || assVal !== 0;
    });

    const formattedPeriods = (validPeriods.length > 0 ? validPeriods : periods).map((p) => ({
      userId,
      businessProfileId: profile.id,
      periodStart: new Date(p.periodStart),
      revenue: Number(p.revenue),
      cogs: Number(p.cogs),
      operatingExpense: Number(p.operatingExpense),
      netIncome: Number(p.netIncome),
      currentAssets: Number(p.currentAssets),
      inventory: Number(p.inventory),
      totalAssets: Number(p.totalAssets),
      currentLiabilities: Number(p.currentLiabilities),
      totalLiabilities: Number(p.totalLiabilities),
      equity: Number(p.equity),
      sourceAnalysisId: savedAnalysis.id,
    }));

    await financialPeriodRepository.upsertMany(formattedPeriods);

    return {
      analysis: savedAnalysis,
      summary: {
        riskLevel,
        riskIndex,
        periodsAnalyzed: periods.length,
        periodRange: `${periods[0].periodStart} s/d ${periods[periods.length - 1].periodStart}`,
        ratios,
        ruleResults,
        patterns,
        warnings,
      },
    };
  },

  /**
   * Mengambil riwayat analisis keuangan milik user
   * @param {string} userId
   * @param {Object} query
   */
  async getHistory(userId, query = {}) {
    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 10;
    const riskLevel = query.riskLevel || null;

    return financialAnalysisRepository.findByUserIdWithPagination(userId, {
      page,
      limit,
      riskLevel,
    });
  },

  /**
   * Mengambil daftar baris periode keuangan yang tersimpan
   * @param {string} userId
   * @param {Object} query
   */
  async getPeriods(userId, query = {}) {
    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 12;

    return financialPeriodRepository.findByUserIdWithPagination(userId, {
      page,
      limit,
      orderBy: "desc",
    });
  },

  /**
   * Menghapus catatan analisis keuangan dan periode terkait
   * @param {string} userId
   * @param {string} analysisId
   */
  async deleteAnalysis(userId, analysisId) {
    const analysis = await financialAnalysisRepository.findById(analysisId);
    if (!analysis || analysis.userId !== userId) {
      const error = new Error("Data analisis keuangan tidak ditemukan.");
      error.status = 404;
      error.code = "ANALYSIS_NOT_FOUND";
      throw error;
    }

    await financialPeriodRepository.deleteBySourceAnalysisId(analysisId);
    await financialAnalysisRepository.deleteById(analysisId);

    return { id: analysisId, code: analysis.code };
  },
};

module.exports = financialService;

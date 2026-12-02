import React, { useState, useMemo, useEffect } from "react";
import TopNavbar from "./TopNavbar";
import populationDensityData from "../data/population_density.json";
import {
  LayoutGrid,
  MapPin,
  TrendingUp,
  Bot,
  History,
  Store,
  LogOut,
  Search,
  Bell,
  RotateCcw,
  BookmarkPlus,
  ArrowRight,
  ArrowLeft,
  Info,
  BarChart2,
  ChevronDown,
  Building2,
  Compass,
  CheckCircle2,
  SlidersHorizontal,
  Trophy,
  Sparkles,
  Plus,
  Trash2,
  Check,
  Award,
  Layers,
  Scale,
  Users,
  AlertTriangle,
  Loader2,
  Database,
} from "lucide-react";

const PROVINCE_COORDS = {
  "Banten": { lat: -6.12, lng: 106.1503 },
  "DKI Jakarta": { lat: -6.2088, lng: 106.8456 },
  "Jawa Barat": { lat: -6.9175, lng: 107.6191 },
  "Jawa Tengah": { lat: -6.9932, lng: 110.4203 },
  "DI Yogyakarta": { lat: -7.7956, lng: 110.3695 },
  "Jawa Timur": { lat: -7.2575, lng: 112.7521 },
};

function getAuthHeaders() {
  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token") ||
    localStorage.getItem("nexum_token") ||
    "";
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

// Master Data Wilayah Pulau Jawa (6 Provinsi dan Daftar Kota/Kabupaten)
const JAVA_REGIONS = {
  "Banten": [
    "Kota Cilegon",
    "Kota Serang",
    "Kota Tangerang",
    "Kota Tangerang Selatan",
    "Kabupaten Lebak",
    "Kabupaten Pandeglang",
    "Kabupaten Serang",
    "Kabupaten Tangerang",
  ],
  "DKI Jakarta": [
    "Kota Jakarta Pusat",
    "Kota Jakarta Barat",
    "Kota Jakarta Selatan",
    "Kota Jakarta Timur",
    "Kota Jakarta Utara",
    "Kabupaten Kepulauan Seribu",
  ],
  "Jawa Barat": [
    "Kota Bandung",
    "Kota Banjar",
    "Kota Bekasi",
    "Kota Bogor",
    "Kota Cimahi",
    "Kota Cirebon",
    "Kota Depok",
    "Kota Sukabumi",
    "Kota Tasikmalaya",
    "Kabupaten Bandung",
    "Kabupaten Bandung Barat",
    "Kabupaten Bekasi",
    "Kabupaten Bogor",
    "Kabupaten Ciamis",
    "Kabupaten Cianjur",
    "Kabupaten Cirebon",
    "Kabupaten Garut",
    "Kabupaten Indramayu",
    "Kabupaten Karawang",
    "Kabupaten Kuningan",
    "Kabupaten Majalengka",
    "Kabupaten Pangandaran",
    "Kabupaten Purwakarta",
    "Kabupaten Subang",
    "Kabupaten Sukabumi",
    "Kabupaten Sumedang",
    "Kabupaten Tasikmalaya",
  ],
  "Jawa Tengah": [
    "Kota Semarang",
    "Kota Magelang",
    "Kota Pekalongan",
    "Kota Salatiga",
    "Kota Surakarta (Solo)",
    "Kota Tegal",
    "Kabupaten Banjarnegara",
    "Kabupaten Banyumas",
    "Kabupaten Batang",
    "Kabupaten Blora",
    "Kabupaten Boyolali",
    "Kabupaten Brebes",
    "Kabupaten Cilacap",
    "Kabupaten Demak",
    "Kabupaten Grobogan",
    "Kabupaten Jepara",
    "Kabupaten Karanganyar",
    "Kabupaten Kebumen",
    "Kabupaten Kendal",
    "Kabupaten Klaten",
    "Kabupaten Kudus",
    "Kabupaten Magelang",
    "Kabupaten Pati",
    "Kabupaten Pekalongan",
    "Kabupaten Pemalang",
    "Kabupaten Purbalingga",
    "Kabupaten Purworejo",
    "Kabupaten Rembang",
    "Kabupaten Semarang",
    "Kabupaten Sragen",
    "Kabupaten Sukoharjo",
    "Kabupaten Tegal",
    "Kabupaten Temanggung",
    "Kabupaten Wonogiri",
    "Kabupaten Wonosobo",
  ],
  "DI Yogyakarta": [
    "Kota Yogyakarta",
    "Kabupaten Bantul",
    "Kabupaten Gunungkidul",
    "Kabupaten Kulon Progo",
    "Kabupaten Sleman",
  ],
  "Jawa Timur": [
    "Kota Surabaya",
    "Kota Batu",
    "Kota Blitar",
    "Kota Kediri",
    "Kota Madiun",
    "Kota Malang",
    "Kota Mojokerto",
    "Kota Pasuruan",
    "Kota Probolinggo",
    "Kabupaten Bangkalan",
    "Kabupaten Banyuwangi",
    "Kabupaten Blitar",
    "Kabupaten Bojonegoro",
    "Kabupaten Bondowoso",
    "Kabupaten Gresik",
    "Kabupaten Jember",
    "Kabupaten Jombang",
    "Kabupaten Kediri",
    "Kabupaten Lamongan",
    "Kabupaten Lumajang",
    "Kabupaten Madiun",
    "Kabupaten Magetan",
    "Kabupaten Malang",
    "Kabupaten Mojokerto",
    "Kabupaten Nganjuk",
    "Kabupaten Ngawi",
    "Kabupaten Pacitan",
    "Kabupaten Pamekasan",
    "Kabupaten Pasuruan",
    "Kabupaten Ponorogo",
    "Kabupaten Probolinggo",
    "Kabupaten Sampang",
    "Kabupaten Sidoarjo",
    "Kabupaten Situbondo",
    "Kabupaten Sumenep",
    "Kabupaten Trenggalek",
    "Kabupaten Tuban",
    "Kabupaten Tulungagung",
  ],
};

/**
 * Helper untuk mengambil data kepadatan penduduk BPS berdasarkan Provinsi & Kota/Kabupaten
 */
export function getPopulationDensity(province, city) {
  if (!province || !city) {
    return { density: 1500, unit: "jiwa/km²", category: "Sedang", isEstimated: true };
  }

  // 1. Pencocokan langsung
  if (populationDensityData[province] && populationDensityData[province][city]) {
    return { ...populationDensityData[province][city], isEstimated: false };
  }

  // 2. Pencocokan fleksibel (mengabaikan spasi, huruf besar-kecil, tanda kurung, dll.)
  if (populationDensityData[province]) {
    const normalize = (str) =>
      String(str)
        .toLowerCase()
        .replace(/\(.*\)/g, "")
        .replace(/[^a-z0-9]/g, "");

    const targetNorm = normalize(city);
    for (const [k, v] of Object.entries(populationDensityData[province])) {
      const kNorm = normalize(k);
      if (kNorm === targetNorm || targetNorm.includes(kNorm) || kNorm.includes(targetNorm)) {
        return { ...v, isEstimated: false };
      }
    }
  }

  // 3. Fallback estimasi cerdas jika kota belum terdaftar di dataset BPS
  const isKota = String(city).toLowerCase().includes("kota");
  return {
    density: isKota ? 3500 : 1100,
    unit: "jiwa/km²",
    category: isKota ? "Tinggi" : "Sedang",
    isEstimated: true,
  };
}

/**
 * Konversi Kepadatan Penduduk BPS ke Rekomendasi Skala Potensi Pasar SAW (1 - 5)
 */
export function densityToMarketPotential(density, category) {
  if (category === "Sangat Tinggi" || density >= 10000) return "5";
  if (category === "Tinggi" || density >= 3000) return "4";
  if (category === "Sedang" || density >= 1000) return "3";
  if (density >= 500) return "2";
  return "1";
}

export default function LocationPredictionPage({ onLogout, onNavigate }) {
  const [activeMenu, setActiveMenu] = useState("lokasi");
  const [activeSubView, setActiveSubView] = useState("single"); // 'single' | 'compare'

  // State Zonasi Wilayah (Pulau Jawa) - Analisis Tunggal
  const [selectedProvince, setSelectedProvince] = useState("Jawa Tengah");
  const [selectedCity, setSelectedCity] = useState("Kota Semarang");
  const [districtOrArea, setDistrictOrArea] = useState(
    "Kawasan Simpang Lima / Pandanaran"
  );

  // State Input Parameter SAW - Analisis Tunggal (Otomatis disinkronkan ke Kepadatan BPS)
  const [rentCost, setRentCost] = useState("4500000");
  const [competitors, setCompetitors] = useState("3");
  const [accessibility, setAccessibility] = useState("4");
  const [marketPotential, setMarketPotential] = useState("4");
  const [isSaved, setIsSaved] = useState(false);

  // State Integrasi Database
  const [isSaving, setIsSaving] = useState(false);
  const [isCompareSaving, setIsCompareSaving] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [savedHistory, setSavedHistory] = useState([]);
  const [notification, setNotification] = useState(null);

  const fetchLocationHistory = async (populateFormWithLatest = false) => {
    setIsLoadingHistory(true);
    try {
      const headers = getAuthHeaders();
      let res;
      try {
        res = await fetch("/api/location/history?limit=10", { headers });
      } catch (_) {
        res = await fetch("http://localhost:5000/api/location/history?limit=10", { headers });
      }

      if (res && res.ok) {
        const json = await res.json();
        const records = json.data || [];
        setSavedHistory(records);

        if (populateFormWithLatest && records.length > 0) {
          const latest = records[0];
          const det = latest.details || {};
          if (det.province && JAVA_REGIONS[det.province]) {
            setSelectedProvince(det.province);
            if (det.city && JAVA_REGIONS[det.province].includes(det.city)) {
              setSelectedCity(det.city);
            }
          }
          if (latest.district && latest.district !== "Area Lokasi") {
            setDistrictOrArea(latest.district);
          } else if (latest.locationName) {
            setDistrictOrArea(latest.locationName.replace(/^Area\s+/i, ""));
          }
          if (latest.rentCost !== undefined) setRentCost(String(Math.round(Number(latest.rentCost))));
          if (latest.competitorCount !== undefined) setCompetitors(String(latest.competitorCount));
          if (latest.accessibility !== undefined) setAccessibility(String(latest.accessibility));
          if (latest.marketPotential !== undefined) setMarketPotential(String(latest.marketPotential));
        }
      } else {
        setSavedHistory([]);
      }
    } catch (err) {
      console.warn("Gagal memuat riwayat lokasi dari backend:", err);
      setSavedHistory([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchLocationHistory(true);
  }, []);

  // Data Kepadatan Penduduk BPS Wilayah Aktif
  const activeDensity = useMemo(() => {
    return getPopulationDensity(selectedProvince, selectedCity);
  }, [selectedProvince, selectedCity]);

  // Ganti provinsi & otomatis set kota pertama serta rekomendasi potensi pasar BPS
  const handleProvinceChange = (e) => {
    const prov = e.target.value;
    setSelectedProvince(prov);
    const cities = JAVA_REGIONS[prov] || [];
    const firstCity = cities[0] || "";
    setSelectedCity(firstCity);
    const density = getPopulationDensity(prov, firstCity);
    setMarketPotential(densityToMarketPotential(density.density, density.category));
  };

  // Ganti kota & otomatis set rekomendasi potensi pasar BPS
  const handleCityChange = (e) => {
    const city = e.target.value;
    setSelectedCity(city);
    const density = getPopulationDensity(selectedProvince, city);
    setMarketPotential(densityToMarketPotential(density.density, density.category));
  };

  // State Kandidat untuk Bandingkan Lokasi (Maksimal 3 Lokasi)
  const [candidates, setCandidates] = useState([
    {
      id: 1,
      name: "Lokasi 1 (Pandanaran)",
      province: "Jawa Tengah",
      city: "Kota Semarang",
      district: "Kawasan Simpang Lima / Pandanaran",
      rentCost: "4500000",
      competitors: "3",
      accessibility: "4",
      marketPotential: "3",
    },
    {
      id: 2,
      name: "Lokasi 2 (Tembalang)",
      province: "Jawa Tengah",
      city: "Kota Semarang",
      district: "Area Kampus Undip Tembalang",
      rentCost: "3200000",
      competitors: "5",
      accessibility: "3",
      marketPotential: "4",
    },
    {
      id: 3,
      name: "Lokasi 3 (Jl. Pemuda)",
      province: "Jawa Tengah",
      city: "Kota Semarang",
      district: "Kawasan Bisnis Jl. Pemuda",
      rentCost: "5800000",
      competitors: "2",
      accessibility: "5",
      marketPotential: "4",
    },
  ]);
  const [isCompareSaved, setIsCompareSaved] = useState(false);

<<<<<<< HEAD
  // Konfigurasi Bobot SAW Aktif (Sinkron dari Pengaturan Admin via Backend & localStorage)
  const [activeSawConfig, setActiveSawConfig] = useState(() => {
    try {
      const saved = localStorage.getItem("nexum_saw_config");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.weights) {
          return {
            weights: parsed.weights,
            threshold: Number(parsed.threshold ?? 65.0),
          };
        }
      }
    } catch (_) {}
    return {
      weights: {
        rentCost: 0.3,
        competitorCount: 0.25,
        accessibility: 0.2,
        marketPotential: 0.25,
      },
      threshold: 65.0,
    };
  });

  useEffect(() => {
    const syncSawConfig = async () => {
      try {
        const token =
          localStorage.getItem("token") ||
          sessionStorage.getItem("token") ||
          localStorage.getItem("nexum_token") ||
          "";
        const headers = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        let res;
        try {
          res = await fetch("/api/location/config", { headers });
        } catch (_) {
          res = await fetch("http://localhost:5000/api/location/config", { headers }).catch(() => null);
        }

        if (res && res.ok) {
          const json = await res.json();
          const params = json.data?.parameters;
          if (params?.weights) {
            const nextCfg = {
              weights: params.weights,
              threshold: Number(params.threshold ?? 65.0),
            };
            setActiveSawConfig(nextCfg);
            localStorage.setItem("nexum_saw_config", JSON.stringify(nextCfg));
          }
        }
      } catch (_) {}
    };

    syncSawConfig();

    const handleStorage = (e) => {
      if (e.key === "nexum_saw_config" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.weights) {
            setActiveSawConfig({
              weights: parsed.weights,
              threshold: Number(parsed.threshold ?? 65.0),
            });
          }
        } catch (_) {}
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Bobot SAW Tunggal (Dinamis mengikuti Konfigurasi Admin)
  const calculateSaw = () => {
    const wRent = Number(activeSawConfig.weights?.rentCost ?? 0.3);
    const wComp = Number(activeSawConfig.weights?.competitorCount ?? 0.25);
    const wAccess = Number(activeSawConfig.weights?.accessibility ?? 0.2);
    const wMarket = Number(activeSawConfig.weights?.marketPotential ?? 0.25);
    const thresholdVal = Number(activeSawConfig.threshold ?? 65.0);

    // Normalisasi Biaya Sewa (Cost attribute)
    const costVal = parseFloat(rentCost) || 4500000;
    const r1 = Math.min(1.0, Math.max(0.2, (3000000 / costVal) * 1.2));
=======
  // Bobot SAW Tunggal (diselaraskan persis dengan backend locationService.evaluateLocation):
  // Biaya Sewa 30%, Kompetitor 25%, Aksesibilitas 20%, Potensi Pasar 25%, benchmarkRent = 10.000.000
  const calculateSaw = () => {
    const benchmarkRent = 10000000;
    const costVal = Math.max(1, parseFloat(rentCost) || 4500000);
    const r1 = Math.min(1.0, benchmarkRent / costVal);
>>>>>>> 728fe5172b52f4136809e86596d8564ab2d2440c

    const compVal = Math.max(0, parseInt(competitors, 10) || 0);
    const r2 = 1.0 / (1.0 + compVal / 4.0);

    const accVal = Math.min(5, Math.max(1, parseInt(accessibility, 10) || 4));
    const r3 = Math.min(1.0, Math.max(0.2, accVal / 5.0));

    const mktVal = Math.min(5, Math.max(1, parseInt(marketPotential, 10) || 3));
    const r4 = Math.min(1.0, Math.max(0.2, mktVal / 5.0));

<<<<<<< HEAD
    // Nilai Preferensi Vi = (w1*r1 + w2*r2 + w3*r3 + w4*r4) * 100
    const score = (r1 * wRent + r2 * wComp + r3 * wAccess + r4 * wMarket) * 100;
    const roundedScore = Math.round(score * 10) / 10;

    return {
      score: roundedScore,
      r1: Math.round(r1 * 100) / 100,
      r2: Math.round(r2 * 100) / 100,
      r3: Math.round(r3 * 100) / 100,
      r4: Math.round(r4 * 100) / 100,
      isFeasible: roundedScore >= thresholdVal,
=======
    const score = (r1 * 0.3 + r2 * 0.25 + r3 * 0.2 + r4 * 0.25) * 100;
    const roundedScore = parseFloat(score.toFixed(2));

    return {
      score: roundedScore,
      r1: parseFloat(r1.toFixed(4)),
      r2: parseFloat(r2.toFixed(4)),
      r3: parseFloat(r3.toFixed(4)),
      r4: parseFloat(r4.toFixed(4)),
      isFeasible: roundedScore >= 65.0,
>>>>>>> 728fe5172b52f4136809e86596d8564ab2d2440c
    };
  };

  const sawResult = calculateSaw();

  // Kalkulasi Algoritma SAW Multi-Kandidat (Maks 3 Lokasi)
  const calculateMultiSaw = () => {
    if (!candidates || candidates.length === 0) return [];

    const parsed = candidates.map((c) => ({
      ...c,
      rentVal: Math.max(100000, parseFloat(c.rentCost) || 4500000),
      compVal: Math.max(0, parseInt(c.competitors, 10) || 0),
      accessVal: Math.max(1, Math.min(5, parseInt(c.accessibility, 10) || 3)),
      marketVal: Math.max(1, Math.min(5, parseInt(c.marketPotential, 10) || 3)),
    }));

    const minRent = Math.min(...parsed.map((p) => p.rentVal));
    const minComp = Math.min(...parsed.map((p) => p.compVal));
    const maxAccess = Math.max(...parsed.map((p) => p.accessVal));
    const maxMarket = Math.max(...parsed.map((p) => p.marketVal));

    const wRent = Number(activeSawConfig.weights?.rentCost ?? 0.3);
    const wComp = Number(activeSawConfig.weights?.competitorCount ?? 0.25);
    const wAccess = Number(activeSawConfig.weights?.accessibility ?? 0.2);
    const wMarket = Number(activeSawConfig.weights?.marketPotential ?? 0.25);
    const thresholdVal = Number(activeSawConfig.threshold ?? 65.0);

    const evaluated = parsed.map((item) => {
      // Normalisasi Cost: Min / Nilai
      const rRent = minRent / item.rentVal;
      // Normalisasi Cost: (Min + 1) / (Nilai + 1) untuk menangani nilai 0 kompetitor
      const rComp = (minComp + 1) / (item.compVal + 1);
      // Normalisasi Benefit: Nilai / Max
      const rAccess = item.accessVal / (maxAccess || 5);
      const rMarket = item.marketVal / (maxMarket || 5);

      const scoreVal =
        (rRent * wRent + rComp * wComp + rAccess * wAccess + rMarket * wMarket) *
        100;
      const finalScore = Math.round(scoreVal * 10) / 10;

      return {
        ...item,
        rRent: Math.round(rRent * 100) / 100,
        rComp: Math.round(rComp * 100) / 100,
        rAccess: Math.round(rAccess * 100) / 100,
        rMarket: Math.round(rMarket * 100) / 100,
        score: finalScore,
        isFeasible: finalScore >= thresholdVal,
      };
    });

    const sorted = [...evaluated].sort((a, b) => b.score - a.score);
    const ranksMap = {};
    sorted.forEach((item, index) => {
      ranksMap[item.id] = index + 1;
    });

    return evaluated.map((item) => ({
      ...item,
      rank: ranksMap[item.id],
      isWinner: ranksMap[item.id] === 1,
    }));
  };

  const multiSawResults = calculateMultiSaw();
  const winnerCandidate =
    multiSawResults.find((c) => c.isWinner) || multiSawResults[0];

  // Handler Perubahan Input Kandidat Komparasi
  const handleUpdateCandidate = (id, field, value) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = { ...c, [field]: value };
          if (field === "province") {
            const cities = JAVA_REGIONS[value] || [];
            updated.city = cities[0] || "";
            const density = getPopulationDensity(value, updated.city);
            updated.marketPotential = densityToMarketPotential(density.density, density.category);
          } else if (field === "city") {
            const density = getPopulationDensity(c.province, value);
            updated.marketPotential = densityToMarketPotential(density.density, density.category);
          }
          return updated;
        }
        return c;
      })
    );
  };

  // Tambah lokasi perbandingan (Maksimal 3 lokasi)
  const handleAddCandidate = () => {
    if (candidates.length >= 3) {
      alert("Maksimal perbandingan adalah 3 lokasi.");
      return;
    }
    const nextNum = candidates.length + 1;
    const density = getPopulationDensity(selectedProvince, selectedCity);
    const newCand = {
      id: Date.now(),
      name: `Lokasi ${nextNum}`,
      province: selectedProvince,
      city: selectedCity,
      district: "Kawasan Ruko Alternatif Baru",
      rentCost: "4000000",
      competitors: "3",
      accessibility: "3",
      marketPotential: densityToMarketPotential(density.density, density.category),
    };
    setCandidates((prev) => [...prev, newCand]);
  };

  // Hapus lokasi perbandingan (Minimal 2 lokasi)
  const handleRemoveCandidate = (id) => {
    if (candidates.length <= 2) {
      alert("Minimal perbandingan adalah 2 lokasi.");
      return;
    }
    setCandidates((prev) => prev.filter((c) => c.id !== id));
  };

  // Reset kandidat perbandingan ke default 3 lokasi
  const handleResetCandidates = () => {
    setCandidates([
      {
        id: 1,
        name: "Lokasi 1 (Pandanaran)",
        province: "Jawa Tengah",
        city: "Kota Semarang",
        district: "Kawasan Simpang Lima / Pandanaran",
        rentCost: "4500000",
        competitors: "3",
        accessibility: "4",
        marketPotential: "3",
      },
      {
        id: 2,
        name: "Lokasi 2 (Tembalang)",
        province: "Jawa Tengah",
        city: "Kota Semarang",
        district: "Area Kampus Undip Tembalang",
        rentCost: "3200000",
        competitors: "5",
        accessibility: "3",
        marketPotential: "4",
      },
      {
        id: 3,
        name: "Lokasi 3 (Jl. Pemuda)",
        province: "Jawa Tengah",
        city: "Kota Semarang",
        district: "Kawasan Bisnis Jl. Pemuda",
        rentCost: "5800000",
        competitors: "2",
        accessibility: "5",
        marketPotential: "4",
      },
    ]);
  };

  // Terapkan kandidat pemenang ke form analisis tunggal
  const handleApplyWinnerToSingle = (cand) => {
    setSelectedProvince(cand.province);
    setSelectedCity(cand.city);
    setDistrictOrArea(cand.district);
    setRentCost(cand.rentCost);
    setCompetitors(cand.competitors);
    setAccessibility(cand.accessibility);
    setMarketPotential(cand.marketPotential);
    setActiveSubView("single");
  };

  // Helper kirim 1 evaluasi lokasi ke backend API
  const postLocationToBackend = async (payload) => {
    const headers = getAuthHeaders();
    let response;
    try {
      response = await fetch("/api/location/analysis", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    } catch (_) {
      response = await fetch("http://localhost:5000/api/location/analysis", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    }
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.message || `Gagal menyimpan analisis lokasi (${response.status}).`);
    }
    return json.data;
  };

  // Simpan hasil komparasi ke Database via Backend API
  const handleSaveCompareToHistory = async () => {
    if (isCompareSaving) return;
    setIsCompareSaving(true);
    setNotification(null);

    try {
      // Simpan semua kandidat dari ranking terendah ke tertinggi agar yang tertinggi berada di paling atas (latest)
      const ordered = [...multiSawResults].sort((a, b) => b.rank - a.rank);
      for (const c of ordered) {
        const coords = PROVINCE_COORDS[c.province] || { lat: -6.9932, lng: 110.4203 };
        const cleanArea = (c.district || c.name || "Lokasi Alternatif").trim();
        await postLocationToBackend({
          candidateName: `[Komparasi #${c.rank}] ${c.name} - ${cleanArea}`.slice(0, 150),
          address: `${cleanArea}, ${c.city}, ${c.province}`.slice(0, 500),
          province: c.province,
          city: c.city,
          latitude: coords.lat,
          longitude: coords.lng,
          rentCost: Math.max(1, Number(c.rentCost) || 4500000),
          competitorCount: Math.max(0, parseInt(c.competitors, 10) || 0),
          accessibility: Math.min(5, Math.max(1, parseInt(c.accessibility, 10) || 3)),
          marketPotential: Math.min(5, Math.max(1, parseInt(c.marketPotential, 10) || 3)),
        });
      }

      setIsCompareSaved(true);
      setNotification({
        type: "success",
        message: `${multiSawResults.length} kandidat lokasi komparasi berhasil disimpan ke database!`,
      });
      await fetchLocationHistory(false);
      setTimeout(() => setIsCompareSaved(false), 3500);
    } catch (err) {
      setNotification({
        type: "error",
        message: err.message || "Gagal menyimpan hasil komparasi ke database.",
      });
    } finally {
      setIsCompareSaving(false);
    }
  };

  const handleUseSample = () => {
    setSelectedProvince("Jawa Tengah");
    setSelectedCity("Kota Semarang");
    setDistrictOrArea("Kawasan Simpang Lima / Pandanaran");
    setRentCost("4500000");
    setCompetitors("3");
    setAccessibility("4");
    setMarketPotential("3");
  };

  const handleReset = () => {
    setRentCost("4500000");
    setCompetitors("3");
    setAccessibility("4");
    setMarketPotential("3");
    setIsSaved(false);
    setNotification(null);
  };

  const handleSaveToHistory = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setNotification(null);

    try {
      const coords = PROVINCE_COORDS[selectedProvince] || { lat: -6.9932, lng: 110.4203 };
      const cleanArea = (districtOrArea || `Lokasi di ${selectedCity || "Semarang"}`).trim();
      const candidateName =
        cleanArea.length >= 2 ? cleanArea : `Area ${selectedCity || "Lokasi"}`;
      const address = `${cleanArea}, ${selectedCity || "Kota Semarang"}, ${selectedProvince || "Jawa Tengah"}`;

      await postLocationToBackend({
        candidateName: candidateName.slice(0, 150),
        address: address.length >= 5 ? address.slice(0, 500) : `${address} Indonesia`,
        province: selectedProvince,
        city: selectedCity,
        latitude: coords.lat,
        longitude: coords.lng,
        rentCost: Math.max(1, parseFloat(rentCost) || 4500000),
        competitorCount: Math.max(0, parseInt(competitors, 10) || 0),
        accessibility: Math.min(5, Math.max(1, parseInt(accessibility, 10) || 4)),
        marketPotential: Math.min(5, Math.max(1, parseInt(marketPotential, 10) || 3)),
      });

      setIsSaved(true);
      setNotification({
        type: "success",
        message: "Hasil evaluasi lokasi SAW berhasil disimpan ke database!",
      });
      await fetchLocationHistory(false);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err) {
      setNotification({
        type: "error",
        message: err.message || "Gagal menyimpan evaluasi lokasi ke database.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSavedLocation = async (id) => {
    try {
      const headers = getAuthHeaders();
      let res;
      try {
        res = await fetch(`/api/location/${id}`, { method: "DELETE", headers });
      } catch (_) {
        res = await fetch(`http://localhost:5000/api/location/${id}`, { method: "DELETE", headers });
      }
      if (res && res.ok) {
        setSavedHistory((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.warn("Gagal menghapus riwayat lokasi:", err);
    }
  };

  const handleLoadSavedLocation = (record) => {
    const det = record.details || {};
    if (det.province && JAVA_REGIONS[det.province]) {
      setSelectedProvince(det.province);
      if (det.city && JAVA_REGIONS[det.province].includes(det.city)) {
        setSelectedCity(det.city);
      }
    }
    if (record.district && record.district !== "Area Lokasi") {
      setDistrictOrArea(record.district);
    } else if (record.locationName) {
      setDistrictOrArea(record.locationName.replace(/^Area\s+/i, ""));
    }
    setRentCost(String(Math.round(Number(record.rentCost || 4500000))));
    setCompetitors(String(record.competitorCount ?? 3));
    setAccessibility(String(record.accessibility ?? 4));
    setMarketPotential(String(record.marketPotential ?? 3));
    setActiveSubView("single");
  };

  const menuItems = [
    { id: "beranda", label: "Beranda", icon: LayoutGrid },
    { id: "lokasi", label: "Kelayakan Lokasi", icon: MapPin },
    { id: "keuangan", label: "Risiko Keuangan", icon: TrendingUp },
    { id: "konsultasi", label: "Konsultasi AI", icon: Bot },
    { id: "riwayat", label: "Riwayat Analisis", icon: History },
    { id: "profil", label: "Profil Usaha", icon: Store },
  ];

  const handleMenuClick = (id) => {
    setActiveMenu(id);
    if (!onNavigate) return;
    if (id === "beranda") onNavigate("dashboard");
    if (id === "lokasi") onNavigate("location");
    if (id === "keuangan") onNavigate("finance");
    if (id === "konsultasi") onNavigate("ai");
    if (id === "riwayat") onNavigate("history");
    if (id === "profil") onNavigate("profile");
  };

  return (
    <div className="h-screen bg-[#f8fafd] flex flex-col font-sans text-slate-800 overflow-hidden">
      {/* 1. TOP NAVBAR */}
      <TopNavbar onNavigate={onNavigate} />

      {/* 2. BODY LAYOUT */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between hidden md:flex shrink-0 h-full overflow-hidden">
          <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleMenuClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? "bg-[#EEF4FF] text-[#0A2540] font-semibold shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    size={17}
                    className={isActive ? "text-[#0A2540]" : "text-slate-400"}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-100 shrink-0">
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut size={16} />
              <span>Keluar / Logout</span>
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Header & Sub-view Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Prediksi Kelayakan Lokasi Cabang
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  Penilaian kelayakan lokasi multi-kriteria berbasis zonasi wilayah Pulau Jawa
                  dan normalisasi 4 indikator empiris UMKM (Metode Simple Additive Weighting)
                </p>
              </div>

              {/* Toggle Mode: Analisis Tunggal vs Bandingkan Multi-Lokasi */}
              <div className="flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setActiveSubView("single")}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    activeSubView === "single"
                      ? "bg-white text-[#0A2540] shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <MapPin size={14} />
                  <span>Analisis Tunggal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubView("compare")}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    activeSubView === "compare"
                      ? "bg-[#0A2540] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <SlidersHorizontal size={14} />
                  <span>Bandingkan Lokasi</span>
                  <span
                    className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                      activeSubView === "compare"
                        ? "bg-blue-400/30 text-blue-100"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    Maks 3 Lokasi
                  </span>
                </button>
              </div>
            </div>

            {/* Banner Notifikasi Status Penyimpanan Database */}
            {notification && (
              <div
                className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 border shadow-xs ${
                  notification.type === "error"
                    ? "bg-red-50 border-red-200 text-red-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                <div className="flex items-center gap-2">
                  {notification.type === "error" ? (
                    <AlertTriangle size={16} className="text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  )}
                  <span>{notification.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotification(null)}
                  className="text-xs font-bold opacity-70 hover:opacity-100"
                >
                  Tutup
                </button>
              </div>
            )}

            {/* VIEW 1: ANALISIS LOKASI TUNGGAL */}
            {activeSubView === "single" ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fadeIn">
                {/* LEFT COLUMN: PARAMETER INPUT & ZONASI WILAYAH */}
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
                  {/* Section Header */}
                  <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-lg shrink-0 mt-0.5">
                      <MapPin size={18} />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900">
                        Zonasi Wilayah & Parameter Input
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        Pilih provinsi dan kota/kabupaten di Pulau Jawa untuk target ekspansi
                      </p>
                    </div>
                  </div>

                  {/* Sub-section 1: Pemilihan Wilayah (Pulau Jawa) */}
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Compass size={15} className="text-blue-600" />
                        <span>Wilayah Administratif (Pulau Jawa)</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleUseSample}
                        className="text-[11px] text-blue-700 hover:text-blue-800 font-semibold hover:underline"
                      >
                        Reset ke Sampel
                      </button>
                    </div>

                    {/* Pilihan Provinsi */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Provinsi (Pulau Jawa) <span className="text-red-500">*</span>
                      </label>
                      <div className="relative flex items-center bg-[#F1F4F9] rounded-lg border border-transparent focus-within:border-blue-500 focus-within:bg-white transition-all">
                        <div className="pl-3.5 pr-1 text-slate-400">
                          <Building2 size={16} />
                        </div>
                        <select
                          value={selectedProvince}
                          onChange={handleProvinceChange}
                          className="w-full bg-transparent py-2.5 px-2 text-xs sm:text-sm text-slate-800 outline-none cursor-pointer font-medium appearance-none pr-8"
                        >
                          {Object.keys(JAVA_REGIONS).map((prov) => (
                            <option key={prov} value={prov}>
                              {prov}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={16}
                          className="absolute right-3 text-slate-400 pointer-events-none"
                        />
                      </div>
                    </div>

                    {/* Pilihan Kota / Kabupaten (Dinamis berdasarkan Provinsi) */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Kota / Kabupaten <span className="text-red-500">*</span>
                      </label>
                      <div className="relative flex items-center bg-[#F1F4F9] rounded-lg border border-transparent focus-within:border-blue-500 focus-within:bg-white transition-all">
                        <div className="pl-3.5 pr-1 text-slate-400">
                          <MapPin size={16} />
                        </div>
                        <select
                          value={selectedCity}
                          onChange={handleCityChange}
                          className="w-full bg-transparent py-2.5 px-2 text-xs sm:text-sm text-slate-800 outline-none cursor-pointer font-medium appearance-none pr-8"
                        >
                          {(JAVA_REGIONS[selectedProvince] || []).map((city) => (
                            <option key={city} value={city}>
                              {city}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={16}
                          className="absolute right-3 text-slate-400 pointer-events-none"
                        />
                      </div>
                    </div>

                    {/* Kawasan Spesifik / Nama Jalan */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Kawasan Spesifik / Nama Jalan / Titik Gerai (Opsional)
                      </label>
                      <input
                        type="text"
                        value={districtOrArea}
                        onChange={(e) => setDistrictOrArea(e.target.value)}
                        placeholder="Contoh: Kawasan Simpang Lima / Ruko Pandanaran No. 12"
                        className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2.5 px-3.5 text-xs sm:text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400"
                      />
                    </div>

                    {/* Kartu Informasi Kepadatan Penduduk BPS Terintegrasi */}
                    <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-slate-50 border border-blue-200/80 rounded-xl p-3.5 shadow-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                            <Users size={16} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900">
                                Kepadatan Penduduk BPS:
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                  activeDensity.category === "Sangat Tinggi"
                                    ? "bg-purple-100 text-purple-700 border border-purple-200"
                                    : activeDensity.category === "Tinggi"
                                    ? "bg-blue-100 text-blue-700 border border-blue-200"
                                    : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                }`}
                              >
                                {activeDensity.category}
                              </span>
                              <span className="text-xs font-mono font-bold text-[#0A2540]">
                                {activeDensity.density.toLocaleString("id-ID")} {activeDensity.unit}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                              {activeDensity.isEstimated
                                ? `Estimasi data spasial untuk ${selectedCity}. Nilai potensi pasar diselaraskan ke skala ${densityToMarketPotential(activeDensity.density, activeDensity.category)}/5.`
                                : `Data kependudukan terintegrasi dari BPS untuk ${selectedCity}. Kriteria potensi pasar SAW diselaraskan ke skala ${densityToMarketPotential(activeDensity.density, activeDensity.category)} (${activeDensity.category === "Sangat Tinggi" ? "Sangat Ramai" : activeDensity.category === "Tinggi" ? "Ramai" : "Sedang"}).`}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setMarketPotential(
                              densityToMarketPotential(
                                activeDensity.density,
                                activeDensity.category
                              )
                            )
                          }
                          className="shrink-0 text-[10px] font-bold text-blue-700 bg-white hover:bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 transition-colors shadow-2xs"
                          title="Sinkronkan ulang nilai kriteria Potensi Pasar ke standar BPS"
                        >
                          Sinkron BPS
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Sub-section 2: Parameter Kriteria SAW */}
                  <div className="pt-3 border-t border-slate-100 space-y-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <BarChart2 size={15} className="text-blue-600" />
                      <span>Parameter Kriteria Empiris SAW</span>
                    </div>

                    {/* Biaya Sewa */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Estimasi Biaya Sewa (Rp / Bulan)
                        </label>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Kriteria Biaya (Cost) - Bobot 30%
                        </span>
                      </div>
                      <input
                        type="number"
                        min="500000"
                        step="100000"
                        value={rentCost}
                        onChange={(e) => setRentCost(e.target.value)}
                        placeholder="4500000"
                        className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2.5 px-3.5 text-xs sm:text-sm text-slate-800 outline-none transition-all"
                      />
                      <div className="text-[11px] text-slate-400 mt-1">
                        Rp {parseInt(rentCost || 0, 10).toLocaleString("id-ID")} / bulan
                      </div>
                    </div>

                    {/* Jumlah Kompetitor Sejenis */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Jumlah Kompetitor Sejenis (Radius 1 km)
                        </label>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Kriteria Biaya (Cost) - Bobot 25%
                        </span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={competitors}
                        onChange={(e) => setCompetitors(e.target.value)}
                        className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2.5 px-3.5 text-xs sm:text-sm text-slate-800 outline-none transition-all"
                      />
                      <div className="text-[11px] text-slate-400 mt-1">
                        {competitors <= 1
                          ? "Persaingan Rendah (Sangat Menguntungkan)"
                          : competitors <= 3
                          ? "Persaingan Sedang"
                          : "Persaingan Ketat"}
                      </div>
                    </div>

                    {/* Aksesibilitas */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Tingkat Aksesibilitas & Parkir (1 - 5)
                        </label>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Kriteria Manfaat (Benefit) - Bobot 20%
                        </span>
                      </div>
                      <select
                        value={accessibility}
                        onChange={(e) => setAccessibility(e.target.value)}
                        className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2.5 px-3.5 text-xs sm:text-sm text-slate-800 outline-none transition-all cursor-pointer"
                      >
                        <option value="1">1 - Sangat Sulit (Gang Sempit, Tanpa Parkir)</option>
                        <option value="2">2 - Cukup Sulit (Jalan 1 Arah, Parkir Terbatas)</option>
                        <option value="3">3 - Sedang (Jalan 2 Arah Standar)</option>
                        <option value="4">4 - Baik (Jalan Lebar, Akses Motor & Mobil Mudah)</option>
                        <option value="5">5 - Sangat Baik (Jalan Protokol, Lahan Parkir Luas)</option>
                      </select>
                    </div>

                    {/* Potensi Pasar Terintegrasi Kepadatan Penduduk */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <label className="text-xs font-semibold text-slate-700">
                            Potensi Pasar & Keramaian (1 - 5)
                          </label>
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-[10px] font-bold px-1.5 py-0.2 rounded border border-blue-200">
                            <Users size={10} />
                            BPS: Skala {densityToMarketPotential(activeDensity.density, activeDensity.category)}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Kriteria Manfaat (Benefit) - Bobot 25%
                        </span>
                      </div>
                      <select
                        value={marketPotential}
                        onChange={(e) => setMarketPotential(e.target.value)}
                        className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2.5 px-3.5 text-xs sm:text-sm text-slate-800 outline-none transition-all cursor-pointer font-medium"
                      >
                        <option value="1">1 - Sangat Sepi (&lt; 500 jiwa/km² / Pemukiman Jarang)</option>
                        <option value="2">2 - Cukup Sepi (500 - 1.000 jiwa/km² / Aktivitas Terbatas)</option>
                        <option value="3">3 - Sedang (1.000 - 3.000 jiwa/km² / Perumahan & Perkantoran)</option>
                        <option value="4">4 - Ramai (3.000 - 10.000 jiwa/km² / Pusat Keramaian)</option>
                        <option value="5">5 - Sangat Ramai (&gt; 10.000 jiwa/km² / Pusat Metropolitan)</option>
                      </select>
                      <div className="text-[11px] text-slate-400 mt-1">
                        Terhubung basis data kepadatan BPS {selectedCity}:{" "}
                        <strong className="text-slate-700">{activeDensity.density.toLocaleString("id-ID")} {activeDensity.unit}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Reset Button */}
                  <div className="flex items-center justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                    >
                      <RotateCcw size={13} />
                      <span>Kembalikan Default</span>
                    </button>
                  </div>
                </div>

                {/* RIGHT COLUMN: PREDIKSI & SCORECARD SAW */}
                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-6">
                  {/* Status Ringkasan Hasil */}
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        HASIL EVALUASI SAW
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                        {districtOrArea || `Area ${selectedCity}`}
                      </h3>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {selectedCity}, {selectedProvince}
                      </div>
                    </div>

                    <div
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 ${
                        sawResult.isFeasible
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      <CheckCircle2 size={14} />
                      <span>{sawResult.isFeasible ? "LAYAK DIBUKA" : "TIDAK LAYAK"}</span>
                    </div>
                  </div>

                  {/* Indikator Skor Utama */}
                  <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Indeks Kelayakan Spasial (Skor SAW)
                      </div>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="text-3xl sm:text-4xl font-extrabold text-[#0A2540]">
                          {sawResult.score}
                        </span>
                        <span className="text-xs text-slate-400 font-bold">/ 100</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Ambang batas kelayakan sistem: &ge; {Number(activeSawConfig.threshold ?? 65.0).toFixed(1)}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-semibold text-slate-600">
                        Rekomendasi
                      </div>
                      <div className="text-xs font-bold text-[#0A2540] mt-0.5">
                        {sawResult.score >= 75
                          ? "Sangat Prioritas"
                          : sawResult.score >= Number(activeSawConfig.threshold ?? 65.0)
                          ? "Layak Dipertimbangkan"
                          : "Cari Alternatif Lain"}
                      </div>
                    </div>
                  </div>

                  {/* Uraian Normalisasi Matriks Keputusan */}
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-slate-800">
                      Rincian Normalisasi Matriks Keputusan (Rij):
                    </div>

                    {/* R1: Biaya Sewa */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="text-slate-600">
                          Biaya Sewa (Cost - {(Number(activeSawConfig.weights?.rentCost ?? 0.3) * 100).toFixed(0)}%)
                        </span>
                        <span className="text-[11px] font-medium text-slate-600">
                          {sawResult.r1.toFixed(2)} / 1.00
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#0A2540] h-full rounded-full transition-all duration-300"
                          style={{ width: `${sawResult.r1 * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* R2: Kompetitor */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="text-slate-600">
                          Kepadatan Kompetitor (Cost - {(Number(activeSawConfig.weights?.competitorCount ?? 0.25) * 100).toFixed(0)}%)
                        </span>
                        <span className="text-[11px] font-medium text-slate-600">
                          {sawResult.r2.toFixed(2)} / 1.00
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#0A2540] h-full rounded-full transition-all duration-300"
                          style={{ width: `${sawResult.r2 * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* R3: Aksesibilitas */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="text-slate-600">
                          Aksesibilitas & Parkir (Benefit - {(Number(activeSawConfig.weights?.accessibility ?? 0.2) * 100).toFixed(0)}%)
                        </span>
                        <span className="text-[11px] font-medium text-slate-600">
                          {sawResult.r3.toFixed(2)} / 1.00
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#0A2540] h-full rounded-full transition-all duration-300"
                          style={{ width: `${sawResult.r3 * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* R4: Potensi Pasar Terintegrasi Kepadatan Penduduk */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-700 font-semibold">
                            Potensi Pasar & Kepadatan Penduduk (Benefit - {(Number(activeSawConfig.weights?.marketPotential ?? 0.25) * 100).toFixed(0)}%)
                          </span>
                          <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-100">
                            {activeDensity.density.toLocaleString("id-ID")} {activeDensity.unit}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-slate-600 font-mono">
                          {sawResult.r4.toFixed(2)} / 1.00
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#0A2540] h-full rounded-full transition-all duration-300"
                          style={{ width: `${sawResult.r4 * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={handleSaveToHistory}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 bg-[#0A2540] hover:bg-[#071c33] disabled:opacity-60 active:scale-[0.99] text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-all"
                    >
                      {isSaving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <BookmarkPlus size={14} />
                      )}
                      <span>
                        {isSaving
                          ? "Menyimpan ke Database..."
                          : isSaved
                          ? "Tersimpan ke Database!"
                          : "Simpan ke Riwayat Analisis"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSubView("compare")}
                      className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>Bandingkan Lokasi Lain</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* VIEW 2: BANDINGKAN MULTI-LOKASI (MAKSIMAL 3 LOKASI - INPUT SAMA PERSIS SEPERTI MANUAL) */
              <div className="space-y-6 animate-fadeIn">
                {/* Top Control Bar */}
                <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg shrink-0">
                      <Scale size={20} />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-slate-900">
                        Bandingkan Calon Lokasi (Maksimal 3 Lokasi)
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        Isi form parameter calon ruko seperti memasukkan manual, lalu sistem akan membandingkan dan meranking menggunakan Metode SAW.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap self-end sm:self-auto">
                    {candidates.length < 3 ? (
                      <button
                        type="button"
                        onClick={handleAddCandidate}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-lg transition-all"
                      >
                        <Plus size={14} />
                        <span>Tambah Lokasi 3 (Maks 3)</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                        3 dari 3 Lokasi Aktif
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={handleResetCandidates}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                      title="Kembalikan ke data sampel awal"
                    >
                      <RotateCcw size={13} />
                      <span>Reset Sampel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSubView("single")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-200 hover:bg-slate-300 rounded-lg transition-colors"
                    >
                      <ArrowLeft size={13} />
                      <span>Kembali ke Analisis Tunggal</span>
                    </button>
                  </div>
                </div>

                {/* HIGHLIGHT REKOMENDASI TERBAIK (PERINGKAT 1 HASIL SAW) */}
                {winnerCandidate && (
                  <div className="bg-gradient-to-r from-[#0A2540] via-[#0d3154] to-[#133E68] text-white rounded-xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-amber-400 text-slate-900 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                          <Trophy size={11} />
                          REKOMENDASI TERBAIK (PERINGKAT 1)
                        </span>
                        <span className="text-xs text-blue-200 font-mono font-bold">
                          Skor SAW: {winnerCandidate.score} / 100
                        </span>
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded border border-emerald-400/30">
                          {winnerCandidate.isFeasible ? "LAYAK DIBUKA" : "TIDAK LAYAK"}
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-extrabold text-white">
                        {winnerCandidate.name} ({winnerCandidate.district})
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                        Berdasarkan perbandingan matriks normalisasi SAW dari {candidates.length} calon ruko, lokasi ini menempati urutan pertama dengan kombinasi sewa Rp {Number(winnerCandidate.rentCost).toLocaleString("id-ID")} dan potensi pasar {winnerCandidate.city}.
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApplyWinnerToSingle(winnerCandidate)}
                        className="inline-flex items-center gap-1.5 bg-white text-[#0A2540] hover:bg-slate-100 text-xs font-bold px-4 py-2.5 rounded-lg shadow-sm transition-all"
                      >
                        <Check size={14} className="text-emerald-600 font-black" />
                        <span>Terapkan ke Form Utama</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* FORM INPUT MANUAL UNTUK MASING-MASING LOKASI (MAKSIMAL 3 LOKASI) */}
                <div
                  className={`grid grid-cols-1 ${
                    candidates.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3"
                  } gap-5`}
                >
                  {candidates.map((cand, idx) => {
                    const result =
                      multiSawResults.find((r) => r.id === cand.id) || {};
                    const isRank1 = result.rank === 1;

                    return (
                      <div
                        key={cand.id}
                        className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 flex flex-col justify-between transition-all ${
                          isRank1
                            ? "border-amber-400 ring-2 ring-amber-400/20"
                            : "border-slate-200/80"
                        }`}
                      >
                        <div>
                          {/* Header Kartu Lokasi */}
                          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                                  isRank1
                                    ? "bg-amber-400 text-slate-900"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                #{result.rank || idx + 1}
                              </span>
                              <div>
                                <input
                                  type="text"
                                  value={cand.name}
                                  onChange={(e) =>
                                    handleUpdateCandidate(
                                      cand.id,
                                      "name",
                                      e.target.value
                                    )
                                  }
                                  className="text-xs font-bold text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:border-blue-500 outline-none max-w-[160px]"
                                  title="Klik untuk mengubah nama label lokasi"
                                />
                                <div className="text-[10px] text-slate-400">
                                  {isRank1
                                    ? "🏆 Pilihan Paling Optimal"
                                    : `Peringkat #${result.rank}`}
                                </div>
                              </div>
                            </div>

                            {/* Tombol Hapus jika lebih dari 2 lokasi */}
                            {candidates.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCandidate(cand.id)}
                                className="text-slate-400 hover:text-red-600 p-1 rounded-md hover:bg-red-50 transition-colors"
                                title="Hapus lokasi ini dari perbandingan"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>

                          {/* 1. Pemilihan Wilayah (Sama seperti manual) */}
                          <div className="space-y-3 pt-3">
                            <div className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <Compass size={13} className="text-blue-600" />
                              <span>Wilayah Administratif</span>
                            </div>

                            {/* Provinsi */}
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Provinsi <span className="text-red-500">*</span>
                              </label>
                              <div className="relative flex items-center bg-[#F1F4F9] rounded-lg border border-transparent focus-within:border-blue-500 focus-within:bg-white transition-all">
                                <div className="pl-3 pr-1 text-slate-400">
                                  <Building2 size={14} />
                                </div>
                                <select
                                  value={cand.province}
                                  onChange={(e) =>
                                    handleUpdateCandidate(
                                      cand.id,
                                      "province",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-transparent py-2 px-2 text-xs text-slate-800 outline-none cursor-pointer font-medium appearance-none pr-7"
                                >
                                  {Object.keys(JAVA_REGIONS).map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  size={14}
                                  className="absolute right-2.5 text-slate-400 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Kota / Kabupaten */}
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Kota / Kabupaten <span className="text-red-500">*</span>
                              </label>
                              <div className="relative flex items-center bg-[#F1F4F9] rounded-lg border border-transparent focus-within:border-blue-500 focus-within:bg-white transition-all">
                                <div className="pl-3 pr-1 text-slate-400">
                                  <MapPin size={14} />
                                </div>
                                <select
                                  value={cand.city}
                                  onChange={(e) =>
                                    handleUpdateCandidate(
                                      cand.id,
                                      "city",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-transparent py-2 px-2 text-xs text-slate-800 outline-none cursor-pointer font-medium appearance-none pr-7 truncate"
                                >
                                  {(JAVA_REGIONS[cand.province] || []).map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  size={14}
                                  className="absolute right-2.5 text-slate-400 pointer-events-none"
                                />
                              </div>

                              {/* Kepadatan Penduduk BPS untuk Kandidat ini */}
                              {(() => {
                                const cDensity = getPopulationDensity(cand.province, cand.city);
                                return (
                                  <div className="bg-gradient-to-r from-blue-50/90 to-indigo-50/70 border border-blue-200/70 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[10px] mt-1.5 shadow-2xs">
                                    <div className="flex items-center gap-1.5 text-slate-700 truncate">
                                      <Users size={12} className="text-blue-600 shrink-0" />
                                      <span className="truncate">Kepadatan:</span>
                                      <strong className="text-slate-900 font-mono">
                                        {cDensity.density.toLocaleString("id-ID")} {cDensity.unit}
                                      </strong>
                                    </div>
                                    <span
                                      className={`shrink-0 font-extrabold text-[9px] px-1.5 py-0.2 rounded ${
                                        cDensity.category === "Sangat Tinggi"
                                          ? "bg-purple-100 text-purple-700 border border-purple-200"
                                          : cDensity.category === "Tinggi"
                                          ? "bg-blue-100 text-blue-700 border border-blue-200"
                                          : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                      }`}
                                    >
                                      {cDensity.category}
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Kawasan Spesifik */}
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Kawasan / Titik Gerai
                              </label>
                              <input
                                type="text"
                                value={cand.district}
                                onChange={(e) =>
                                  handleUpdateCandidate(
                                    cand.id,
                                    "district",
                                    e.target.value
                                  )
                                }
                                placeholder="Contoh: Ruko Pandanaran No. 12"
                                className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2 px-3 text-xs text-slate-800 outline-none transition-all placeholder:text-slate-400"
                              />
                            </div>
                          </div>

                          {/* 2. Parameter Kriteria Empiris SAW (Sama persis dengan input manual) */}
                          <div className="space-y-3 pt-3 border-t border-slate-100 mt-3">
                            <div className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <BarChart2 size={13} className="text-blue-600" />
                              <span>Parameter Kriteria SAW</span>
                            </div>

                            {/* Estimasi Biaya Sewa */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-semibold text-slate-700">
                                  Biaya Sewa (Rp / Bulan)
                                </label>
                                <span className="text-[10px] text-slate-400">
                                  Cost • 30%
                                </span>
                              </div>
                              <input
                                type="number"
                                min="500000"
                                step="100000"
                                value={cand.rentCost}
                                onChange={(e) =>
                                  handleUpdateCandidate(
                                    cand.id,
                                    "rentCost",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2 px-3 text-xs text-slate-800 font-semibold outline-none transition-all"
                              />
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Rp {Number(cand.rentCost || 0).toLocaleString("id-ID")} / bulan
                              </div>
                            </div>

                            {/* Jumlah Kompetitor Sejenis */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-semibold text-slate-700">
                                  Kompetitor Radius 1 km
                                </label>
                                <span className="text-[10px] text-slate-400">
                                  Cost • 25%
                                </span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                max="20"
                                value={cand.competitors}
                                onChange={(e) =>
                                  handleUpdateCandidate(
                                    cand.id,
                                    "competitors",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2 px-3 text-xs text-slate-800 outline-none transition-all"
                              />
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {Number(cand.competitors) <= 1
                                  ? "Persaingan Rendah (Sangat Baik)"
                                  : Number(cand.competitors) <= 3
                                  ? "Persaingan Sedang"
                                  : "Persaingan Ketat"}
                              </div>
                            </div>

                            {/* Tingkat Aksesibilitas & Parkir */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-semibold text-slate-700">
                                  Aksesibilitas & Parkir (1 - 5)
                                </label>
                                <span className="text-[10px] text-slate-400">
                                  Benefit • 20%
                                </span>
                              </div>
                              <select
                                value={cand.accessibility}
                                onChange={(e) =>
                                  handleUpdateCandidate(
                                    cand.id,
                                    "accessibility",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2 px-3 text-xs text-slate-800 outline-none transition-all cursor-pointer"
                              >
                                <option value="1">1 - Sangat Sulit (Gang Sempit, Tanpa Parkir)</option>
                                <option value="2">2 - Cukup Sulit (Jalan 1 Arah, Parkir Terbatas)</option>
                                <option value="3">3 - Sedang (Jalan 2 Arah Standar)</option>
                                <option value="4">4 - Baik (Jalan Lebar, Akses Motor & Mobil Mudah)</option>
                                <option value="5">5 - Sangat Baik (Jalan Protokol, Lahan Parkir Luas)</option>
                              </select>
                            </div>

                            {/* Potensi Pasar & Keramaian Terintegrasi Kepadatan BPS */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-1">
                                  <label className="text-[11px] font-semibold text-slate-700">
                                    Potensi Pasar (1 - 5)
                                  </label>
                                  <span className="text-[9px] font-bold text-blue-700 bg-blue-50 px-1 py-0.2 rounded border border-blue-100">
                                    BPS: Skala {densityToMarketPotential(getPopulationDensity(cand.province, cand.city).density, getPopulationDensity(cand.province, cand.city).category)}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400">
                                  Benefit • 25%
                                </span>
                              </div>
                              <select
                                value={cand.marketPotential}
                                onChange={(e) =>
                                  handleUpdateCandidate(
                                    cand.id,
                                    "marketPotential",
                                    e.target.value
                                  )
                                }
                                className="w-full bg-[#F1F4F9] border border-transparent focus:border-blue-500 focus:bg-white rounded-lg py-2 px-3 text-xs text-slate-800 outline-none transition-all cursor-pointer font-medium"
                              >
                                <option value="1">1 - Sangat Sepi (&lt; 500)</option>
                                <option value="2">2 - Cukup Sepi (500 - 1.000)</option>
                                <option value="3">3 - Sedang (1.000 - 3.000)</option>
                                <option value="4">4 - Ramai (3.000 - 10.000)</option>
                                <option value="5">5 - Sangat Ramai (&gt; 10.000)</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* Card Score Footer */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              SKOR PREFERENSI SAW
                            </div>
                            <div className="text-xl font-extrabold text-[#0A2540]">
                              {result.score}{" "}
                              <span className="text-xs text-slate-400 font-normal">/ 100</span>
                            </div>
                          </div>

                          <div className="text-right">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                                result.isFeasible
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                              }`}
                            >
                              {result.isFeasible ? "LAYAK" : "TIDAK LAYAK"}
                            </span>
                            <div className="text-[10px] text-slate-400 font-bold mt-1">
                              Peringkat #{result.rank}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* MATRIKS KOMPARASI NORMALISASI SAW (BERDAMPINGAN) */}
                <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                    <div className="flex items-center gap-2">
                      <BarChart2 size={16} className="text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Matriks Komparasi Normalisasi SAW Terperinci (Maksimal 3 Lokasi)
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveCompareToHistory}
                      disabled={isCompareSaving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0A2540] hover:bg-[#071c33] disabled:opacity-60 active:scale-[0.99] rounded-lg shadow-sm transition-all self-start sm:self-auto"
                    >
                      {isCompareSaving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <BookmarkPlus size={14} />
                      )}
                      <span>
                        {isCompareSaving
                          ? "Menyimpan ke Database..."
                          : isCompareSaved
                          ? "Tersimpan ke Database!"
                          : "Simpan Komparasi ke Riwayat Analisis"}
                      </span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                          <th className="py-2.5 px-3">INDIKATOR & BOBOT</th>
                          {multiSawResults.map((c) => (
                            <th key={c.id} className="py-2.5 px-4 text-center">
                              <span className="font-bold text-slate-800">
                                {c.name}
                              </span>
                              <div className="text-[10px] text-slate-400 font-normal">
                                {c.district}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        <tr>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            Peringkat Kelayakan
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center">
                              <span
                                className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded text-xs ${
                                  c.rank === 1
                                    ? "bg-amber-100 text-amber-800 font-black border border-amber-300"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {c.rank === 1 ? "🥇 Juara 1" : `#${c.rank}`}
                              </span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            Skor Akhir SAW (Vi)
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center">
                              <span className="text-base font-extrabold text-[#0A2540]">
                                {c.score}
                              </span>
                              <span className="text-[10px] text-slate-400"> / 100</span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            Status Kelayakan
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  c.isFeasible
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-red-50 text-red-700 border border-red-200"
                                }`}
                              >
                                {c.isFeasible ? "LAYAK" : "TIDAK LAYAK"}
                              </span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3">
                            Biaya Sewa (Cost - 30%)
                            <div className="text-[10px] text-slate-400 font-normal">
                              Normalisasi: Min(Sewa) / Sewa
                            </div>
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center font-mono">
                              <div>Rp {Number(c.rentCost).toLocaleString("id-ID")}</div>
                              <div className="text-[10px] text-blue-700 font-bold">
                                Nilai R: {c.rRent.toFixed(2)}
                              </div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3">
                            Kompetitor Sejenis (Cost - 25%)
                            <div className="text-[10px] text-slate-400 font-normal">
                              Normalisasi: Min(Comp) / Comp
                            </div>
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center font-mono">
                              <div>{c.competitors} Toko</div>
                              <div className="text-[10px] text-blue-700 font-bold">
                                Nilai R: {c.rComp.toFixed(2)}
                              </div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3">
                            Aksesibilitas & Parkir (Benefit - 20%)
                            <div className="text-[10px] text-slate-400 font-normal">
                              Normalisasi: Access / Max(Access)
                            </div>
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center font-mono">
                              <div>{c.accessibility} / 5</div>
                              <div className="text-[10px] text-blue-700 font-bold">
                                Nilai R: {c.rAccess.toFixed(2)}
                              </div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3">
                            Potensi Pasar (Benefit - 25%)
                            <div className="text-[10px] text-slate-400 font-normal">
                              Normalisasi: Market / Max(Market)
                            </div>
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center font-mono">
                              <div>{c.marketPotential} / 5</div>
                              <div className="text-[10px] text-blue-700 font-bold">
                                Nilai R: {c.rMarket.toFixed(2)}
                              </div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            Aksi
                          </td>
                          {multiSawResults.map((c) => (
                            <td key={c.id} className="py-2.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleApplyWinnerToSingle(c)}
                                className="text-xs font-bold text-blue-700 hover:text-blue-900 hover:underline"
                              >
                                Terapkan ke Form Utama &rarr;
                              </button>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* RIWAYAT EVALUASI LOKASI TERSIMPAN DI DATABASE */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-slate-100 text-[#0A2540] rounded-lg">
                    <Database size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Riwayat Evaluasi Lokasi Tersimpan
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Data lokasi riil akun Anda dari database ({savedHistory.length} entri terbaru)
                    </p>
                  </div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate("history")}
                    className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 hover:underline self-start sm:self-auto"
                  >
                    <span>Lihat Semua di Riwayat</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>

              {isLoadingHistory ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-4">
                  <Loader2 size={15} className="animate-spin text-blue-600" />
                  <span>Memuat riwayat analisis lokasi dari database...</span>
                </div>
              ) : savedHistory.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                  Belum ada riwayat analisis lokasi yang tersimpan di database untuk akun ini. Klik{" "}
                  <span className="font-semibold text-slate-700">Simpan ke Riwayat Analisis</span>{" "}
                  untuk menyimpan evaluasi lokasi pertama Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {savedHistory.slice(0, 6).map((item) => {
                    const isFeasible = item.category === "LAYAK";
                    const scoreNum = Number(item.score || 0);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl border border-slate-200/80 hover:border-blue-200 bg-slate-50/40 flex items-start justify-between gap-3 transition-all"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {item.locationName}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                isFeasible
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                              }`}
                            >
                              {isFeasible ? "LAYAK" : "TIDAK LAYAK"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.details?.city
                              ? `${item.details.city}, ${item.details.province || ""}`
                              : item.district}{" "}
                            • Skor SAW:{" "}
                            <span className="font-bold text-[#0A2540]">
                              {scoreNum.toFixed(1)}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Sewa Rp {Number(item.rentCost || 0).toLocaleString("id-ID")} •{" "}
                            {item.competitorCount} Kompetitor • Terkuat: {item.strongestFactor}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadSavedLocation(item)}
                            className="px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                            title="Muat parameter ke kalkulator"
                          >
                            Muat
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedLocation(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Hapus riwayat ini"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

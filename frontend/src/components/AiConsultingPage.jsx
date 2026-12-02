import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import TopNavbar from "./TopNavbar";
import { SkeletonChatList } from "./Skeleton";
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
  Sparkles,
  Paperclip,
  Send,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  FileText,
  AlertTriangle,
  Target,
  CheckCircle2,
  Loader2,
  Trash2,
  X,
  FileSpreadsheet,
} from "lucide-react";

const DEFAULT_AI_MESSAGES = [];

/**
 * Parser cerdas di sisi klien untuk mengekstrak struktur JSON kartu UI (intro, priorities, actionPlan)
 * Tahan terhadap blok ```json, unescaped double quotes di dalam string, literal newline, dan trailing comma
 */
function parseStructuredContent(rawText) {
  if (!rawText || typeof rawText !== "string") return null;

  let jsonString = rawText.trim();
  const jsonBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/;
  const match = jsonString.match(jsonBlockRegex);
  if (match && match[1]) {
    jsonString = match[1].trim();
  } else {
    const openFence = jsonString.indexOf("```json");
    if (openFence !== -1) {
      jsonString = jsonString.slice(openFence + 7).trim();
    }
    const firstBrace = jsonString.indexOf("{");
    const lastBrace = jsonString.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      jsonString = jsonString.slice(firstBrace, lastBrace + 1);
    } else {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonString);
    if (parsed.intro || parsed.priorities || parsed.actionPlan) return parsed;
    return null;
  } catch (_) {
    try {
      let repaired = "";
      let inString = false;
      let escaped = false;
      for (let i = 0; i < jsonString.length; i++) {
        const ch = jsonString[i];
        if (escaped) {
          repaired += ch;
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          repaired += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          if (!inString) {
            inString = true;
            repaired += ch;
          } else {
            let j = i + 1;
            while (j < jsonString.length && /\s/.test(jsonString[j])) j++;
            const nextCh = jsonString[j];
            if (
              nextCh === "," ||
              nextCh === "}" ||
              nextCh === "]" ||
              nextCh === ":" ||
              j >= jsonString.length
            ) {
              inString = false;
              repaired += ch;
            } else {
              repaired += "'";
            }
          }
          continue;
        }
        if (inString && (ch === "\n" || ch === "\r")) {
          if (ch === "\n") repaired += "\\n";
          continue;
        }
        repaired += ch;
      }
      const cleaned = repaired.replace(/,\s*([\]}])/g, "$1");
      const parsed = JSON.parse(cleaned);
      if (parsed.intro || parsed.priorities || parsed.actionPlan) return parsed;
    } catch (__) {}
    return null;
  }
}

const MARKDOWN_COMPONENTS = {
  h1: ({ children }) => (
    <h2 className="font-extrabold text-[#0A2540] text-base sm:text-lg mt-3 mb-1.5">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h3 className="font-bold text-[#0A2540] text-sm sm:text-base mt-2.5 mb-1">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="font-bold text-[#0A2540] text-xs sm:text-sm mt-2 mb-1">
      {children}
    </h4>
  ),
  h4: ({ children }) => (
    <h5 className="font-semibold text-slate-900 text-xs sm:text-sm mt-1.5 mb-0.5">
      {children}
    </h5>
  ),
  p: ({ children }) => <p className="leading-relaxed">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-bold text-slate-900">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-slate-800">{children}</em>,
  del: ({ children }) => (
    <del className="line-through text-slate-400">{children}</del>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1 my-1.5 marker:text-blue-600">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1 my-1.5 marker:font-bold marker:text-blue-700">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-3 border-blue-500 bg-blue-50/50 pl-3 py-1.5 my-2 rounded-r-lg text-slate-700 italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-slate-200" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-600 underline hover:text-blue-800 font-medium"
    >
      {children}
    </a>
  ),
  code: ({ inline, className, children }) => {
    const isBlock = !inline && (className?.includes("language-") || String(children).includes("\n"));
    if (isBlock) {
      return (
        <pre className="bg-slate-900 text-slate-100 rounded-xl p-3 my-2 overflow-x-auto text-[11px] sm:text-xs font-mono leading-relaxed">
          <code>{children}</code>
        </pre>
      );
    }
    return (
      <code className="bg-slate-100 text-blue-700 px-1.5 py-0.5 rounded text-[11px] font-mono border border-slate-200/60">
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#0A2540] text-white text-[11px] uppercase tracking-wider">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-slate-100 bg-white">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="hover:bg-slate-50/70 transition-colors">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="py-2 px-3 font-bold whitespace-nowrap">{children}</th>
  ),
  td: ({ children }) => (
    <td className="py-2 px-3 text-slate-700 align-top">{children}</td>
  ),
};

/**
 * Renderer Markdown Lengkap (GFM: Tabel, List Bersarang, Code Block, Blockquote, Heading, Bold/Italic)
 */
function FormattedText({ text, inline = false }) {
  if (!text) return null;
  const content = String(text);

  if (inline) {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          ...MARKDOWN_COMPONENTS,
          p: ({ children }) => <span>{children}</span>,
        }}
      >
        {content}
      </ReactMarkdown>
    );
  }

  return (
    <div className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default function AiConsultingPage({ onLogout, onNavigate }) {
  const [activeMenu, setActiveMenu] = useState("konsultasi");
  const [ragContextEnabled, setRagContextEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem("nexum_rag_enabled");
      if (saved !== null) return saved === "true";
    } catch (_) {}
    return true;
  });

  const handleToggleRag = () => {
    setRagContextEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("nexum_rag_enabled", String(next));
      } catch (_) {}
      return next;
    });
  };
  const [inputMessage, setInputMessage] = useState("");
  const [attachedFile, setAttachedFile] = useState(null); // { name, size, type, content, isParsed }
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // Daftar riwayat pesan chat dengan persistensi localStorage (aman saat refresh browser)
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("nexum_ai_chat_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Bersihkan pesan default lama jika tersimpan di localStorage browser
          const cleaned = parsed.filter(
            (m) =>
              !(
                m.sender === "user" &&
                m.text?.includes("prioritas perbaikan usaha saya berdasarkan data keuangan")
              ) &&
              !(
                m.sender === "ai" &&
                m.intro?.includes("Berdasarkan sintesis data laporan laba rugi September")
              )
          );
          if (cleaned.length > 0) return cleaned;
        }
      }
    } catch (e) {
      console.warn("Gagal membaca riwayat chat dari storage:", e);
    }
    return DEFAULT_AI_MESSAGES;
  });

  // Ambil riwayat chat nyata dari backend saat pertama kali halaman dimuat
  useEffect(() => {
    const fetchHistoryFromBackend = async () => {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token") ||
        localStorage.getItem("nexum_token") ||
        "";
      const headers = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      try {
        let response = await fetch("/api/ai/history?limit=50&requestType=CHAT", { headers }).catch(() => null);
        if (!response || !response.ok) {
          response = await fetch("http://localhost:5000/api/ai/history?limit=50&requestType=CHAT", { headers }).catch(() => null);
        }

        if (response && response.ok) {
          const resJson = await response.json();
          const dbMessages = resJson.data?.messages || [];
          if (Array.isArray(dbMessages) && dbMessages.length > 0) {
            const mapped = dbMessages.map((msg) => {
              if (msg.role === "USER") {
                return {
                  id: msg.id,
                  sender: "user",
                  name: "Anda",
                  time: new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  text: msg.content,
                };
              }
              // Assistant
              let structured = msg.structured;
              if (!structured && msg.content) {
                structured = parseStructuredContent(msg.content);
              }

              const hasStructured = Boolean(
                structured &&
                  (structured.intro || structured.priorities || structured.actionPlan)
              );

              return {
                id: msg.id,
                sender: "ai",
                name: "Asisten Konsultasi Bisnis NEXUM",
                version: "AI-Online",
                time:
                  new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }) + " WIB",
                intro:
                  structured?.intro ||
                  (hasStructured
                    ? "Berikut analisis rekomendasi terkonteks untuk usaha Anda:"
                    : ""),
                priorities: structured?.priorities || null,
                actionPlan: structured?.actionPlan || null,
                rawText: !hasStructured ? msg.content : "",
                sources:
                  structured?.sources && structured.sources.length > 0
                    ? structured.sources
                    : msg.sources || [],
              };
            });
            setMessages(mapped);
          }
        }
      } catch (err) {
        console.warn("Gagal memuat history chat dari backend:", err);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    fetchHistoryFromBackend();
  }, []);

  // Simpan riwayat chat ke localStorage setiap kali ada pesan baru
  useEffect(() => {
    try {
      if (messages && messages.length > 0) {
        localStorage.setItem("nexum_ai_chat_history", JSON.stringify(messages));
      } else {
        localStorage.removeItem("nexum_ai_chat_history");
      }
    } catch (e) {
      console.warn("Gagal menyimpan riwayat chat ke storage:", e);
    }
  }, [messages]);

  const handleResetChat = () => {
    if (
      window.confirm(
        "Apakah Anda yakin ingin membersihkan riwayat percakapan konsultasi AI ini?"
      )
    ) {
      try {
        const token =
          localStorage.getItem("token") ||
          sessionStorage.getItem("token") ||
          localStorage.getItem("nexum_token") ||
          "";
        const headers = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        localStorage.removeItem("nexum_ai_chat_history");
        sessionStorage.removeItem("nexum_ai_chat_history");
        fetch("/api/ai/history?requestType=CHAT", { method: "DELETE", headers }).catch(() => {
          fetch("http://localhost:5000/api/ai/history?requestType=CHAT", { method: "DELETE", headers }).catch(() => null);
        });
      } catch (_) {}
      setMessages([]);
    }
  };

  const quickPrompts = [
    {
      title: "Efisiensi Beban Sewa",
      sub: "Trik renegosiasi & skema bayar",
      icon: Store,
      prompt:
        "Bagaimana cara renegosiasi sewa ruko Pandanaran agar arus kas tidak defisit?",
    },
    {
      title: "Evaluasi Rasio Likuiditas",
      sub: "Ambang batas aman rasio lancar",
      icon: TrendingUp,
      prompt:
        "Berapa target Current Ratio yang aman sebelum saya boleh membuka cabang baru?",
    },
    {
      title: "Strategi Pricing Menu",
      sub: "Skema bundling & re-costing",
      icon: Target,
      prompt:
        "Berikan rekomendasi penyesuaian harga menu usaha saya untuk menutup defisit operasional.",
    },
    {
      title: "Mitigasi Kompetitor",
      sub: "Radius 500m area Pandanaran",
      icon: MapPin,
      prompt:
        "Bagaimana menghadapi 3 kompetitor F&B sejenis di sekitar ruko Pandanaran?",
    },
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Handler pemilihan berkas lampiran (.xlsx, .xls, .pdf, .txt, .csv, .json)
  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name;
    const ext = "." + fileName.split(".").pop().toLowerCase();
    const sizeKB = (file.size / 1024).toFixed(1);
    const sizeFormatted = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : `${sizeKB} KB`;

    setIsParsingFile(true);

    try {
      let extractedContent = "";

      if (ext === ".xlsx" || ext === ".xls" || ext === ".csv") {
        // Ekstraksi lembar Excel / CSV dengan library xlsx
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        
        // Buat representasi ringkas isi baris data (maks 40 baris pertama agar efisien)
        const sampleRows = rawJson.slice(0, 40);
        extractedContent = `[DATA DARI BERKAS EXCEL: ${fileName} (${sampleRows.length} baris)]\n` + 
          JSON.stringify(sampleRows, null, 2);
      } else if (ext === ".txt" || ext === ".json") {
        const text = await file.text();
        extractedContent = `[DATA TEKS: ${fileName}]\n` + text.slice(0, 4000);
      } else if (ext === ".pdf") {
        extractedContent = `[BERKAS DOKUMEN PDF: ${fileName} (${sizeFormatted})]\nCatatan: Berkas dokumen referensi telah dilampirkan oleh pengguna untuk konsultasi ini.`;
      } else {
        alert("Format berkas didukung: .xlsx, .xls, .csv, .pdf, .txt, .json");
        setIsParsingFile(false);
        e.target.value = "";
        return;
      }

      setAttachedFile({
        name: fileName,
        sizeFormatted,
        extension: ext,
        extractedContent,
        rawFile: file,
      });
    } catch (err) {
      console.error("Gagal membaca berkas lampiran:", err);
      alert("Gagal membaca isi berkas: " + err.message);
    } finally {
      setIsParsingFile(false);
      e.target.value = "";
    }
  };

  const handleRemoveAttachment = () => {
    setAttachedFile(null);
  };

  const handleSendMessage = async (textToSend) => {
    if (isLoading) return;
    const rawQuery = (textToSend || inputMessage).trim();
    if (!rawQuery && !attachedFile) return;

    // Jika pengguna hanya melampirkan berkas tanpa teks, berikan pengantar otomatis
    const query = rawQuery || (attachedFile ? `Tolong analisis dan berikan rekomendasi strategis berdasarkan berkas yang saya lampirkan: ${attachedFile.name}.` : "");

    const nowStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const currentAttachment = attachedFile;

    const userMsg = {
      id: Date.now(),
      sender: "user",
      name: "Siti Rahma",
      time: nowStr,
      text: query,
      attachment: currentAttachment ? {
        name: currentAttachment.name,
        size: currentAttachment.sizeFormatted,
        ext: currentAttachment.extension,
      } : null,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setAttachedFile(null); // Bersihkan attachment aktif setelah dikirim
    setIsLoading(true);

    // Siapkan pesan yang dikirim ke LLM (menggabungkan pertanyaan pengguna + data ekstrak lampiran berkas)
    let finalPrompt = query;
    if (currentAttachment && currentAttachment.extractedContent) {
      finalPrompt = `${query}\n\n--- LAMPIRAN BERKAS PENGGUNA (${currentAttachment.name}) ---\n${currentAttachment.extractedContent}\n--- AKHIR LAMPIRAN BERKAS ---`;
    }

    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token") ||
        "";
      const headers = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      let response;
      try {
        response = await fetch("/api/ai/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: finalPrompt,
            allowContext: ragContextEnabled,
            requestType: "CHAT",
          }),
        });
      } catch (proxyErr) {
        // Fallback langsung ke port 5000 jika vite dev proxy belum siap
        response = await fetch("http://localhost:5000/api/ai/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: finalPrompt,
            allowContext: ragContextEnabled,
            requestType: "CHAT",
          }),
        });
      }

      if (!response.ok) {
        throw new Error(`Server status ${response.status}`);
      }

      const resJson = await response.json();
      const data = resJson.data || {};

      let intro = "";
      let priorities = null;
      let actionPlan = null;
      let sources = data.sources || [];
      let rawText = "";

      if (data.structured && typeof data.structured === "object") {
        intro = data.structured.intro || data.structured.message || "";
        priorities = data.structured.priorities || null;
        actionPlan = data.structured.actionPlan || null;
        if (data.structured.sources && data.structured.sources.length) {
          sources = data.structured.sources;
        }
      } else if (typeof data.answer === "string") {
        const parsed = parseStructuredContent(data.answer);
        if (parsed) {
          intro = parsed.intro || "";
          priorities = parsed.priorities || null;
          actionPlan = parsed.actionPlan || null;
          if (parsed.sources) sources = parsed.sources;
        } else {
          rawText = data.answer;
        }
      }

      if (!intro && !rawText && typeof data.answer === "string") {
        rawText = data.answer;
      }

      const aiReply = {
        id: Date.now() + 1,
        sender: "ai",
        name: "Asisten Konsultasi Bisnis NEXUM",
        version: "AI-Online",
        time: nowStr + " WIB",
        intro:
          intro ||
          (priorities || actionPlan
            ? "Berikut analisis rekomendasi terkonteks untuk usaha Anda:"
            : ""),
        rawText: rawText || "",
        priorities,
        actionPlan,
        sources:
          sources && sources.length > 0
            ? sources
            : [
                {
                  name: "Profil_Usaha_Aktif.json",
                  note: "Konteks Sektor & Lokasi",
                },
                {
                  name: "SAK_EMKM_Pedoman.pdf",
                  note: "Standar Keuangan",
                },
              ],
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch (err) {
      console.error("AI send error:", err);
      const errorReply = {
        id: Date.now() + 1,
        sender: "ai",
        name: "Asisten Konsultasi Bisnis NEXUM",
        version: "Status-Offline",
        time: nowStr + " WIB",
        intro: "Mohon maaf, belum dapat terhubung ke server AI saat ini.",
        rawText: `Kendala teknis: ${err.message}. Pastikan server backend NEXUM (port 5000) sudah dijalankan ("npm run dev" di folder backend).`,
        priorities: null,
        actionPlan: null,
        sources: [],
        isError: true,
      };
      setMessages((prev) => [...prev, errorReply]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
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

        {/* MAIN CONSULTATION CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
          <div className="max-w-4xl mx-auto w-full space-y-5">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Konsultasi AI Strategi Usaha
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  Asisten berbasis Retrieval-Augmented Generation (RAG) yang
                  terhubung langsung dengan laporan keuangan SAK EMKM dan simulasi
                  lokasi SAW Anda
                </p>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600 bg-white border border-slate-200/90 hover:border-red-200 hover:bg-red-50/50 rounded-lg transition-colors shadow-xs self-start sm:self-auto shrink-0"
                  title="Bersihkan riwayat percakapan konsultasi"
                >
                  <Trash2 size={13} className="text-slate-400" />
                  <span>Hapus Riwayat Chat</span>
                </button>
              )}
            </div>

            {/* RAG Context Integration Bar */}
            <div
              onClick={handleToggleRag}
              className={`border rounded-xl p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all cursor-pointer select-none group ${
                ragContextEnabled
                  ? "bg-gradient-to-r from-blue-50/40 via-white to-white border-blue-200/90 hover:border-blue-300"
                  : "bg-slate-50/70 border-slate-200/90 hover:border-slate-300"
              }`}
              title="Klik di mana saja pada kotak ini untuk mengaktifkan/menonaktifkan integrasi data"
            >
              <div className="flex items-center gap-3">
                {/* Switch Button */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={ragContextEnabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleRag();
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 active:scale-95 ${
                    ragContextEnabled ? "bg-blue-600" : "bg-slate-300"
                  }`}
                  title={
                    ragContextEnabled
                      ? "Klik untuk menonaktifkan pembacaan data riwayat"
                      : "Klik untuk mengizinkan AI membaca data riwayat"
                  }
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      ragContextEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>

                <div>
                  <div className="text-xs font-semibold text-slate-800 leading-snug group-hover:text-blue-900 transition-colors">
                    Izinkan Asisten membaca ringkasan metrik finansial & lokasi terakhir Anda untuk rekomendasi relevan berbasis data
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {ragContextEnabled
                      ? "Data riwayat laba-rugi & kelayakan lokasi Anda disertakan secara aman ke prompt konsultasi AI."
                      : "AI menjawab secara umum tanpa mengakses arsip metrik keuangan dan kelayakan lokasi Anda."}
                  </div>
                </div>
              </div>

              {/* Status Badge Dinamis */}
              <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center pl-14 sm:pl-0">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      ragContextEnabled
                        ? "bg-emerald-500 animate-pulse"
                        : "bg-slate-400"
                    }`}
                  ></span>
                  <span
                    className={
                      ragContextEnabled ? "text-emerald-700" : "text-slate-500"
                    }
                  >
                    {ragContextEnabled ? "Konteks Terhubung" : "Konteks Terputus"}
                  </span>
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border transition-all ${
                    ragContextEnabled
                      ? "bg-blue-50 text-blue-700 border-blue-200/80 shadow-xs"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {ragContextEnabled ? "RAG Aktif" : "RAG Nonaktif"}
                </span>
              </div>
            </div>

            {/* Chat Messages Container */}
            <div className="space-y-5">
              {isLoadingHistory && messages.length === 0 && (
                <SkeletonChatList />
              )}

              {messages.length === 0 && !isLoading && !isLoadingHistory && (
                <div className="bg-white border border-dashed border-slate-200/90 rounded-2xl p-8 sm:p-10 text-center space-y-3 shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                    <Bot size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      Konsultasi Strategi Usaha Bersama Asisten AI NEXUM
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                      Ruang percakapan siap digunakan. Ketik kendala usaha Anda di kolom input bawah atau klik salah satu pertanyaan cepat yang tersedia untuk memulai konsultasi langsung dengan AI.
                    </p>
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                if (msg.sender === "user") {
                  return (
                    <div key={msg.id} className="flex flex-col items-end">
                      <div className="text-[11px] text-slate-400 mb-1">
                        {msg.name} {msg.time}
                      </div>

                      {/* Kartu lampiran berkas jika ada */}
                      {msg.attachment && (
                        <div className="mb-1.5 flex items-center gap-2 bg-indigo-50 border border-indigo-200/90 rounded-xl px-3 py-1.5 text-xs text-indigo-900 shadow-2xs">
                          {msg.attachment.ext?.includes("xls") || msg.attachment.ext?.includes("csv") ? (
                            <FileSpreadsheet size={14} className="text-emerald-600 shrink-0" />
                          ) : (
                            <FileText size={14} className="text-indigo-600 shrink-0" />
                          )}
                          <span className="font-semibold">{msg.attachment.name}</span>
                          <span className="text-[10px] text-indigo-500 font-mono">({msg.attachment.size})</span>
                        </div>
                      )}

                      <div className="bg-[#0A2540] text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-lg text-xs sm:text-sm font-medium shadow-sm leading-relaxed">
                        {msg.text}
                      </div>
                      <div className="text-[10px] text-blue-600 font-bold mt-1 flex items-center gap-1">
                        <Check size={12} />
                        <span>Terkirim & Teranalisis</span>
                      </div>
                    </div>
                  );
                }

                // AI Response Message
                return (
                  <div key={msg.id} className="space-y-2">
                    {/* Assistant Header */}
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                        <Bot size={14} />
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900">
                        {msg.name}
                      </span>
                      <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded">
                        {msg.version}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {msg.time}
                      </span>
                    </div>

                    {/* AI Bubble Card */}
                    <div
                      className={`bg-white border ${
                        msg.isError
                          ? "border-red-200 bg-red-50/20"
                          : "border-slate-200/80"
                      } rounded-2xl p-5 sm:p-6 shadow-sm space-y-4`}
                    >
                      {/* Sub-header & Action Buttons */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div
                          className={`flex items-center gap-1.5 text-xs font-semibold ${
                            msg.isError ? "text-red-700" : "text-blue-700"
                          }`}
                        >
                          {msg.isError ? (
                            <AlertTriangle size={14} className="text-red-600" />
                          ) : (
                            <CheckCircle2
                              size={14}
                              className="text-blue-600"
                            />
                          )}
                          <span>
                            {msg.isError
                              ? "Status Koneksi Asisten AI"
                              : "Disintesis dari Laporan Keuangan SAK EMKM & Model SAW"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-slate-400">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(msg.rawText || msg.intro || "")
                            }
                            className="p-1 hover:text-slate-700 rounded hover:bg-slate-50 transition-colors"
                            title="Salin tanggapan"
                          >
                            {isCopied ? (
                              <Check size={14} className="text-emerald-600" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFeedback("like")}
                            className={`p-1 hover:text-slate-700 rounded hover:bg-slate-50 transition-colors ${
                              feedback === "like" ? "text-blue-600" : ""
                            }`}
                            title="Bermanfaat"
                          >
                            <ThumbsUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setFeedback("dislike")}
                            className={`p-1 hover:text-slate-700 rounded hover:bg-slate-50 transition-colors ${
                              feedback === "dislike" ? "text-red-600" : ""
                            }`}
                            title="Kurang relevan"
                          >
                            <ThumbsDown size={14} />
                          </button>
                          <button
                            type="button"
                            className="p-1 hover:text-slate-700 rounded hover:bg-slate-50 transition-colors"
                            title="Dengarkan (Text to Speech)"
                          >
                            <Volume2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Respons Teks / Markdown Penuh (jika bukan berbentuk kartu terstruktur) */}
                      {!msg.priorities && !msg.actionPlan && (
                        <div className="pt-0.5">
                          <FormattedText text={msg.rawText || msg.intro || ""} />
                        </div>
                      )}

                      {/* Intro Ringkasan (jika memiliki kartu terstruktur) */}
                      {(msg.priorities || msg.actionPlan) && msg.intro && (
                        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                          <FormattedText text={msg.intro} />
                        </div>
                      )}

                      {/* Priorities Cards (Grid 2 cols) */}
                      {msg.priorities && msg.priorities.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                          {msg.priorities.map((item, pIdx) => {
                            const isDanger = item.type === "danger";
                            const isWarning = item.type === "warning";
                            return (
                              <div
                                key={item.id || pIdx}
                                className={`rounded-xl p-4 border transition-all ${
                                  isDanger
                                    ? "bg-red-50/20 border-red-200/90"
                                    : isWarning
                                    ? "bg-amber-50/20 border-amber-200/90"
                                    : "bg-blue-50/20 border-blue-200/90"
                                }`}
                              >
                                <div className="flex items-center justify-between mb-1.5">
                                  <span
                                    className={`text-[11px] font-bold ${
                                      isDanger
                                        ? "text-red-700"
                                        : isWarning
                                        ? "text-amber-800"
                                        : "text-blue-700"
                                    }`}
                                  >
                                    {item.tag || `Prioritas #${pIdx + 1}`}
                                  </span>
                                  {isDanger ? (
                                    <AlertTriangle
                                      size={14}
                                      className="text-red-600"
                                    />
                                  ) : isWarning ? (
                                    <AlertTriangle
                                      size={14}
                                      className="text-amber-600"
                                    />
                                  ) : (
                                    <TrendingUp
                                      size={14}
                                      className="text-blue-600"
                                    />
                                  )}
                                </div>
                                <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                                  <FormattedText text={item.title} inline />
                                </h4>
                                <div className="text-[11px] sm:text-xs text-slate-600 mt-1.5 leading-relaxed">
                                  <FormattedText text={item.desc} inline />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Target Aksi Cepat 60 Hari */}
                      {msg.actionPlan && (
                        <div className="bg-[#F0F7FF] border border-[#D0E2FF] rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
                          <Target
                            size={20}
                            className="text-blue-600 shrink-0 mt-0.5"
                          />
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#0A2540]">
                              <FormattedText text={msg.actionPlan.title || "Target Aksi Cepat 60 Hari"} inline />
                            </h4>
                            <div className="text-xs sm:text-sm text-[#1E3A8A] font-medium mt-1 leading-relaxed">
                              <FormattedText text={msg.actionPlan.desc} />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Grounding Sources */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="pt-2">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                            SUMBER RUJUKAN DATA (GROUNDING SOURCES):
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {msg.sources.map((src, idx) => (
                              <div
                                key={idx}
                                className="inline-flex items-center gap-1.5 bg-[#F4F7FB] border border-slate-200/90 rounded-lg py-1.5 px-3 text-xs text-slate-700"
                              >
                                <FileText size={13} className="text-blue-600" />
                                <span className="font-semibold text-slate-800">
                                  {src.name}
                                </span>
                                {src.note && (
                                  <span className="text-slate-400 font-normal">
                                    ({src.note})
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Disclaimer */}
                      <p className="text-[10px] text-slate-400 leading-relaxed italic pt-2 border-t border-slate-100">
                        * Jawaban AI bersifat rekomendasi analitis pendukung
                        keputusan dan bukan pengganti jasa akuntan publik,
                        konsultan pajak, atau pengacara bisnis berlisensi.
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Typing / Loading Indicator Bubble */}
              {isLoading && (
                <div className="space-y-2 animate-fadeIn">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs animate-pulse">
                      <Bot size={14} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      Asisten Konsultasi Bisnis NEXUM
                    </span>
                    <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
                      <Loader2 size={11} className="animate-spin text-blue-600" />
                      <span>Sedang menganalisis & merumuskan solusi...</span>
                    </span>
                  </div>

                  <div className="bg-white border border-blue-200/80 rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
                    <div className="flex gap-1.5 items-center px-1">
                      <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                      <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                      <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce"></span>
                    </div>
                    <span className="text-xs text-slate-600 font-medium">
                      Menghubungkan data SAK EMKM dan model kelayakan lokasi...
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts Section */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  PERTANYAAN CEPAT PELAKU UMKM RETAIL:
                </span>
                <span className="text-[10px] text-slate-400">
                  Klik untuk langsung bertanya
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {quickPrompts.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleSendMessage(item.prompt)}
                      className="bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-left transition-all hover:border-blue-400 group shadow-none hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center gap-2">
                        <div className="p-1 rounded bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                          <Icon size={13} />
                        </div>
                        <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 line-clamp-1">
                          {item.title}
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1 pl-6 line-clamp-1">
                        {item.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat Input Container */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-md sticky bottom-4">
              {/* Preview Berkas yang Sedang Dilampirkan */}
              {attachedFile && (
                <div className="mb-2.5 flex items-center justify-between bg-indigo-50/80 border border-indigo-200/90 rounded-xl px-3 py-2 text-xs text-indigo-950">
                  <div className="flex items-center gap-2 overflow-hidden">
                    {attachedFile.extension?.includes("xls") || attachedFile.extension?.includes("csv") ? (
                      <FileSpreadsheet size={16} className="text-emerald-600 shrink-0" />
                    ) : (
                      <FileText size={16} className="text-indigo-600 shrink-0" />
                    )}
                    <span className="font-semibold truncate max-w-xs">{attachedFile.name}</span>
                    <span className="text-[10px] text-indigo-500 font-mono shrink-0">({attachedFile.sizeFormatted})</span>
                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0">
                      Siap Dikirim
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemoveAttachment}
                    className="p-1 text-slate-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors"
                    title="Batal lampirkan berkas"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Status Sedang Membaca Berkas */}
              {isParsingFile && (
                <div className="mb-2 flex items-center gap-2 text-xs text-indigo-600 font-medium">
                  <Loader2 size={13} className="animate-spin" />
                  <span>Mengekstrak isi data berkas lampiran...</span>
                </div>
              )}

              <textarea
                rows={2}
                value={inputMessage}
                disabled={isLoading}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={
                  isLoading
                    ? "Sedang memproses tanggapan..."
                    : attachedFile
                    ? `Ketik pertanyaan spesifik terkait ${attachedFile.name} (atau langsung tekan Kirim)...`
                    : "Ketik kendala operasional cabang atau rencana ekspansi..."
                }
                className="w-full text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none resize-none bg-transparent disabled:opacity-60"
              />

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-1">
                <div className="flex items-center gap-3">
                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.pdf,.txt,.json"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  {/* Tombol Lampirkan Berkas Aktif */}
                  <button
                    type="button"
                    disabled={isParsingFile || isLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-indigo-700 py-1 px-2.5 rounded-lg hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
                    title="Pilih berkas pembukuan (.xlsx/.xls) atau dokumen referensi (.pdf/.txt)"
                  >
                    <Paperclip size={13} className="text-slate-500" />
                    <span className="font-medium">
                      {attachedFile ? "Ganti Berkas" : "Lampirkan (.xlsx / .pdf)"}
                    </span>
                  </button>

                  <span className="text-[10px] text-slate-400 hidden sm:inline-flex items-center gap-1">
                    <Sparkles size={11} className="text-amber-500" />
                    Konteks Ekstraksi AI Aktif
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isLoading || isParsingFile}
                  onClick={() => handleSendMessage()}
                  className="inline-flex items-center gap-1.5 bg-[#0A2540] hover:bg-[#071c33] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-sm transition-all"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Menganalisis...</span>
                    </>
                  ) : (
                    <>
                      <span>Kirim</span>
                      <Send size={12} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

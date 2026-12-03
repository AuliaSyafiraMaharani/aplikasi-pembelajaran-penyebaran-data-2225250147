
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import rateLimit from "express-rate-limit";

// Menentukan lokasi folder server
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Membaca API Key dari server/.env
const envPath = path.join(__dirname, ".env");
const envResult = dotenv.config({ path: envPath });

if (envResult.error) {
  console.error("Gagal membaca file server/.env:", envResult.error.message);
} else {
  console.log("File server/.env berhasil dibaca.");
}

// Import route setelah konfigurasi .env dibaca
const { default: chatRouter } = await import("./routes/chat.js");

const app = express();
const PORT = process.env.PORT || 3001;

// CORS
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

// Membaca JSON
app.use(express.json({ limit: "50kb" }));

// Membatasi permintaan API
app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi."
    }
  })
);

// Mengecek koneksi dan API Key Gemini
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    provider: "Gemini"
  });
});

// Menghubungkan fitur chat
app.use("/api/chat", chatRouter);

// Menjalankan server
app.listen(PORT, () => {
  console.log(`Server STATMAGIC berjalan di http://localhost:${PORT}`);

  if (!process.env.GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY belum terbaca. Periksa file server/.env");
  } else {
    console.log("Gemini API Key berhasil terbaca.");
  }
});

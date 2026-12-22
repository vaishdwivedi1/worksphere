import express from "express";
import { createServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import cors from "cors";

import connectMongoDB from "./src/config/mongodb.js";
import pool from "./src/config/postgres.js";
// import { resetDatabase } from "./src/commonFunctions/reset-database.js";

import authRoutes from "./src/routes/authRoutes.js";
import memberRoutes from "./src/routes/memberRoutes.js";
import teamRoutes from "./src/routes/teamRoutes.js";
import jobRoutes from "./src/routes/jobRoutes.js";
import candidateRoutes from "./src/routes/candidateRoutes.js";
import interviewRoutes from "./src/routes/interviewRoutes.js";
import { createTables } from "./src/postgresDatabase.js/database.js";
import leaveRoutes from "./src/routes/leaveRoutes.js";
import requestRoutes from "./src/routes/requestRoutes.js";
import announcementRoutes from "./src/routes/announcementRoutes.js";
import todoRoutes from "./src/routes/todosRoutes.js";
import ticketRoutes from "./src/routes/ticketRoutes.js";
import chatRoutes from "./src/routes/chatRoutes.js";
import salesMarketingRoutes from "./src/routes/salesMarketingRoutes.js";
import paymentRoutes from "./src/routes/paymentRoutes.js";
import { stripeWebhook, razorpayWebhook } from "./src/controllers/paymentController.js";
import registerChatSocket from "./src/sockets/chatSocket.js";

dotenv.config();

const app = express();
const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);
const corsOptions = { origin: allowedOrigins, credentials: true };

app.use(cors(corsOptions));
// Payment providers require the untouched raw request body for signature verification.
app.post("/worksphere/api/v1/payments/webhooks/stripe", express.raw({ type: "application/json" }), stripeWebhook);
app.post("/worksphere/api/v1/payments/webhooks/razorpay", express.raw({ type: "application/json" }), razorpayWebhook);
app.use(express.json({ limit: "1mb" }));

// ============================================
// ROUTES — all under /worksphere/api
// Each router internally adds /v1/<resource>
// ============================================
app.use("/worksphere/api", authRoutes);
app.use("/worksphere/api", memberRoutes);
app.use("/worksphere/api", teamRoutes);
app.use("/worksphere/api", jobRoutes);
app.use("/worksphere/api", candidateRoutes);
app.use("/worksphere/api", interviewRoutes);
app.use("/worksphere/api", leaveRoutes);
app.use("/worksphere/api", requestRoutes);
app.use("/worksphere/api", announcementRoutes);
app.use("/worksphere/api", todoRoutes);
app.use("/worksphere/api", ticketRoutes);
app.use("/worksphere/api", chatRoutes);
app.use("/worksphere/api", salesMarketingRoutes);
app.use("/worksphere/api", paymentRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({ message: "WorkSphere API is running" });
});

// Centralized API error handling (including validation, upload and Mongo errors)
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || (error.name === "CastError" || error.name === "ValidationError" ? 400 : error.code === 11000 ? 409 : error.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  console.error("API error:", error.message);
  res.status(status).json({ success: false, message: status >= 500 ? "Internal server error" : error.message });
});

// 404 handler — MUST be last, after all routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

const PORT = process.env.PORT || 5000;
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: corsOptions,
  maxHttpBufferSize: 1e6,
});
app.set("io", io);
registerChatSocket(io);

const startServer = async () => {
  try {
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected");

    await createTables();
    const salesMarketingSql = await readFile(new URL("./src/postgresData/salesMarketing.sql", import.meta.url), "utf8");
    await pool.query(salesMarketingSql);
    const paymentsSql = await readFile(new URL("./src/postgresData/payments.sql", import.meta.url), "utf8");
    await pool.query(paymentsSql);
    console.log("PostgreSQL tables initialized (including Sales & Marketing and Payments)");

    await connectMongoDB();

    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

async function enablePgTrgm() {
  try {
    console.log("🔧 Enabling pg_trgm extension...");
    await pool.query("CREATE EXTENSION IF NOT EXISTS pg_trgm;");
    console.log("✅ pg_trgm extension enabled successfully!");

    // Verify
    const result = await pool.query(
      "SELECT * FROM pg_extension WHERE extname = 'pg_trgm'",
    );
    if (result.rows.length > 0) {
      console.log("✅ pg_trgm is installed and active");
    }

    process.exit(0);
  } catch (error) {
    console.error("❌ Error enabling pg_trgm:", error.message);
    process.exit(1);
  }
}

// enablePgTrgm();

startServer();

import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

// Test API
app.get("/api/test", (req, res) => {
  res.json({
    message: "ForgeAI backend is running 🚀",
  });
});

// Health check API
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    service: "ForgeAI Backend",
  });
});

// Auth, Chat & AI routes
app.use("/api/auth", authRoutes);
app.use("/api", chatRoutes);
app.use("/api", documentRoutes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed ❌");
    console.error(error.message);
    process.exit(1);
  }
};

startServer();

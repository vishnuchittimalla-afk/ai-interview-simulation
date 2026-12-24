import "dotenv/config";
import mongoose from "mongoose";
import connectDatabase from "./config/db.js";
import { ConfigurationError, validateStartupConfig } from "./config/deployment.js";
import User from "./models/User.js";
import InterviewAttempt from "./models/InterviewAttempt.js";
import InterviewSession from "./models/InterviewSession.js";

let server;
let stopping = false;

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`Received ${signal}. Shutting down.`);
  const forceExit = setTimeout(() => process.exit(1), 15000);
  forceExit.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    await mongoose.disconnect();
    clearTimeout(forceExit);
    process.exitCode = 0;
  } catch {
    console.error("Graceful shutdown failed.");
    process.exitCode = 1;
  }
}

try {
  const { port } = validateStartupConfig();
  // Load the same application that the automated tests import,
  // after dotenv and configuration validation.
  const { default: app } = await import("./app.js");
  await connectDatabase();
  await User.createIndexes();
  await InterviewAttempt.createIndexes();
  await InterviewSession.createIndexes();

  server = app.listen(port, "0.0.0.0", () => {
    console.log(`InterviewAI listening on port ${port}`);
  });
  server.on("error", async (error) => {
    console.error("HTTP server failed:", error.code ?? error.name);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
} catch (error) {
  // Configuration errors are deliberately safe, but DB driver errors
  // can include connection details. Do not print the raw error.
  console.error("Backend startup failed:", error.name);
  if (error instanceof ConfigurationError) {
    console.error(error.message);
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
}

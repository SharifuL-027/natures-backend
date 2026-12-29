import "dotenv/config"; // sobar age thakte hobe
import dns from "node:dns";
import app from "./app.js";
import connectDB from "./config/db.js";
import { startJobs } from "./jobs/subscription.jobs.js";

dns.setServers(["8.8.8.8", "1.1.1.1"]); // Atlas SRV lookup er jonno

const PORT = process.env.PORT || 5000;

try {
  await connectDB();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  if (process.env.ENABLE_JOBS !== "false") startJobs();
} catch (err) {
  console.error("Server start hoyni:", err.message);
  process.exit(1);
}
// Start the existing API on loopback, with a separate, persistent demo ward.
import { buildSeedDatabase } from "../../scripts/seed-local.mjs";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
const folder = `${process.cwd()}/data/flutter-demo`;
process.env.TALLY_LOCAL_DB_FILE = `${folder}/db.json`;
process.env.TALLY_LOCAL_UPLOADS_DIR = `${folder}/receipts`;

async function seed() {
  await mkdir(process.env.TALLY_LOCAL_UPLOADS_DIR, { recursive: true });
  const db = await buildSeedDatabase();
  const year = new Date().getFullYear();
  db.wards[0].name = "Mabuhay Ward";
  db.users.forEach((user, i) => {
    user.name = ["Daniel Reyes", "Miguel Cruz", "Carlo Santos", "Ana Rivera"][i];
  });
  const template = db.activities[0];
  db.activities = [];
  db.audit = db.audit.filter((entry) => entry.entityType !== "activity");
  db.allocations = ["Relief Society", "Elders Quorum", "Young Women",
    "Young Men", "Primary", "Sunday School"].map((organization, index) => ({
      ...db.allocations[0], id: randomUUID(), organization,
      amountCents: [20000, 15000, 18000, 24000, 18000, 10000][index] * 100,
    }));
  const rows = [
    ["Youth Camp", "Young Men", "12-28", "approved", 15000, 9250, "Camp supplies"],
    ["Christmas Social", "Relief Society", "12-26", "planned", 8000],
    ["Primary Fun Day", "Primary", "12-19", "approved", 5000, 3200, "Games and snacks"],
    ["Ward Family Night", "Ward Activity", "12-12", "closed", 12000, 10800, "Family dinner"],
    ["Community Cleanup", "Service Project", "12-05", "approved", 3500, 1250, "Gloves and bags"],
    ["Leadership Workshop", "Elders Quorum", "12-29", "planned", 6000],
    ["Creative Arts Day", "Young Women", "11-28", "approved", 6500, 2750, "Art materials"],
    ["Teacher Council", "Sunday School", "12-30", "planned", 4000],
    ["Family History Fair", "Ward Activity", "11-14", "approved", 12500, 4600, "Exhibits"],
    ["Children’s Program", "Primary", "10-18", "closed", 9000, 7900, "Program materials"],
    ["Service Saturday", "Elders Quorum", "10-10", "approved", 6500, 1800, "Service kits"],
    ["Ward Conference", "Ward Activity", "09-27", "closed", 12000, 10200, "Catering"],
  ];
  for (const [index, row] of rows.entries()) {
    const [name, category, day, status, budget, spent, title] = row;
    const startDate = `${year}-${day}`;
    const id = randomUUID();
    const createdAt = new Date(Date.now() - (index + 1) * 86400000).toISOString();
    db.activities.push({ ...template, id, name, category, status, startDate,
      createdAt, budgetCents: budget * 100, description: `${category} • ${db.wards[0].name}` });
    if (!spent) continue;
    const receiptId = randomUUID();
    const image = await sharp(Buffer.from(`<svg width="640" height="380" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="white"/>
      <g font-family="sans-serif" font-size="24" fill="#153a34">
        <text x="40" y="70">SAMPLE RECEIPT • ${startDate}</text>
        <text x="40" y="160">${name}</text><text x="40" y="205">${title}</text>
        <text x="40" y="300">Total: PHP ${spent}.00</text>
      </g></svg>`)).png().toBuffer();
    await writeFile(`${process.env.TALLY_LOCAL_UPLOADS_DIR}/${receiptId}.png`, image);
    db.expenses.push({ id: randomUUID(), activityId: id, title, amountCents: spent * 100,
      category: "Supplies", date: startDate, note: "", createdBy: template.createdBy,
      createdAt, status: status === "closed" ? "reimbursed" : "verified",
      reviewedBy: db.users[1].id, reviewedAt: createdAt, reviewNote: "",
      receipt: { id: receiptId, fileName: "sample.png", mimeType: "image/png",
        size: image.length, uploadedAt: createdAt } });
  }
  await writeFile(process.env.TALLY_LOCAL_DB_FILE, JSON.stringify(db), { flag: "wx" });
}

try {
  await access(process.env.TALLY_LOCAL_DB_FILE);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  await seed();
}
process.argv.push("--hostname", "127.0.0.1");
await import("../../scripts/local-dev.mjs");

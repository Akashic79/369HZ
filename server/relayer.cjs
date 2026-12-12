const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { ethers } = require("ethers");
require("dotenv").config();

const required = ["PHAROS_RPC_URL", "RELAYER_PRIVATE_KEY", "SPONSOR_CONTRACT_ADDRESS", "DEMO_ACTION_ADDRESS"];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

const CHAIN_ID = 688689n;
const ABI = [
  "function activateWithSig(address user,uint256 quota,uint256 deadline,bytes signature)",
  "function execute(address user,address target,bytes data,uint256 deadline,bytes signature) returns (bytes)",
  "function isActive(address) view returns (bool)",
  "function remainingQuota(address) view returns (uint256)",
  "function allowedTarget(address) view returns (bool)",
  "event UserActivated(address indexed user,uint256 quota)",
  "event SponsoredCall(address indexed user,address indexed target,uint256 indexed nonce,uint256 remaining,bytes32 dataHash)"
];

const provider = new ethers.JsonRpcProvider(process.env.PHAROS_RPC_URL, Number(CHAIN_ID));
const relayer = new ethers.Wallet(process.env.RELAYER_PRIVATE_KEY, provider);
const sponsor = new ethers.Contract(process.env.SPONSOR_CONTRACT_ADDRESS, ABI, relayer);
const demoTarget = ethers.getAddress(process.env.DEMO_ACTION_ADDRESS);
const app = express();

app.use(helmet());
app.use(cors({ origin: (process.env.ALLOWED_ORIGIN || "").split(",").filter(Boolean) }));
app.use(express.json({ limit: "32kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));

app.get("/health", async (_req, res) => {
  try {
    const network = await provider.getNetwork();
    res.json({
      ok: network.chainId === CHAIN_ID,
      chainId: network.chainId.toString(),
      relayer: relayer.address,
      sponsor: await sponsor.getAddress(),
      target: demoTarget
    });
  } catch {
    res.status(503).json({ ok: false, error: "RPC unavailable" });
  }
});

app.post("/api/activate", async (req, res) => {
  try {
    const user = ethers.getAddress(req.body.user);
    const quota = BigInt(req.body.quota);
    const deadline = BigInt(req.body.deadline);
    const signature = req.body.signature;
    if (!signature || quota < 1n || quota > 3n) return res.status(400).json({ error: "Invalid activation payload; quota must be 1–3 in this demo." });
    if (await sponsor.isActive(user)) return res.status(409).json({ error: "Wallet is already activated." });
    const tx = await sponsor.activateWithSig(user, quota, deadline, signature, { gasLimit: 250000 });
    const receipt = await tx.wait();
    res.json({ txHash: tx.hash, status: receipt.status, relayer: relayer.address });
  } catch (e) {
    res.status(400).json({ error: e.shortMessage || e.reason || "Activation rejected by contract or RPC." });
  }
});

app.post("/api/execute-demo", async (req, res) => {
  try {
    const user = ethers.getAddress(req.body.user);
    const deadline = BigInt(req.body.deadline);
    const signature = req.body.signature;
    const memo = String(req.body.memo || "369HZ demo").slice(0, 48);
    if (!signature) return res.status(400).json({ error: "Missing EIP-712 signature." });
    if (!(await sponsor.isActive(user))) return res.status(403).json({ error: "Wallet is not activated." });
    if ((await sponsor.remainingQuota(user)) === 0n) return res.status(403).json({ error: "Quota exhausted." });
    if (!(await sponsor.allowedTarget(demoTarget))) return res.status(503).json({ error: "Demo target is not allowlisted." });

    const demoAbi = ["function record(address user,bytes32 memo)"];
    const iface = new ethers.Interface(demoAbi);
    const data = iface.encodeFunctionData("record", [user, ethers.encodeBytes32String(memo.slice(0, 31))]);
    const tx = await sponsor.execute(user, demoTarget, data, deadline, signature, { gasLimit: 350000 });
    const receipt = await tx.wait();
    const remaining = await sponsor.remainingQuota(user);
    res.json({ txHash: tx.hash, status: receipt.status, remainingQuota: remaining.toString(), relayer: relayer.address });
  } catch (e) {
    res.status(400).json({ error: e.shortMessage || e.reason || "Sponsored call rejected by contract or RPC." });
  }
});

const port = Number(process.env.PORT || 8787);
app.listen(port, () => console.log(`369HZ relayer listening on :${port}; wallet ${relayer.address}`));

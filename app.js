const PHAROS_CHAIN_ID = 688689n;
const PHAROS_CHAIN_HEX = "0xa8231";
const SPONSOR_ADDRESS = "0x74466B2e14C55fA2E7485E02f7D1cef27BF51198";
const DEMO_ACTION_ADDRESS = "0x45D709D9cBe816e2AC83F41B233ee4703cC35e95";
const API_BASE = (window.APP_CONFIG?.RELAYER_API_URL || "").replace(/\/$/, "");
const $ = (id) => document.getElementById(id);
const SPONSOR_ABI = [
  "function isActive(address) view returns (bool)",
  "function remainingQuota(address) view returns (uint256)",
  "function activationNonce(address) view returns (uint256)",
  "function executionNonce(address) view returns (uint256)",
  "function maxQuota() view returns (uint256)"
];
const DEMO_ABI = ["function record(address user,bytes32 memo)"];
let provider, signer, walletAddress, toastTimer;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 4200);
}
function activity(message) { $("activity").textContent = message; }
function shortAddress(address) { return address.slice(0, 6) + "..." + address.slice(-4); }
function sponsorContract() { return new ethers.Contract(SPONSOR_ADDRESS, SPONSOR_ABI, provider); }
function ensureConfigured() {
  if (!API_BASE) throw new Error("Relayer API chưa được cấu hình. Hãy triển khai relayer rồi đặt URL trong config.js.");
}
async function ensureNetwork() {
  const network = await provider.getNetwork();
  if (network.chainId !== PHAROS_CHAIN_ID) {
    throw new Error("Vui lòng chuyển MetaMask sang Pharos Atlantic Testnet (Chain ID 688689).");
  }
}
async function apiPost(path, body) {
  const response = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Relayer request failed.");
  return data;
}
async function refreshOnchain() {
  if (!provider || !walletAddress) return;
  await ensureNetwork();
  const contract = sponsorContract();
  const [active, remaining, maxQuota] = await Promise.all([
    contract.isActive(walletAddress),
    contract.remainingQuota(walletAddress),
    contract.maxQuota()
  ]);
  $("sponsorStatus").textContent = active ? "Active" : "Inactive";
  $("sponsorHint").textContent = active ? "Your sponsor policy is active on-chain." : "Sign once to activate your sponsored quota.";
  $("statusPill").textContent = active ? "On-chain active" : "Not activated";
  $("statusPill").className = "pill " + (active ? "positive" : "neutral");
  $("quotaRemaining").textContent = remaining.toString() + " / " + maxQuota.toString();
  $("quotaHint").textContent = "Remaining sponsored actions";
  $("quotaBar").style.width = (Number(maxQuota) ? (Number(remaining) / Number(maxQuota) * 100) : 0) + "%";
  $("activateButton").disabled = active;
  $("executeButton").disabled = !active || remaining === 0n;
}
async function connectWallet() {
  if (!window.ethereum) { toast("MetaMask not found. Please install MetaMask."); return; }
  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });
    provider = new ethers.BrowserProvider(window.ethereum);
    signer = await provider.getSigner();
    walletAddress = await signer.getAddress();
    $("walletAddress").textContent = shortAddress(walletAddress);
    $("walletNetwork").textContent = "Checking Pharos Atlantic...";
    $("connect").textContent = shortAddress(walletAddress);
    $("panelConnect").textContent = "Wallet connected";
    await ensureNetwork();
    $("walletNetwork").textContent = "Pharos Atlantic Testnet · Connected";
    await refreshOnchain();
    activity("Wallet connected. Sponsor status loaded from the blockchain.");
  } catch (error) {
    $("walletNetwork").textContent = error.message;
    toast(error.message);
  }
}
async function activateSponsor() {
  try {
    if (!signer) await connectWallet();
    if (!signer) return;
    await ensureNetwork();
    ensureConfigured();
    const quota = BigInt($("quotaChoice").value);
    const contract = sponsorContract();
    const nonce = await contract.activationNonce(walletAddress);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
    const domain = { name: "369HZ Gasless Sponsor", version: "1", chainId: Number(PHAROS_CHAIN_ID), verifyingContract: SPONSOR_ADDRESS };
    const types = { Activate: [
      { name: "user", type: "address" }, { name: "quota", type: "uint256" },
      { name: "nonce", type: "uint256" }, { name: "deadline", type: "uint256" }
    ]};
    activity("Please review and sign the activation request in MetaMask. No transaction gas is charged to your wallet for this signature.");
    const signature = await signer.signTypedData(domain, types, { user: walletAddress, quota, nonce, deadline });
    activity("Activation signature received. Sending it to the relayer...");
    const result = await apiPost("/api/activate", { user: walletAddress, quota: quota.toString(), deadline: deadline.toString(), signature });
    activity("Activation confirmed. Transaction: " + result.txHash);
    toast("Sponsor quota activated.");
    await refreshOnchain();
  } catch (error) { activity("Activation failed: " + error.message); toast(error.message); }
}
async function executeSponsored() {
  try {
    if (!signer) await connectWallet();
    if (!signer) return;
    await ensureNetwork();
    ensureConfigured();
    const contract = sponsorContract();
    const [active, remaining, nonce] = await Promise.all([
      contract.isActive(walletAddress), contract.remainingQuota(walletAddress), contract.executionNonce(walletAddress)
    ]);
    if (!active) throw new Error("Activate your sponsor quota first.");
    if (remaining === 0n) throw new Error("Your sponsored quota is exhausted.");
    const memoText = ($("memoInput").value || "369HZ demo").slice(0, 31);
    const demoInterface = new ethers.Interface(DEMO_ABI);
    const data = demoInterface.encodeFunctionData("record", [walletAddress, ethers.encodeBytes32String(memoText)]);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
    const domain = { name: "369HZ Gasless Sponsor", version: "1", chainId: Number(PHAROS_CHAIN_ID), verifyingContract: SPONSOR_ADDRESS };
    const types = { Execute: [
      { name: "user", type: "address" }, { name: "target", type: "address" },
      { name: "dataHash", type: "bytes32" }, { name: "nonce", type: "uint256" },
      { name: "deadline", type: "uint256" }
    ]};
    activity("Please sign the demo action in MetaMask. The relayer will submit and pay gas.");
    const signature = await signer.signTypedData(domain, types, {
      user: walletAddress, target: DEMO_ACTION_ADDRESS, dataHash: ethers.keccak256(data), nonce, deadline
    });
    const result = await apiPost("/api/execute-demo", { user: walletAddress, memo: memoText, deadline: deadline.toString(), signature });
    activity("Sponsored action confirmed. Tx: " + result.txHash + " · Remaining quota: " + result.remainingQuota);
    toast("Gasless demo action confirmed.");
    await refreshOnchain();
  } catch (error) { activity("Transaction failed: " + error.message); toast(error.message); }
}
["connect", "heroConnect", "panelConnect"].forEach(id => $(id).addEventListener("click", connectWallet));
$("activateButton").addEventListener("click", activateSponsor);
$("executeButton").addEventListener("click", executeSponsored);
if (window.ethereum) {
  window.ethereum.on?.("accountsChanged", () => location.reload());
  window.ethereum.on?.("chainChanged", () => location.reload());
  window.ethereum.request({ method: "eth_accounts" }).then(async accounts => {
    if (accounts.length) await connectWallet();
  }).catch(() => {});
}

const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) throw new Error("Missing DEPLOYER_PRIVATE_KEY in environment");

  console.log("Deploying with:", deployer.address);
  console.log("Network chainId:", (await hre.ethers.provider.getNetwork()).chainId.toString());

  const Sponsor = await hre.ethers.getContractFactory("GaslessQuotaSponsor");
  const sponsor = await Sponsor.deploy(10); // default maximum: 10 sponsored calls per activation
  await sponsor.waitForDeployment();

  const Demo = await hre.ethers.getContractFactory("DemoAction");
  const demo = await Demo.deploy();
  await demo.waitForDeployment();

  const sponsorAddress = await sponsor.getAddress();
  const demoAddress = await demo.getAddress();
  const allowTx = await sponsor.setAllowedTarget(demoAddress, true);
  await allowTx.wait();

  console.log(JSON.stringify({
    network: "Pharos Atlantic Testnet",
    chainId: 688689,
    deployer: deployer.address,
    sponsor: sponsorAddress,
    demoAction: demoAddress,
    allowlistTx: allowTx.hash
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

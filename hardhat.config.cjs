require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;
const accounts = PRIVATE_KEY ? [PRIVATE_KEY] : [];

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } }
  },
  networks: {
    pharosAtlantic: {
      url: process.env.PHAROS_RPC_URL || "https://atlantic.dplabs-internal.com",
      chainId: 688689,
      accounts
    }
  },
  etherscan: {
    apiKey: { pharosAtlantic: process.env.PHAROSSCAN_API_KEY || "empty" },
    customChains: [{
      network: "pharosAtlantic",
      chainId: 688689,
      urls: {
        apiURL: "https://atlantic.pharosscan.xyz/api",
        browserURL: "https://atlantic.pharosscan.xyz"
      }
    }]
  }
};

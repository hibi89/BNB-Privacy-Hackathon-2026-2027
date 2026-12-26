import { defineConfig } from "hardhat/config";
import fhevm from "@fhevm/hardhat-plugin-v3";
import viem from "@nomicfoundation/hardhat-viem";
import nodeTest from "@nomicfoundation/hardhat-node-test-runner";
export default defineConfig({
  plugins: [nodeTest, viem, fhevm],
  solidity: { version: "0.8.28", settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } } },
});

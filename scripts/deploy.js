const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment...");
  
  const SmartParking = await hre.ethers.getContractFactory("SmartParking");
  const contract = await SmartParking.deploy();

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log("SmartParking deployed to:", address);

  // Auto-export the ABI and Contract address to the frontend
  const buildInfo = await hre.artifacts.readArtifact("SmartParking");
  
  const frontendArtifactPath = path.resolve(__dirname, "../frontend/src/utils/SmartParking.json");
  
  fs.mkdirSync(path.resolve(__dirname, "../frontend/src/utils"), { recursive: true });

  fs.writeFileSync(
    frontendArtifactPath,
    JSON.stringify(buildInfo, null, 2)
  );
  console.log("ABI exported to", frontendArtifactPath);

  // Update .env with the new contract address
  const envPath = path.resolve(__dirname, "../.env");
  let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  
  const ethRegex = /REACT_APP_CONTRACT_ADDRESS=0x[a-fA-F0-9]+/;
  if (envContent.match(ethRegex)) {
    envContent = envContent.replace(ethRegex, `REACT_APP_CONTRACT_ADDRESS=${address}`);
  } else {
    envContent += `\nREACT_APP_CONTRACT_ADDRESS=${address}\n`;
  }
  
  fs.writeFileSync(envPath, envContent);
  console.log("Contract address updated in .env");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
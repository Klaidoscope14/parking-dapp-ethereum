import { ethers } from "ethers";

// Try to load the automatically exported ABI
let SmartParkingArtifact = null;
try {
  SmartParkingArtifact = require("./SmartParking.json");
} catch (e) {
  console.warn("SmartParking.json not found. Did you deploy the contract first?");
}

// Fallback to Env if set
const contractAddress = process.env.REACT_APP_CONTRACT_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";

export const getProviderOrSigner = async (needSigner = false) => {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed!");
  }
  const provider = new ethers.providers.Web3Provider(window.ethereum);
  if (needSigner) {
    return provider.getSigner();
  }
  return provider;
};

export const getContractInstance = async (needSigner = false) => {
  const providerOrSigner = await getProviderOrSigner(needSigner);
  if (!SmartParkingArtifact) {
    throw new Error("Contract ABI not found. Please deploy the contract.");
  }
  return new ethers.Contract(contractAddress, SmartParkingArtifact.abi, providerOrSigner);
};

// ==================== WALLET ====================

export const connectWallet = async () => {
  if (!window.ethereum) throw new Error("Please install MetaMask.");
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  return { address: accounts[0] };
};

export const getWalletBalance = async (address) => {
  if (!window.ethereum || !address) return "0";
  try {
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const balance = await provider.getBalance(address);
    return parseFloat(ethers.utils.formatEther(balance)).toFixed(4);
  } catch {
    return "0";
  }
};

export const formatAddress = (addr) => {
  if (!addr) return "";
  return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
};

export const formatTimestamp = (timestamp) => {
  if (!timestamp || timestamp.toString() === "0") return "-";
  const ts = typeof timestamp === 'number' ? timestamp : timestamp.toNumber();
  const date = new Date(ts * 1000);
  return date.toLocaleString();
};

// ==================== READ FUNCTIONS ====================

export const getAllParkingSpots = async () => {
  try {
    const contract = await getContractInstance(false);
    const spots = await contract.getAllSlots();
    return spots.map(s => ({
      id: s.id.toNumber(),
      owner: s.owner,
      location: s.location,
      pricePerHour: ethers.utils.formatEther(s.pricePerHour),
      isAvailable: s.isAvailable
    }));
  } catch (error) {
    console.error("Error fetching all spots:", error);
    return [];
  }
};

export const getAvailableSpots = async () => {
  try {
    const allSpots = await getAllParkingSpots();
    return allSpots.filter(spot => spot.isAvailable);
  } catch (error) {
    console.error("Error fetching available spots:", error);
    return [];
  }
};

export const getUserBookings = async (userAddress) => {
  if (!userAddress) return [];
  try {
    const contract = await getContractInstance(false);
    const bookings = await contract.getUserBookings(userAddress);
    return bookings.map(b => ({
      id: b.id.toNumber(),
      slotId: b.slotId.toNumber(),
      user: b.user,
      startTime: b.startTime.toNumber(),
      endTime: b.endTime.toNumber(),
      amountPaid: ethers.utils.formatEther(b.amountPaid),
      active: b.active
    }));
  } catch (error) {
    console.error("Error fetching user bookings:", error);
    return [];
  }
};

export const getOwnerBalance = async (ownerAddress) => {
  if (!ownerAddress) return "0";
  try {
    const contract = await getContractInstance(false);
    const balance = await contract.ownerBalances(ownerAddress);
    return ethers.utils.formatEther(balance);
  } catch {
    return "0";
  }
};

// ==================== WRITE FUNCTIONS ====================

export const bookSpot = async (slotId, hours, totalCostEth) => {
  const contract = await getContractInstance(true);
  const costWei = ethers.utils.parseEther(totalCostEth.toString());
  const tx = await contract.bookSlot(slotId, hours, { value: costWei });
  await tx.wait();
  return tx;
};

export const cancelBooking = async (bookingId) => {
  const contract = await getContractInstance(true);
  const tx = await contract.cancelBooking(bookingId);
  await tx.wait();
  return tx;
};

export const releaseSpot = async (bookingId) => {
  const contract = await getContractInstance(true);
  const tx = await contract.releaseSlot(bookingId);
  await tx.wait();
  return tx;
};

export const registerSpot = async (location, pricePerHourEth) => {
  const contract = await getContractInstance(true);
  const priceWei = ethers.utils.parseEther(pricePerHourEth.toString());
  const tx = await contract.registerSlot(location, priceWei);
  await tx.wait();
  return tx;
};

export const withdrawEarnings = async () => {
  const contract = await getContractInstance(true);
  const tx = await contract.withdraw();
  await tx.wait();
  return tx;
};

// ==================== EVENTS ====================

export const getContractEvents = async () => {
  try {
    const contract = await getContractInstance(false);
    
    const eventNames = ['SlotRegistered', 'BookingCreated', 'BookingCancelled', 'SlotReleased', 'FundsWithdrawn'];
    let allEvents = [];
    
    for (const name of eventNames) {
      try {
        const filter = contract.filters[name]();
        const events = await contract.queryFilter(filter, 0, "latest");
        allEvents.push(...events.map(e => ({
          eventName: name,
          blockNumber: e.blockNumber,
          transactionHash: e.transactionHash,
          args: e.args,
        })));
      } catch (e) {
        // Skip if filter not available
      }
    }
    
    // Sort by block number descending (newest first)
    allEvents.sort((a, b) => b.blockNumber - a.blockNumber);
    return allEvents;
  } catch (error) {
    console.error("Error fetching events:", error);
    return [];
  }
};
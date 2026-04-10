# 🚙 SmartPark — Decentralized Parking Management DApp

A full-stack decentralized application (DApp) for managing parking spots using **Ethereum smart contracts**, **React**, and **TailwindCSS**. Users can browse, book, cancel, and release parking spots — all powered by blockchain transactions with ETH.

---

## 📋 Table of Contents

1. [Project Overview](#-project-overview)
2. [Tech Stack](#-tech-stack)
3. [Project Structure](#-project-structure)
4. [Smart Contract Explained](#-smart-contract-explained)
5. [Frontend Architecture](#-frontend-architecture)
6. [Setup & Installation](#-setup--installation)
7. [Running the Project](#-running-the-project)
8. [How to Use the App](#-how-to-use-the-app)
9. [Admin Panel & Authentication](#-admin-panel--authentication)
10. [Key Features](#-key-features)
11. [Troubleshooting](#-troubleshooting)
12. [Contributing Guidelines](#-contributing-guidelines)

---

## 🚀 Project Overview

**SmartPark** bridges physical parking infrastructure with blockchain technology. Parking spot owners register their spots on-chain. Drivers browse available spots in a modern UI, pay with ETH via MetaMask, and receive automatic refunds or penalties based on their parking duration.

### What Problem Does This Solve?

Traditional parking systems rely on centralized databases, manual payment collection, and opaque pricing. SmartPark replaces all of that with:

- **Trustless payments** — ETH is held by the smart contract, not a middleman.
- **Transparent rules** — Refund percentages and penalty rates are hardcoded in the contract and visible to everyone.
- **Immutable records** — Every booking, cancellation, and release is permanently recorded on-chain.

---

## 🛠 Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Smart Contract** | Solidity `^0.8.20` | On-chain business logic, state management, ETH transfers |
| **Blockchain Dev** | Hardhat `^2.22.0` | Local blockchain node, contract compilation, deployment |
| **Frontend** | React 18 | Component-based UI framework |
| **Styling** | TailwindCSS 3 | Utility-first CSS with glassmorphism dark theme |
| **Web3 Bridge** | Ethers.js `v5.7.2` | Connects React to MetaMask and smart contract |
| **Wallet** | MetaMask | Browser extension for signing transactions |

---

## 📁 Project Structure

```
smart-parking-dapp/
│
├── contracts/
│   └── SmartParking.sol              # Core Solidity smart contract
│
├── scripts/
│   └── deploy.js                     # Hardhat deployment script (auto-exports ABI)
│
├── frontend/
│   ├── public/
│   │   └── index.html                # HTML shell for React
│   ├── src/
│   │   ├── components/
│   │   │   ├── AdminLogin.jsx        # Admin email/password login modal
│   │   │   ├── SpotCard.jsx          # Individual parking spot card (browse + book)
│   │   │   ├── MyBookingCard.jsx     # Active booking card (countdown + cancel/release)
│   │   │   ├── Toast.jsx             # Toast notification system (context provider)
│   │   │   ├── AnimatedCounter.jsx   # Animated number counter for dashboard stats
│   │   │   └── ActivityLog.jsx       # On-chain event timeline component
│   │   ├── utils/
│   │   │   ├── contract.js           # All blockchain interaction functions
│   │   │   └── SmartParking.json     # Contract ABI (auto-generated on deploy)
│   │   ├── App.jsx                   # Main application component
│   │   ├── index.js                  # React entry point
│   │   └── index.css                 # Tailwind directives + custom utilities
│   ├── tailwind.config.js            # Tailwind configuration
│   ├── postcss.config.js             # PostCSS configuration
│   └── package.json                  # Frontend dependencies
│
├── artifacts/                        # Hardhat compilation output
├── hardhat.config.js                 # Hardhat network configuration
├── package.json                      # Root dependencies (Hardhat)
├── .env                              # Environment variables (contract address, RPC URL)
└── README.md                         # This file
```

---

## 📜 Smart Contract Explained

**File:** `contracts/SmartParking.sol`

### Data Structures

```solidity
struct ParkingSlot {
    uint id;          // Unique identifier (auto-incremented)
    address owner;    // Wallet address of whoever registered the spot
    string location;  // Human-readable location name
    uint pricePerHour;// Cost in Wei per hour
    bool isAvailable; // Whether the spot can be booked
}

struct Booking {
    uint id;          // Unique booking identifier
    uint slotId;      // References which ParkingSlot
    address user;     // Wallet address of the person who booked
    uint startTime;   // Block timestamp when booking started
    uint endTime;     // Block timestamp when booking should end
    uint amountPaid;  // Total ETH paid (in Wei)
    bool active;      // Whether booking is still active
}
```

### Core Functions

| Function | Access | Description |
|----------|--------|-------------|
| `registerSlot(location, price)` | Any user | Register a new parking spot with a location name and hourly price in Wei |
| `bookSlot(slotId, hours)` | Any user (payable) | Book an available spot by sending exact ETH. Locks the spot and starts timer |
| `cancelBooking(bookingId)` | Booker only | Cancel before time expires → **70% refund** to user, 30% to spot owner |
| `releaseSlot(bookingId)` | Booker or owner | Release the spot. If on-time → full payment to owner. If late → **20% penalty** deducted |
| `withdraw()` | Spot owners | Claim accumulated earnings from bookings/cancellations/penalties |
| `getAllSlots()` | View (free) | Returns array of all registered parking slots |
| `getUserBookings(address)` | View (free) | Returns array of all bookings for a specific user |

### Security Features

- **Custom Reentrancy Guard** (`noReentrant` modifier) — Prevents recursive calls during ETH transfers (e.g., a malicious contract trying to drain funds during `cancelBooking`)
- **Input Validation** — All functions validate slot IDs, booking IDs, and payment amounts
- **Time-Based Logic** — Cancellations are blocked after the booking end time

### Events Emitted

The contract emits events that the frontend listens to for the Activity Log:

```solidity
event SlotRegistered(uint indexed slotId, address indexed owner, string location, uint pricePerHour);
event BookingCreated(uint indexed bookingId, uint indexed slotId, address indexed user, uint startTime, uint endTime, uint amountPaid);
event BookingCancelled(uint indexed bookingId, uint indexed slotId, address indexed user, uint refundAmount);
event SlotReleased(uint indexed bookingId, uint indexed slotId, address indexed user, uint penaltyAmount);
event FundsWithdrawn(address indexed owner, uint amount);
```

---

## 🎨 Frontend Architecture

### Component Tree

```
index.js
  └── ToastProvider (global notification context)
       └── App.jsx
            ├── Landing Screen (wallet not connected)
            ├── Dashboard (wallet connected)
            │   ├── Navbar (balance, address, disconnect)
            │   ├── Stats Cards (AnimatedCounter)
            │   ├── Tab: Browse Spots
            │   │   ├── Search Bar + Filter Buttons
            │   │   └── SpotCard[] (book action)
            │   ├── Tab: My Bookings
            │   │   └── MyBookingCard[] (countdown, cancel, release)
            │   ├── Tab: Activity Log
            │   │   └── ActivityLog (on-chain event timeline)
            │   └── Tab: 🔒 Admin Panel (requires auth)
            │       ├── Register Spot form
            │       ├── Seed Demo Data button
            │       └── Withdraw Earnings button
            └── AdminLogin Modal (email/password overlay)
```

### Key Files Explained

| File | What It Does |
|------|-------------|
| `utils/contract.js` | Contains ALL blockchain interaction logic. Every function that talks to the smart contract lives here. Uses `ethers.js v5` with `Web3Provider` from MetaMask. |
| `components/Toast.jsx` | A React Context-based toast system. Any component can call `toast.success()`, `toast.error()`, etc. Toasts auto-dismiss after 4 seconds. |
| `components/AdminLogin.jsx` | A modal overlay with email/password authentication. Stores auth state in `sessionStorage` so it persists across page refreshes within the same tab. |
| `components/SpotCard.jsx` | Renders a single parking spot with price, availability badge, hour selector, and "Book Spot" button. Calls `bookSlot()` on the contract. |
| `components/MyBookingCard.jsx` | Renders an active booking with a live JavaScript countdown timer. Shows "Release Spot" and "Cancel (-30%)" buttons. Archived bookings are greyed out with an overlay. |
| `components/ActivityLog.jsx` | Queries all past contract events using `ethers` event filters and renders them as a chronological timeline with icons and block numbers. |

---

## ⚙️ Setup & Installation

### Prerequisites

Before starting, every team member needs:

1. **Node.js** (v16 or higher) — [Download here](https://nodejs.org/)
2. **MetaMask** browser extension — [Install here](https://metamask.io/download/)
3. **Git** — To clone the repository

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd smart-parking-dapp
```

### Step 2: Install Root Dependencies (Hardhat)

```bash
npm install
```

This installs `hardhat` and `@nomicfoundation/hardhat-toolbox` needed to compile and deploy contracts.

### Step 3: Install Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

This installs React, Ethers.js, TailwindCSS, and all UI dependencies.

---

## ▶️ Running the Project

You need **two terminal windows** running simultaneously.

### Terminal 1: Start the Local Blockchain

```bash
cd smart-parking-dapp
npx hardhat node
```

> **⚠️ Node.js 23 Users:** If you see a Node version warning, use:
> ```bash
> HARDHAT_IGNORE_NODE_VERSION=1 npx hardhat node
> ```

This boots a local Ethereum network at `http://127.0.0.1:8545` with 20 pre-funded test accounts (10,000 ETH each). **Keep this terminal running.**

### Terminal 2: Deploy Contract & Start Frontend

```bash
cd smart-parking-dapp

# Deploy the smart contract to the local network
npx hardhat run scripts/deploy.js --network localhost
# (Use HARDHAT_IGNORE_NODE_VERSION=1 prefix if needed)

# Start the React frontend
cd frontend
npm start
```

The app will be available at **http://localhost:3000**

### What Happens During Deploy?

The `deploy.js` script automatically:
1. Compiles `SmartParking.sol` 
2. Deploys it to the local Hardhat network
3. **Copies the ABI** to `frontend/src/utils/SmartParking.json`
4. **Updates the contract address** in `.env`

So you never need to manually copy-paste ABIs or addresses!

---

## 🎮 How to Use the App

### Step 1: Configure MetaMask

1. Open MetaMask → Settings → Networks → **Add Network**
2. Fill in:
   - **Network Name:** `Hardhat Local`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
3. **Import a test account:** Copy any private key from Terminal 1's output and import it into MetaMask.

### Step 2: Connect & Explore

1. Open `http://localhost:3000`
2. Click **"Connect MetaMask"** → Approve in MetaMask
3. You'll see the dashboard with stats, tabs, and your ETH balance

### Step 3: Seed Demo Data (First Time)

1. Click the **"🔒 Admin Panel"** tab
2. Login with admin credentials (see [Admin Panel section](#-admin-panel--authentication))
3. Click **"Seed 6 Demo Spots"** → Confirm 6 MetaMask transactions
4. Switch to **"Browse Spots"** to see them

### Step 4: Book a Spot

1. On the Browse Spots tab, find an available spot
2. Set the number of hours
3. Click **"Book Spot"** → Confirm in MetaMask
4. Check **"My Bookings"** to see your active booking with countdown

### Step 5: Cancel or Release

- **Release Spot**: Ends the booking normally. Owner gets paid.
- **Cancel (-30%)**: Cancels early. You get 70% refund, owner gets 30%.

---

## 🔐 Admin Panel & Authentication

The Admin Panel is protected by a separate email/password login (not tied to MetaMask).

### Default Admin Credentials

| Field | Value |
|-------|-------|
| **Email** | [EMAIL_ADDRESS]` |
| **Password** | `[PASSWORD]` |

> These credentials are stored in `frontend/src/components/AdminLogin.jsx`. To modify them, edit the `ADMIN_CREDENTIALS` object at the top of that file.

### Admin Features

| Feature | Description |
|---------|-------------|
| **Register a Spot** | Manually register a single parking spot with location and price |
| **Seed 6 Demo Spots** | One-click batch registration of 6 pre-configured spots for demos |
| **Withdraw Earnings** | Claim accumulated ETH from bookings/cancellations to your wallet |
| **Logout Admin** | Ends the admin session (tab-level only) |

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🔗 **Blockchain Booking** | All bookings are ETH transactions recorded on-chain |
| 💸 **Smart Refunds** | 70% refund on cancellation, 20% penalty for overstaying |
| 🔔 **Toast Notifications** | Animated popup notifications for all actions (no ugly alerts) |
| 📊 **Animated Counters** | Dashboard stats count up smoothly on load |
| 🔍 **Search & Filter** | Search spots by name/ID, filter by Available/Occupied |
| 📜 **Activity Log** | Timeline of all on-chain events with block numbers |
| ⏱️ **Live Countdown** | Real-time JavaScript timer on active bookings |
| 💰 **Wallet Balance** | Live ETH balance displayed in the navbar |
| 🔐 **Admin Auth** | Separate email/password gate for admin operations |
| 🌱 **Demo Seeding** | One-click population of 6 sample spots |
| 🔌 **Disconnect** | Clean wallet disconnection from navbar |
| 🛡️ **Reentrancy Guard** | Contract-level protection against exploit attacks |

---

## 🐛 Troubleshooting

### Common Issues

| Problem | Solution |
|---------|----------|
| `npm: command not found` | Install Node.js from [nodejs.org](https://nodejs.org/) |
| Hardhat Node.js version warning | Prefix commands with `HARDHAT_IGNORE_NODE_VERSION=1` |
| "MetaMask not detected" | Install MetaMask extension, refresh the page |
| "Contract ABI not found" | Run the deploy script first (`npx hardhat run scripts/deploy.js --network localhost`) |
| MetaMask "nonce too high" error | In MetaMask: Settings → Advanced → **Clear Activity Tab Data** |
| Spots not loading after deploy | Click the refresh button (🔄) on the dashboard |
| Hardhat node crashes | Stop it with `Ctrl+C`, restart with `npx hardhat node` |
| Transaction stuck/pending | The Hardhat node may have restarted. Reset MetaMask activity data and re-deploy. |

### Resetting Everything

If things go wrong, do a clean reset:

```bash
# Terminal 1: Stop the node (Ctrl+C), then restart
npx hardhat node

# Terminal 2: Re-deploy
npx hardhat run scripts/deploy.js --network localhost

# In MetaMask: Settings → Advanced → Clear activity tab data
# Then refresh localhost:3000
```

---

## 🤝 Contributing Guidelines

### For New Team Members

1. **Read this README fully** before touching any code.
2. **Run the project locally** and go through the full flow (connect → seed → book → cancel → release → withdraw) at least once.
3. Ask questions in the group chat if anything is unclear.

### Branch Naming

```
feature/your-feature-name
bugfix/issue-description
```

### Before Committing

1. Make sure the app compiles without errors (`npm start` in frontend)
2. Test your changes against the local Hardhat node
3. Don't commit `node_modules/`, `artifacts/`, or `SmartParking.json` (they are generated)

### Key Files to Know

- **Changing smart contract logic?** → Edit `contracts/SmartParking.sol`, then re-deploy
- **Adding a new UI component?** → Create it in `frontend/src/components/`
- **Adding a new contract call?** → Add the function in `frontend/src/utils/contract.js`
- **Changing admin credentials?** → Edit `frontend/src/components/AdminLogin.jsx`
- **Changing styling?** → Uses TailwindCSS utility classes directly in JSX

---

## 📄 License

This project is licensed under the MIT License.
import React, { useState, useEffect } from 'react';
import {
  connectWallet,
  getAllParkingSpots,
  getUserBookings,
  formatAddress,
  registerSpot,
  getWalletBalance,
  getOwnerBalance,
  withdrawEarnings
} from './utils/contract';
import { useToast } from './components/Toast';
import SpotCard from './components/SpotCard';
import MyBookingCard from './components/MyBookingCard';
import AnimatedCounter from './components/AnimatedCounter';
import ActivityLog from './components/ActivityLog';
import AdminLogin from './components/AdminLogin';

// Demo spots data for seeding
const DEMO_SPOTS = [
  { location: "Zone A — Level 1", price: "0.01" },
  { location: "Mall Basement B2", price: "0.015" },
  { location: "Airport Terminal 3", price: "0.025" },
  { location: "Downtown Garage P4", price: "0.02" },
  { location: "Stadium East Wing", price: "0.012" },
  { location: "Tech Park — Block C", price: "0.018" },
];

function App() {
  const [account, setAccount] = useState(null);
  const [parkingSpots, setParkingSpots] = useState([]);
  const [userBookings, setUserBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('browse');
  const [isOwner, setIsOwner] = useState(false);
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);

  // New feature states
  const [walletBalance, setWalletBalance] = useState("0");
  const [ownerEarnings, setOwnerEarnings] = useState("0");
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'available' | 'occupied'
  const [refreshKey, setRefreshKey] = useState(0); // For activity log

  // Admin form
  const [newLocation, setNewLocation] = useState('');
  const [newPrice, setNewPrice] = useState('0.01');
  const [seeding, setSeeding] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const toast = useToast();

  useEffect(() => {
    checkConnection();
    // Restore admin auth from session
    if (sessionStorage.getItem('smartpark_admin') === 'true') {
      setIsAdminAuth(true);
    }
  }, []);

  const checkConnection = async () => {
    try {
      if (typeof window !== 'undefined' && window.ethereum) {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          const addr = accounts[0].toLowerCase();
          setAccount(addr);
          await loadData(addr);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!window.ethereum) {
      toast.error("Please install the MetaMask browser extension and refresh this page.", "MetaMask Not Found");
      return;
    }
    try {
      const { address } = await connectWallet();
      const addr = address.toLowerCase();
      setAccount(addr);
      toast.success(`Connected as ${formatAddress(addr)}`, "Wallet Connected");
      try {
        await loadData(addr);
      } catch (dataErr) {
        console.warn("Connected but couldn't load contract data:", dataErr.message);
      }
    } catch (err) {
      console.error("Wallet connection error:", err);
      toast.error(err.message || "Connection rejected", "Connection Failed");
    }
  };

  const handleDisconnect = () => {
    setAccount(null);
    setParkingSpots([]);
    setUserBookings([]);
    setWalletBalance("0");
    setOwnerEarnings("0");
    setIsOwner(false);
    setIsAdminAuth(false);
    sessionStorage.removeItem('smartpark_admin');
    setActiveTab('browse');
    toast.info("Wallet disconnected. Refresh MetaMask to fully reset.", "Disconnected");
  };

  const loadData = async (userAddr) => {
    setLoading(true);
    try {
      const spots = await getAllParkingSpots();
      setParkingSpots(spots.reverse());

      if (userAddr) {
        const bookings = await getUserBookings(userAddr);
        setUserBookings(bookings.reverse());

        const bal = await getWalletBalance(userAddr);
        setWalletBalance(bal);

        const earnings = await getOwnerBalance(userAddr);
        setOwnerEarnings(earnings);

        // For demo: every connected user gets admin access
        setIsOwner(true);
      }

      setRefreshKey(prev => prev + 1);
    } catch (err) {
      console.warn("Could not load contract data:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSpot = async (e) => {
    e.preventDefault();
    if (!newLocation || !newPrice) return;
    try {
      setLoading(true);
      await registerSpot(newLocation, newPrice);
      setNewLocation('');
      setNewPrice('0.01');
      await loadData(account);
      toast.success(`"${newLocation}" registered successfully!`, "Spot Registered");
    } catch (err) {
      console.error(err);
      toast.error(err?.reason || err.message, "Registration Failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    toast.info("Seeding 6 demo spots... Confirm each transaction in MetaMask.", "Seeding Data");
    try {
      for (const spot of DEMO_SPOTS) {
        await registerSpot(spot.location, spot.price);
      }
      await loadData(account);
      toast.success("All 6 demo spots registered!", "Demo Data Ready");
    } catch (err) {
      console.error(err);
      toast.error(err?.reason || err.message, "Seeding Failed");
      await loadData(account); // Reload whatever was seeded
    } finally {
      setSeeding(false);
    }
  };

  const handleWithdraw = async () => {
    setWithdrawing(true);
    try {
      await withdrawEarnings();
      await loadData(account);
      toast.success("Earnings withdrawn to your wallet!", "Withdrawal Complete");
    } catch (err) {
      console.error(err);
      toast.error(err?.reason || err.message || "No funds available", "Withdrawal Failed");
    } finally {
      setWithdrawing(false);
    }
  };

  // Filtered spots
  const filteredSpots = parkingSpots.filter(spot => {
    const matchesSearch = spot.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      spot.id.toString().includes(searchQuery);
    const matchesFilter = filterStatus === 'all' ||
      (filterStatus === 'available' && spot.isAvailable) ||
      (filterStatus === 'occupied' && !spot.isAvailable);
    return matchesSearch && matchesFilter;
  });

  const availableCount = parkingSpots.filter(s => s.isAvailable).length;
  const activeBookingsCount = userBookings.filter(b => b.active).length;

  // ==================== LANDING / CONNECT SCREEN ====================
  if (!account) {
    return (
      <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-[128px]"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-[128px]"></div>

        <div className="z-10 text-center glass-panel p-12 rounded-3xl max-w-lg w-full neon-glow border border-indigo-500/30">
          <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
          </div>
          <h1 className="text-4xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 to-purple-300">
            SmartPark
          </h1>
          <p className="text-slate-400 mb-8 text-lg font-light">
            Decentralized parking ecosystem. Secure your spot on the blockchain.
          </p>
          <button
            onClick={handleConnect}
            className="w-full py-4 px-6 bg-white text-slate-900 text-lg font-semibold rounded-xl hover:bg-slate-200 transition-all active:scale-[0.98] shadow-xl shadow-white/10"
          >
            Connect MetaMask
          </button>
        </div>
      </div>
    );
  }

  // ==================== MAIN DASHBOARD ====================
  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 relative pb-20">
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-[400px] bg-indigo-500/10 blur-[150px] rounded-full"></div>
      </div>

      {/* Navbar */}
      <nav className="glass-panel sticky top-0 z-50 border-x-0 border-t-0 rounded-none bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
            </div>
            <span className="text-xl font-bold tracking-wide">SmartPark</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Wallet Balance */}
            <span className="hidden lg:inline-flex items-center py-1.5 px-4 rounded-full bg-slate-800/80 border border-slate-700 text-sm font-mono text-indigo-300">
              {walletBalance} ETH
            </span>

            {/* Connected Badge */}
            <span className="hidden md:inline-flex items-center py-1.5 px-4 rounded-full bg-slate-800 border border-slate-700 text-sm font-medium text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse"></span>
              {formatAddress(account)}
            </span>

            {/* Disconnect */}
            <button
              onClick={handleDisconnect}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 border border-slate-700 hover:border-rose-500/30 transition-all"
              title="Disconnect Wallet"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </nav>

      {/* Header Stats */}
      <header className="max-w-7xl mx-auto px-6 py-12">
        <h2 className="text-3xl font-bold mb-8">Dashboard Overview</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="glass-panel rounded-2xl p-6">
            <span className="text-slate-400 font-medium mb-1 block">Total Spots</span>
            <span className="text-4xl font-extrabold text-white flex items-baseline gap-2">
              <AnimatedCounter target={availableCount} />
              <span className="text-lg text-slate-500 font-medium">/ {parkingSpots.length}</span>
            </span>
            <span className="text-xs text-emerald-400 mt-1 block">Available</span>
          </div>
          <div className="glass-panel rounded-2xl p-6">
            <span className="text-slate-400 font-medium mb-1 block">My Active Bookings</span>
            <span className="text-4xl font-extrabold text-indigo-400">
              <AnimatedCounter target={activeBookingsCount} />
            </span>
          </div>
          <div className="glass-panel rounded-2xl p-6">
            <span className="text-slate-400 font-medium mb-1 block">My Earnings</span>
            <span className="text-4xl font-extrabold text-amber-400">{parseFloat(ownerEarnings).toFixed(4)}</span>
            <span className="text-xs text-slate-500 mt-1 block">ETH (claimable)</span>
          </div>
          <div className="glass-panel rounded-2xl p-6 flex items-center justify-between">
            <div>
              <span className="text-slate-400 font-medium mb-1 block">Network</span>
              <span className="text-xl font-bold text-white">LocalRPC</span>
            </div>
            <button
              onClick={() => loadData(account)}
              className="w-12 h-12 bg-slate-800 hover:bg-slate-700 rounded-xl flex items-center justify-center transition-colors border border-slate-700"
              title="Refresh Data"
            >
              <svg className={`w-5 h-5 text-slate-300 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <main className="max-w-7xl mx-auto px-6">
        <div className="flex space-x-1 border-b border-slate-800 mb-8 overflow-x-auto no-scrollbar pb-1">
          {[
            { key: 'browse', label: 'Browse Spots' },
            { key: 'bookings', label: 'My Bookings' },
            { key: 'activity', label: 'Activity Log' },
            { key: 'admin', label: '🔒 Admin Panel' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => {
                if (tab.key === 'admin' && !isAdminAuth) {
                  setShowAdminLogin(true);
                } else {
                  setActiveTab(tab.key);
                }
              }}
              className={`px-6 py-3 font-medium text-sm rounded-t-lg transition-colors border-b-2 whitespace-nowrap ${activeTab === tab.key ? 'text-indigo-400 border-indigo-400 bg-indigo-500/5' : 'text-slate-400 border-transparent hover:text-slate-200'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading && <div className="text-center py-20 text-indigo-400 font-medium animate-pulse">Syncing Blockchain Data...</div>}

        {/* ==================== TAB: BROWSE SPOTS ==================== */}
        {!loading && activeTab === 'browse' && (
          <div>
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-4 mb-8">
              <div className="relative flex-1">
                <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search by location or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-900/60 border border-slate-700/50 rounded-xl text-slate-200 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="flex gap-2">
                {['all', 'available', 'occupied'].map(f => (
                  <button
                    key={f}
                    onClick={() => setFilterStatus(f)}
                    className={`px-4 py-3 rounded-xl text-sm font-medium capitalize transition-all border ${filterStatus === f
                        ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                        : 'bg-slate-900/60 text-slate-400 border-slate-700/50 hover:text-slate-200'
                      }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSpots.length > 0 ? (
                filteredSpots.map(spot => (
                  <SpotCard key={spot.id} spot={spot} refreshData={() => loadData(account)} />
                ))
              ) : (
                <div className="col-span-full py-16 text-center text-slate-500 font-medium">
                  {parkingSpots.length === 0
                    ? "No spots registered yet. Ask the admin to seed demo data!"
                    : "No spots match your search."}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB: MY BOOKINGS ==================== */}
        {!loading && activeTab === 'bookings' && (
          <div className="min-h-[400px]">
            {userBookings.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {userBookings.map(b => (
                  <MyBookingCard key={b.id} booking={b} refreshData={() => loadData(account)} />
                ))}
              </div>
            ) : (
              <div className="text-center py-20 glass-panel rounded-2xl">
                <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold mb-2">No bookings yet</h3>
                <p className="text-slate-400">Head over to Browse Spots to reserve one.</p>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB: ACTIVITY LOG ==================== */}
        {!loading && activeTab === 'activity' && (
          <ActivityLog refreshKey={refreshKey} />
        )}

        {/* ==================== TAB: ADMIN PANEL ==================== */}
        {!loading && activeTab === 'admin' && isAdminAuth && (
          <div className="max-w-4xl mx-auto">
            {/* Admin header with logout */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <span className="text-sm text-emerald-400 font-medium">Authenticated</span>
                  <p className="text-xs text-slate-500">admin@smartpark.com</p>
                </div>
              </div>
              <button
                onClick={() => { setIsAdminAuth(false); sessionStorage.removeItem('smartpark_admin'); setActiveTab('browse'); toast.info('Admin session ended.', 'Logged Out'); }}
                className="px-4 py-2 text-sm bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 border border-slate-700 hover:border-rose-500/30 rounded-xl transition-all font-medium"
              >
                Logout Admin
              </button>
            </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

            {/* Register New Spot Card */}
            <div className="p-8 glass-panel rounded-3xl border border-indigo-500/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 bg-indigo-500/10 rounded-bl-2xl">
                <span className="text-xs font-bold text-indigo-400 tracking-wider">OWNER</span>
              </div>
              <h3 className="text-2xl font-bold mb-6">Register a Spot</h3>

              <form onSubmit={handleRegisterSpot} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Physical Location / ID</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    placeholder="e.g. Zone A, Level 2"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Price Per Hour (ETH)</label>
                  <input
                    type="number"
                    required
                    step="0.001"
                    min="0.001"
                    placeholder="0.01"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 shadow-inner font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 mt-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-indigo-500/20 active:scale-95 disabled:opacity-50"
                >
                  Register Spot
                </button>
              </form>
            </div>

            {/* Quick Actions Card */}
            <div className="space-y-6">
              {/* Seed Demo Data */}
              <div className="p-8 glass-panel rounded-3xl border border-emerald-500/20">
                <h3 className="text-xl font-bold mb-2">Seed Demo Data</h3>
                <p className="text-slate-400 text-sm mb-5">Instantly register 6 pre-configured parking spots for demonstration.</p>
                <button
                  onClick={handleSeedDemo}
                  disabled={seeding}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-semibold rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
                >
                  {seeding ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Seeding Spots...
                    </span>
                  ) : 'Seed 6 Demo Spots'}
                </button>
              </div>

              {/* Withdraw Earnings */}
              <div className="p-8 glass-panel rounded-3xl border border-amber-500/20">
                <h3 className="text-xl font-bold mb-2">Withdraw Earnings</h3>
                <p className="text-slate-400 text-sm mb-3">
                  Claimable balance: <span className="text-amber-400 font-bold font-mono">{parseFloat(ownerEarnings).toFixed(4)} ETH</span>
                </p>
                <button
                  onClick={handleWithdraw}
                  disabled={withdrawing || parseFloat(ownerEarnings) === 0}
                  className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-semibold rounded-xl transition-all shadow-lg shadow-amber-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {withdrawing ? 'Withdrawing...' : 'Withdraw to Wallet'}
                </button>
              </div>
            </div>
          </div>
          </div>
        )}
      </main>

      {/* Admin Login Modal */}
      {showAdminLogin && (
        <AdminLogin
          onLogin={() => {
            setIsAdminAuth(true);
            setShowAdminLogin(false);
            setActiveTab('admin');
          }}
          onClose={() => setShowAdminLogin(false)}
        />
      )}
    </div>
  );
}

export default App;
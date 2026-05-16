import React, { useEffect, useState } from 'react';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { api } from '../services/api';
import { Box, Package, Thermometer, Droplets, Info, Search, Filter, ShieldAlert, Lock, Clock, CheckCircle, ChevronRight, Layout } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getAccessTokenPayload } from '../lib/session';

interface WarehouseProduct {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  category: string;
  metadata?: {
    temperature?: number;
    humidity?: number;
    aisle?: string;
    shelf?: string;
  };
}

export default function Warehouse3DPage() {
  const session = getAccessTokenPayload();
  const [products, setProducts] = useState<WarehouseProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<WarehouseProduct | null>(null);
  const [accessStatus, setAccessStatus] = useState<string>("loading"); // loading, none, pending, approved, rejected
  const [justification, setJustification] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [rotation, setRotation] = useState(45);
  const [tilt, setTilt] = useState(60);

  useEffect(() => {
    async function loadWarehouseData() {
      try {
        const data = await api.listProducts('warehouse');
        setProducts(data);
      } catch (e) {
        console.error('Failed to load warehouse data', e);
      } finally {
        setLoading(false);
      }
    }

    async function checkAccess() {
      if (session?.role === 'super_admin') {
        setAccessStatus("approved");
        await loadWarehouseData();
        return;
      }

      try {
        const { status } = await api.getModuleAccessStatus("warehouse");
        setAccessStatus(status);
        
        if (status === "approved") {
          await loadWarehouseData();
        } else {
          setLoading(false);
        }
      } catch (e) {
        console.error('Failed to check warehouse access', e);
        setAccessStatus("none");
        setLoading(false);
      }
    }

    checkAccess();
  }, [session?.role]);

  const handleRequestAccess = async () => {
    setIsSubmitting(true);
    try {
      await api.requestModuleAccess("warehouse", justification);
      setAccessStatus("pending");
    } catch (e) {
      console.error("Failed to request access", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const gridRows = 5;
  const gridCols = 5;

  if (accessStatus === "loading" || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent" />
      </div>
    );
  }

  if (accessStatus !== "approved") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="text-center mb-12">
          <div className="mx-auto h-20 w-20 rounded-3xl bg-brand-blue/10 flex items-center justify-center text-brand-blue mb-6 shadow-glow">
            <Lock className="h-10 w-10" />
          </div>
          <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Warehouse Intelligence</h1>
          <p className="mt-4 text-lg text-slate-500 max-w-2xl mx-auto font-medium">
            Advanced 3D spatial tracking and inventory analytics require specific authorization from the platform administrators.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <Card className="p-8 border-slate-200 dark:border-slate-800">
            {accessStatus === "none" ? (
              <div className="space-y-6">
                <div className="flex items-center gap-3 text-slate-900 dark:text-white mb-4">
                  <ShieldAlert className="h-6 w-6 text-brand-blue" />
                  <h3 className="text-xl font-bold">Request Permission</h3>
                </div>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Submit a request to unlock the 3D Warehouse Visualization tool. Your request will be reviewed by the ChainTrace governance team.
                </p>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Business Justification</label>
                  <textarea
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white min-h-[120px]"
                    placeholder="Briefly describe why your organization needs access to spatial tracking..."
                    value={justification}
                    onChange={(e) => setJustification(e.target.value)}
                  />
                </div>
                <Button 
                  onClick={handleRequestAccess} 
                  disabled={isSubmitting || !justification} 
                  className="w-full h-12 rounded-2xl shadow-glow"
                >
                  {isSubmitting ? "Submitting Request..." : "Submit Access Request"}
                </Button>
              </div>
            ) : accessStatus === "pending" ? (
              <div className="text-center py-8 space-y-6">
                <div className="mx-auto h-16 w-16 rounded-full bg-amber-50 flex items-center justify-center text-amber-500 animate-pulse">
                  <Clock className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">Request Pending Review</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Your request for Warehouse access was submitted and is currently being evaluated.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/20 text-xs text-amber-700 dark:text-amber-400 font-medium">
                  Average review time: 12-24 business hours
                </div>
              </div>
            ) : (
              <div className="text-center py-8 space-y-6">
                <div className="mx-auto h-16 w-16 rounded-full bg-red-50 flex items-center justify-center text-red-500">
                  <ShieldAlert className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">Request Rejected</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Unfortunately, your organization does not currently meet the criteria for advanced warehouse access.
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setAccessStatus("none")} className="w-full">
                  Submit New Request
                </Button>
              </div>
            )}
          </Card>

          <div className="space-y-6">
            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-900 shadow-sm flex items-center justify-center text-brand-blue shrink-0">
                <Box className="h-6 w-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white">Spatial Inventory</h4>
                <p className="text-xs text-slate-500 mt-1">Real-time 3D mapping of product batches across the entire storage floor.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-900 shadow-sm flex items-center justify-center text-emerald-500 shrink-0">
                <Thermometer className="h-6 w-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white">IoT Environmental Tracking</h4>
                <p className="text-xs text-slate-500 mt-1">Live temperature and humidity monitoring per shelf using LoRaWAN sensors.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-900 shadow-sm flex items-center justify-center text-purple-500 shrink-0">
                <Layout className="h-6 w-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white">Zone Management</h4>
                <p className="text-xs text-slate-500 mt-1">Dynamic zone allocation based on product perishability and batch priority.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold text-slate-900 dark:text-slate-100">3D Smart Warehouse</h1>
      <div className="grid gap-6 lg:grid-cols-4">
        {/* Main Warehouse Floor */}
        <div className="lg:col-span-3 space-y-6">
          <Card className="relative min-h-[650px] overflow-hidden bg-gradient-to-br from-slate-900 to-slate-800 p-0 shadow-2xl border-none">
            {/* Warehouse Header Overlay */}
            <div className="absolute top-6 left-6 z-10 flex flex-col gap-2">
              <h2 className="text-2xl font-bold text-white tracking-tight">Zone A-1 Visualization</h2>
              <div className="flex gap-2">
                <Badge variant="success" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20">System Active</Badge>
                <Badge variant="info" className="bg-blue-500/10 text-blue-400 border-blue-500/20">{products.length} Batches Tracked</Badge>
              </div>
            </div>

            {/* Rotation Controls */}
            <div className="absolute top-6 right-6 z-20 flex flex-col gap-3 p-3 rounded-3xl bg-black/20 backdrop-blur-md border border-white/10">
              <div className="flex items-center gap-3">
                <Layout className="h-4 w-4 text-slate-400 rotate-90" />
                <input 
                  type="range" 
                  min="0" 
                  max="360" 
                  value={rotation} 
                  onChange={(e) => setRotation(parseInt(e.target.value))}
                  className="w-24 accent-brand-blue"
                />
                <span className="text-[10px] font-mono text-white/60 w-8">{rotation}°</span>
              </div>
              <div className="flex items-center gap-3">
                <Box className="h-4 w-4 text-slate-400" />
                <input 
                  type="range" 
                  min="30" 
                  max="80" 
                  value={tilt} 
                  onChange={(e) => setTilt(parseInt(e.target.value))}
                  className="w-24 accent-brand-blue"
                />
                <span className="text-[10px] font-mono text-white/60 w-8">{tilt}°</span>
              </div>
              <button 
                onClick={() => { setRotation(45); setTilt(60); }}
                className="text-[10px] uppercase font-bold tracking-widest text-brand-blue hover:text-white transition-colors pt-1 border-t border-white/5"
              >
                Reset Camera
              </button>
            </div>

            {/* Isometric Scene Container */}
            <div className="relative h-[700px] w-full flex items-center justify-center">
              <div className="isometric-scene scale-75 md:scale-90">
                {/* Grid Floor */}
                <div 
                  className="relative isometric-grid origin-center transition-transform duration-300 ease-out"
                  style={{ transform: `rotateX(${tilt}deg) rotateZ(${rotation}deg)` }}
                >
                  <div 
                    className="grid border border-slate-700/50"
                    style={{ 
                      gridTemplateColumns: `repeat(${gridCols}, 80px)`,
                      gridTemplateRows: `repeat(${gridRows}, 80px)`,
                      background: 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)'
                    }}
                  >
                    {Array.from({ length: gridRows * gridCols }).map((_, i) => (
                      <div key={i} className="border border-slate-700/30 w-[80px] h-[80px]" />
                    ))}
                  </div>

                  {/* Render 3D Blocks for Products */}
                  {products.map((product, idx) => {
                    const row = Math.floor(idx / gridCols);
                    const col = idx % gridCols;
                    if (row >= gridRows) return null;

                    return (
                      <IsometricBlock 
                        key={product.id}
                        product={product}
                        row={row}
                        col={col}
                        rotation={rotation}
                        onClick={() => setSelectedItem(product)}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Floor Controls Overlay */}
            <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between">
              <div className="flex gap-4">
                <div className="flex items-center gap-2 text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                  <div className="h-2 w-2 rounded-full bg-emerald-500" /> Optimal
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                  <div className="h-2 w-2 rounded-full bg-amber-500" /> Check Needed
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Info Panel */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Info size={18} className="text-blue-500" />
              <h3 className="font-bold text-slate-900 dark:text-white">Batch Intelligence</h3>
            </div>
            
            <AnimatePresence mode='wait'>
              {selectedItem ? (
                <motion.div
                  key={selectedItem.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Selected Unit</span>
                    <h4 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{selectedItem.productName}</h4>
                    <p className="text-xs text-slate-500">{selectedItem.productId}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-500/5 border border-blue-100 dark:border-blue-500/10">
                      <Thermometer size={14} className="text-blue-600 mb-1" />
                      <span className="block text-[10px] text-slate-400 uppercase font-bold">Temp</span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">22.4°C</span>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-500/5 border border-purple-100 dark:border-purple-500/10">
                      <Droplets size={14} className="text-purple-600 mb-1" />
                      <span className="block text-[10px] text-slate-400 uppercase font-bold">Humidity</span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">45%</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <div className="flex justify-between items-center text-xs mb-2">
                       <span className="text-slate-500">Utilization</span>
                       <span className="font-bold text-slate-900 dark:text-white">{selectedItem.quantity} {selectedItem.unit}</span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 w-[65%]" />
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="py-12 text-center">
                  <Box className="mx-auto text-slate-300 dark:text-slate-700 mb-3" size={48} />
                  <p className="text-sm text-slate-500 italic">Select a storage block to view real-time analytics.</p>
                </div>
              )}
            </AnimatePresence>
          </Card>

          <Card className="p-6 bg-slate-900 text-white border-none overflow-hidden relative">
            <div className="relative z-10">
              <h3 className="font-bold mb-1">Stock Overview</h3>
              <p className="text-xs text-slate-400 mb-4">Total Inventory Value</p>
              <div className="text-3xl font-bold tracking-tighter">$142.8k</div>
              <div className="mt-4 flex items-center gap-2 text-emerald-400 text-xs font-bold">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> +4.2% Optimization
              </div>
            </div>
            <Package className="absolute -bottom-4 -right-4 text-white/5" size={120} />
          </Card>
        </div>
      </div>

      <style>{`
        .isometric-scene {
          perspective: 1200px;
        }
        .isometric-grid {
          transform-style: preserve-3d;
        }
      `}</style>
    </div>
  );
}

function IsometricBlock({ product, row, col, rotation, onClick }: { product: WarehouseProduct, row: number, col: number, rotation: number, onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  const height = Math.min(120, (product.quantity / 500) * 80 + 30);

  return (
    <div 
      className="absolute cursor-pointer transition-all duration-300"
      style={{
        left: col * 80,
        top: row * 80,
        width: 80,
        height: 80,
        transformStyle: 'preserve-3d',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onClick}
    >
      {/* Front Face */}
      <div 
        className={`absolute bg-blue-600/90 border border-white/10 transition-all ${hovered ? 'brightness-125' : ''}`}
        style={{
          width: 80,
          height: height,
          transform: `rotateX(-90deg) translateZ(80px)`,
          transformOrigin: 'bottom',
          bottom: 0
        }}
      />
      {/* Right Face */}
      <div 
        className={`absolute bg-blue-800/90 border border-white/10 transition-all ${hovered ? 'brightness-125' : ''}`}
        style={{
          width: 80,
          height: height,
          transform: `rotateX(-90deg) rotateY(90deg) translateZ(80px)`,
          transformOrigin: 'bottom left',
          bottom: 0,
          left: 0
        }}
      />
      {/* Top Face */}
      <div 
        className={`absolute bg-blue-400 border border-white/20 transition-all flex items-center justify-center ${hovered ? 'brightness-125' : ''}`}
        style={{
          width: 80,
          height: 80,
          transform: `translateZ(${height}px)`,
          boxShadow: hovered ? '0 15px 40px rgba(0,0,0,0.6)' : 'none'
        }}
      >
         <div 
           className="text-[10px] font-bold text-white/50 transition-transform duration-300"
           style={{ transform: `rotateZ(-${rotation}deg)` }}
         >
           {product.productId.slice(-3)}
         </div>
      </div>
    </div>
  );
}

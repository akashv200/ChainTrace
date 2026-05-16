import React, { useState } from 'react';
import { 
  Cpu, 
  PlayCircle, 
  Activity, 
  Terminal,
  Zap,
  Info
} from 'lucide-react';
import Button from "../common/Button";
import Card from "../common/Card";
import { api } from '../../services/api';
import { useToast } from "../common/Toast";

export default function LocalIoTSimulator() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const handleSimulate = async () => {
    setLoading(true);
    addLog("Initializing local simulation cycle...");
    try {
      const result = await api.triggerIoTSimulation() as any;
      addLog(`Success: Generated multi-sensor data at ${new Date(result.timestamp).toLocaleTimeString()}`);
      toast("IoT Simulation Cycle Complete", "success");
    } catch (err: any) {
      addLog(`Error: ${err.message}`);
      toast("Simulation Failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const addLog = (msg: string) => {
    setLogs(prev => [msg, ...prev].slice(0, 5));
  };

  return (
    <Card className="bg-slate-900 border-indigo-500/30">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-500/20 rounded-xl">
            <Cpu className="text-indigo-400" size={20} />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Local IoT Simulator</h3>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">Developer Mode Active</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Connected</span>
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-slate-950 rounded-2xl p-4 border border-white/5">
          <div className="flex items-center gap-2 mb-3 text-slate-400">
            <Info size={14} />
            <span className="text-[10px] font-black uppercase tracking-widest leading-none">Simulation Logic</span>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            This tool bypasses physical MQTT brokers and simulators. It generates synthetic 
            <span className="text-indigo-400 mx-1">Temperature</span> and 
            <span className="text-indigo-400 mx-1">Acceleration</span> data points for all 
            active products in your network, passing them directly through the 
            <span className="text-indigo-400 mx-1">Local AI Engine</span>.
          </p>
        </div>

        <Button 
          onClick={handleSimulate} 
          disabled={loading}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase tracking-widest text-xs h-12 rounded-2xl flex items-center justify-center gap-2"
        >
          {loading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <><Zap size={16} /> Trigger Simulation Cycle</>
          )}
        </Button>

        <div className="bg-black/40 rounded-2xl p-4 font-mono">
          <div className="flex items-center gap-2 mb-3 text-indigo-500">
            <Terminal size={14} />
            <span className="text-[10px] font-black uppercase tracking-widest">Live Output</span>
          </div>
          <div className="space-y-2">
            {logs.length === 0 ? (
              <p className="text-[10px] text-slate-700 italic">Awaiting manual trigger...</p>
            ) : (
              logs.map((log, i) => (
                <p key={i} className="text-[10px] text-slate-400 flex items-start gap-2">
                  <span className="text-slate-600">[{i}]</span> {log}
                </p>
              ))
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

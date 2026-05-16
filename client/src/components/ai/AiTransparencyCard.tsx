import React from 'react';
import { 
  ShieldCheck, 
  MapPin, 
  Clock, 
  Thermometer, 
  Activity, 
  AlertCircle,
  TrendingUp,
  PackageCheck
} from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';

interface Props {
  report: {
    healthScore: number;
    status: string;
    semanticRoute: { current: string; progress: number };
    eta: string;
    telemetry: {
      lastTemperature: number;
      lastAcceleration: number;
    };
    insights: Array<{ title: string; value: string; status: any }>;
  };
}

export default function AiTransparencyCard({ report }: Props) {
  const { healthScore, semanticRoute, eta, telemetry, insights } = report;

  return (
    <Card className="overflow-hidden border-0 bg-slate-900 text-white shadow-2xl">
      {/* Header with Integrity Score */}
      <div className="relative p-6 pb-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-500/20 rounded-xl">
              <ShieldCheck className="text-indigo-400" size={20} />
            </div>
            <h3 className="font-black uppercase tracking-widest text-[10px] text-slate-400">Ledger Integrity</h3>
          </div>
          <Badge variant={healthScore > 80 ? 'success' : 'warning'}>
            {report.status}
          </Badge>
        </div>

        <div className="mt-6 flex items-baseline gap-2">
          <span className="text-5xl font-black tracking-tighter">{healthScore}%</span>
          <span className="text-slate-500 font-bold uppercase text-xs">Trust Score</span>
        </div>
      </div>

      {/* Semantic Route Visualization */}
      <div className="p-6">
        <div className="relative mt-4">
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-1000"
              style={{ width: `${semanticRoute.progress}%` }}
            />
          </div>
          
          <div className="mt-4 flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-400">
                <MapPin size={14} />
                <span className="text-xs font-black uppercase tracking-wide">{semanticRoute.current}</span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">Current Handling Location</p>
            </div>
            <div className="text-right space-y-1">
              <div className="flex items-center gap-2 text-indigo-400 justify-end">
                <Clock size={14} />
                <span className="text-xs font-black uppercase tracking-wide">{eta}</span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">Estimated Delivery</p>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Telemetry Grid */}
      <div className="grid grid-cols-2 gap-px bg-slate-800/50 border-t border-slate-800">
        <div className="p-6 bg-slate-900/50 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-slate-500">
            <Thermometer size={16} />
            <span className="text-[9px] font-black uppercase tracking-widest">Temperature</span>
          </div>
          <span className="text-xl font-bold">{telemetry.lastTemperature.toFixed(1)}°C</span>
        </div>
        <div className="p-6 bg-slate-900/50 flex flex-col gap-2 border-l border-slate-800">
          <div className="flex items-center gap-2 text-slate-500">
            <Activity size={16} />
            <span className="text-[9px] font-black uppercase tracking-widest">G-Force (Shock)</span>
          </div>
          <span className="text-xl font-bold">{telemetry.lastAcceleration.toFixed(2)}G</span>
        </div>
      </div>

      {/* AI Actionable Insights */}
      <div className="p-6 space-y-4">
        <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 border-b border-slate-800 pb-2">AI Diagnostics</h4>
        <div className="grid gap-3">
          {insights.map((insight, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-800/30 border border-white/5">
              <span className="text-xs text-slate-300 font-medium">{insight.title}</span>
              <span className={`text-xs font-black uppercase ${
                insight.status === 'success' ? 'text-emerald-400' : 
                insight.status === 'warning' ? 'text-amber-400' : 'text-indigo-400'
              }`}>{insight.value}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

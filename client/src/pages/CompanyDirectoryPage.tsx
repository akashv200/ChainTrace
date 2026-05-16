import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, MapPin, ExternalLink, Globe, Package, ShieldCheck, Star } from "lucide-react";
import { api, DirectoryCompany } from "../services/api";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import { motion } from "framer-motion";

export default function CompanyDirectoryPage() {
  const [companies, setCompanies] = useState<DirectoryCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const data = await api.listB2bDirectory();
        setCompanies(data);
      } catch (error) {
        console.error("Failed to fetch companies", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCompanies();
  }, []);

  const filteredCompanies = companies.filter(c => 
    (c.company_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.domain || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Business Ecosystem</h1>
            <p className="mt-2 text-lg text-slate-500 font-medium">Discover and connect with verified supply chain partners.</p>
          </div>
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search companies or industries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-2xl border border-slate-200 bg-white shadow-sm focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:bg-slate-900 dark:border-slate-800 dark:text-white"
            />
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-24">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-blue border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredCompanies.map((company) => (
            <motion.div
              key={company.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -5 }}
            >
              <Card className="h-full overflow-hidden flex flex-col border-slate-200 dark:border-slate-800 hover:shadow-xl transition-all group">
                <div className="relative h-32 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  {company.photo_urls && company.photo_urls[0] ? (
                    <img src={company.photo_urls[0]} alt={company.company_name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-brand-blue/10 to-purple-500/10 flex items-center justify-center">
                      <Globe className="h-12 w-12 text-brand-blue/20" />
                    </div>
                  )}
                  <div className="absolute -bottom-6 left-6 h-16 w-16 rounded-2xl bg-white dark:bg-slate-900 p-1 shadow-lg border border-slate-100 dark:border-slate-800">
                    {company.logo_url ? (
                      <img src={company.logo_url} alt="logo" className="w-full h-full object-contain rounded-xl" />
                    ) : (
                      <div className="w-full h-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center rounded-xl">
                        <span className="text-xl font-black text-brand-blue">{company.company_name ? company.company_name[0] : '?'}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-10 px-6 pb-6 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white group-hover:text-brand-blue transition-colors">
                      {company.company_name}
                    </h3>
                    <Badge variant="success" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                      <ShieldCheck className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 text-sm text-slate-500 mb-6 font-medium">
                    <div className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {company.city || 'Global'}, {company.country || 'Registry'}
                    </div>
                    <div className="h-1 w-1 rounded-full bg-slate-300" />
                    <div className="capitalize">{company.domain}</div>
                  </div>

                  <div className="space-y-3 mb-8 flex-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Available Products</p>
                    {company.products && company.products.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {company.products.map(p => (
                          <div key={p.productId} className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                            <Package className="h-3.5 w-3.5 text-brand-blue" />
                            {p.productName}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">No public products listed.</p>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <Link to={`/directory/${company.id}`} className="flex-1">
                      <Button variant="secondary" className="w-full rounded-xl py-3 border-slate-200 dark:border-slate-700">
                        View Profile
                      </Button>
                    </Link>
                    <Link to={`/directory/${company.id}?action=negotiate`}>
                      <Button className="rounded-xl py-3 shadow-glow">
                        Partner Up
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </main>
  );
}

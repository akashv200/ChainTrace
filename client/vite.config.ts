import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173
  },
  build: {
    // Heavy map/3D libraries are intentionally lazy chunks; keep warnings focused on accidental entry bloat.
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;

          if (id.includes("@react-three") || id.includes("three")) {
            return "vendor-3d";
          }
          if (id.includes("mapbox-gl")) {
            return "vendor-map";
          }
          if (id.includes("recharts") || id.includes("d3-")) {
            return "vendor-charts";
          }
          if (id.includes("reactflow") || id.includes("@xyflow")) {
            return "vendor-flow";
          }
          if (id.includes("gsap") || id.includes("framer-motion")) {
            return "vendor-motion";
          }
          if (id.includes("lucide-react")) {
            return "vendor-icons";
          }
          return "vendor";
        }
      }
    }
  }
});

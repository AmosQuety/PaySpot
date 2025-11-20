import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react"; // You might need to add this plugin

export default defineConfig({
  // The 'plugins' array can hold multiple plugins
  plugins: [
    react(), // The standard React plugin for Vite
    tailwindcss(),
  ],

  // The 'server' configuration is a separate property at the same level as 'plugins'
  server: {
    proxy: {
      // This forwards any request starting with /api to your backend
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});

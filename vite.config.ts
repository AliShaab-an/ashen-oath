import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works when hosted from any sub-path (portals).
  base: './',
  build: {
    target: 'es2020',
    // Keep bundled JS apart from public/assets (raw art) so prune-dist can clean the latter.
    assetsDir: 'js',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // Phaser rarely changes -> separate chunk keeps it cache-friendly.
        manualChunks: (id: string) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
  server: { port: 5173 },
});

import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true, // listen on LAN too, useful for phone testing via tunnel
    proxy: {
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      },
    },
  },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The port the development server listens on.
const PORT = 3000;

export default defineConfig({
    plugins: [react()],
    server: {
        port: PORT,
        // Listen on all network interfaces, like the other sample apps.
        host: '0.0.0.0',
        // Stop with an error if the port is busy, instead of using another one.
        strictPort: true,
    },
});

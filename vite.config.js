import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import agentHandler from './api/agent.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (!process.env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
  return {
    plugins: [react(), {
      name: 'local-agent-function',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/') req.url = '/index.html';
          next();
        });
        server.middlewares.use('/api/agent', (req, res, next) => {
          if (req.method !== 'POST') return next();
          agentHandler(req, res);
        });
      }
    }]
  };
});

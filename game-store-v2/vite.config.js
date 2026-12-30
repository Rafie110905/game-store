import { defineConfig } from 'vite';
import pricesHandler from './api/prices.js';

export default defineConfig({
  plugins: [{
    name: 'local-steam-prices',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/prices')) return next();
        const apiResponse = {
          setHeader: (name, value) => res.setHeader(name, value),
          status(code) {
            res.statusCode = code;
            return this;
          },
          json(body) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
            return this;
          }
        };
        try {
          await pricesHandler(req, apiResponse);
        } catch (error) {
          next(error);
        }
      });
    }
  }]
});

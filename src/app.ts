import cors from 'cors';
import express from 'express';
import type { Express } from 'express';
import { login, signup } from './auth-routes.js';

export const SERVICE_NAME = 'resort-website-a-be';

/** Origins allowed to call this API, from the comma-separated CORS_ORIGINS. */
function corsOrigins(): string[] {
  return (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}

export const app: Express = express();

app.use(cors({ origin: corsOrigins() }));
app.use(express.json());

app.post('/auth/signup', (req, res, next) => {
  void signup(req, res).catch(next);
});
app.post('/auth/login', (req, res, next) => {
  void login(req, res).catch(next);
});

// What Render polls, and how anything else knows the service is up.
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

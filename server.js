// fhir-proxy/server.js
// Deploy on Railway / Render / Azure App Service (free tier works)
// Run: npm install express axios && node server.js

const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const FHIR_BASE     = 'https://fhirassist.rsystems.com:481';
const FHIR_EMAIL    = process.env.FHIR_EMAIL    || 'rishabh.raj@rsystems.com';
const FHIR_PASSWORD = process.env.FHIR_PASSWORD || 'rishabhraj';

// ── Auto-refreshing token cache ──────────────────────────
let cachedToken = null;
let tokenExpiry  = 0;

async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry - 300_000) return cachedToken;
  console.log('[proxy] Refreshing FHIR token...');
  const { data } = await axios.post(`${FHIR_BASE}/auth/login`, {
    email: FHIR_EMAIL,
    password: FHIR_PASSWORD
  });
  cachedToken = data.idToken;
  tokenExpiry  = Date.now() + 3_600_000;
  console.log('[proxy] Token refreshed OK');
  return cachedToken;
}

// Forwards ANY FHIR resource GET to your FHIR server with fresh token
app.get('/baseR4/:resource', async (req, res) => {
  try {
    const token   = await getToken();
    const fhirRes = await axios.get(
      `${FHIR_BASE}/baseR4/${req.params.resource}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/fhir+json',
        },
        params: req.query
      }
    );
    res.json(fhirRes.data);
  } catch (err) {
    const status = err.response?.status || 500;
    res.status(status).json(err.response?.data || { error: err.message });
  }
});

app.get('/baseR4/:resource/:id', async (req, res) => {
  try {
    const token   = await getToken();
    const fhirRes = await axios.get(
      `${FHIR_BASE}/baseR4/${req.params.resource}/${req.params.id}`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/fhir+json' },
        params: req.query
      }
    );
    res.json(fhirRes.data);
  } catch (err) {
    res.status(err.response?.status || 500).json(err.response?.data || { error: err.message });
  }
});

app.get('/', (_, res) => res.json({ status: 'FHIR proxy running ✓' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`FHIR proxy on :${PORT}`));

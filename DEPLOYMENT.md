# Deploying LogLens v0.1.0

LogLens v0.1.0 is a **100% client-side static Single-Page Application (SPA)** built with React and Vite. It requires **no backend server, no database, and no environment variables**.

---

## 1. Production Build Verification

Before deploying, verify the static bundle locally:

```bash
npm install
npm test
npm run build
npm run preview
```

Vite outputs the self-contained static bundle into the `dist/` directory.

---

## 2. Deploying to Vercel (Static Website)

When you are ready to publish:

### Option A — Vercel Git Integration (Recommended)
1. Push the reviewed repository to GitHub (`loglens-smart-log-analyzer`).
2. In the Vercel Dashboard, click **Add New → Project** and import the repository.
3. Confirm the auto-detected Vite settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
4. Leave **Environment Variables** empty (none required).
5. Click **Deploy**.

### Option B — Vercel CLI (Manual)
```bash
npx vercel build
npx vercel deploy --prebuilt
```

---

## 3. Recommended Security Headers (Optional `vercel.json`)

Because LogLens processes potentially confidential log files locally in the browser, locking down Content Security Policy (CSP) headers on your static host provides additional defense-in-depth:

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "Referrer-Policy",
          "value": "no-referrer"
        }
      ]
    }
  ]
}
```

Notice `connect-src 'none'` enforces at the browser level that the deployed page cannot transmit uploaded log data over the network.

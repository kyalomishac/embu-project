# ✨ LATTIESE SHOP LTD — POS & Inventory System

**Quality • Affordable • Trusted**
POS + Inventory + M-Pesa + Accounts + Reports — Made for Kenya 🇰🇪

> Built for multi-branch shops: Nyang'oma • Bondo • Siaya • Kisumu • Ugunja • Rang'ala

---

## 🚀 How To Run (2 Minutes)

### Option 1 — Just Double-Click (No M-Pesa)
1. Download / Unzip this project
2. Double-click `index.html`
3. Login with:
   - **Admin:** `admin` / `admin123`
   - **Cashier:** `cashier1` / `cashier123`
   - **Manager:** `manager1` / `manager123`
4. Start selling ✅

> ⚠️ **First time after update:** Press `F12` → Console → paste this once, then reload:
> ```js
> localStorage.removeItem('invDB'); location.reload();
> ```
> This clears old plain-text passwords and loads the new secure version.

### Option 2 — With REAL M-Pesa STK Push
1. Go to folder `mpesa-integration` (if you have it)
2. Run:
   ```bash
   npm install
   npm start
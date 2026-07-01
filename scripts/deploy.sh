#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# FairSplit — deploy helper
#
# GenLayer contracts are deployed through the GenLayer Studio UI (CLI deploy of
# Intelligent Contracts is not the primary path). This script documents the
# exact, repeatable procedure. Follow it top to bottom.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

echo "FairSplit deployment procedure"
echo "=============================="
echo
echo "1. Open GenLayer Studio:   https://studio.genlayer.com/run-debug"
echo "2. Settings → Reset Storage → Confirm."
echo "3. Hard refresh the tab (Cmd+Shift+R / Ctrl+Shift+F5)."
echo
echo "4. SANITY CHECK (recommended):"
echo "   - Upload contracts/storage_test.py"
echo "   - Deploy it. Click the tx in the sidebar and confirm Result: SUCCESS."
echo "   - This proves your Studio environment is healthy before the real deploy."
echo
echo "5. DEPLOY THE CONTRACT:"
echo "   - Upload contracts/fair_split.py"
echo "   - Click Deploy (constructor takes no arguments)."
echo "   - Click the deploy tx in the sidebar and confirm Result: SUCCESS."
echo "   - Copy the deployed contract address."
echo
echo "6. WIRE THE FRONTEND:"
echo "   - cd frontend && cp .env.example .env"
echo "   - Set VITE_CONTRACT_ADDRESS=<the address you copied>"
echo
echo "7. RUN LOCALLY:   cd frontend && npm install && npm run dev"
echo "8. DEPLOY LIVE:   push to GitHub, import into Vercel, set VITE_CONTRACT_ADDRESS"
echo "                  in Vercel Project → Settings → Environment Variables."
echo
echo "Done."

# KrishiMitra AI — WhatsApp Crop Doctor & Agri-Expert Portal (MERN)

Farmers interact **exclusively on WhatsApp** (zero app installation). Agricultural experts and admins monitor outbreaks, review low-confidence cases, and reply directly to farmers' WhatsApp from the **React Dashboard**.

## Key Features
1. **Voice-First & Multilingual Support:** Farmers send text or `.ogg` voice notes in Hindi/Hinglish/regional dialects; Gemini multimodal understands audio and replies concisely.
2. **Weather-Aware Spray Advisory:** Open-Meteo 48-hour forecast checks rain probability & wind speed from the farmer's pinned WhatsApp location.
3. **Blurry Photo Gatekeeper + Desi/Chemical Remedies:** Rejects blurry/non-crop photos politely; otherwise provides both organic and chemical solutions.
4. **Acre/Bigha Dosage Calculator:** Parses acre/bigha inputs and computes 15L pump counts, ml quantity, and INR cost estimates.
5. **Human-in-the-Loop Expert Queue:** Cases with AI confidence < 70% escalate to the React Expert Queue; expert replies dispatch straight to WhatsApp.
6. **Regional Outbreak Radar (`2dsphere`):** Flags 15 km clusters with >= 3 similar cases in 7 days and visualizes them on an interactive Leaflet map.
7. **Automated 4-Day Recovery Follow-Up (`node-cron`):** Daily job checks in on previous diagnoses and compares recovery photos.

## Setup & Run

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Fill MONGODB_URI, WHATSAPP_*, GEMINI_API_KEY, CLOUDINARY_* in server/.env
npm install
npm run seed   # Creates admin@krishimitra.in / Admin@123 + MP sample outbreak cases
npm run dev    # Runs on http://localhost:5000
```

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev    # Runs on http://localhost:5173
```

### 3. Live WhatsApp Webhook (ngrok)
```bash
ngrok http 5000
```
Set Callback URL in Meta Developers Dashboard -> WhatsApp -> Configuration to:
`https://<your-ngrok-domain>/api/webhook` with your `WHATSAPP_VERIFY_TOKEN` and subscribe to `messages`.

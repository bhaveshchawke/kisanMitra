# Project Specification: KrishiMitra AI — WhatsApp Crop Doctor & Agri-Expert Platform (MERN Stack)

## 1. Project Overview
Full-stack MERN application where farmers interact **exclusively via WhatsApp** (zero app installation required), while agricultural experts and admins monitor regional outbreaks and handle complex cases via a **React Web Dashboard** styled in an editorial botanical aesthetic (warm mineral sage `#DCE0D5`, deep forest green `#132211`, fresh chartreuse lime `#C7EC6B`, tight-tracked grotesque typography, pill CTAs, and crisp flat borders).

### Core Differentiation (Unique Features)
1. **Voice-First & Multilingual Support:** Farmers can send WhatsApp text OR `.ogg` voice notes in Hindi, Hinglish, regional dialects, or English. The backend understands audio via Gemini multimodal API and replies in simple, farmer-friendly Hinglish/Hindi (plus optional voice/audio reply support).
2. **Weather-Aware Spray Advisory:** When a farmer shares their WhatsApp location pin, store GeoJSON coordinates and check the next 48-hour rain and wind forecast using Open-Meteo API (no API key required). Warn farmers NOT to spray pesticides if rain probability >= 50% or wind speed is high.
3. **Blurry Image Gatekeeper & Structured AI Diagnosis:** Analyze crop photos with Gemini Vision. If blurry or not a plant/crop, ask for a clearer close-up photo. Otherwise, return structured diagnosis with both **Organic/Desi remedies** and **Chemical remedies**.
4. **Acre/Bigha Dosage Calculator:** Ask the farmer for field size (e.g., "2 acre" or "3 bigha") and calculate total 15L water pumps needed, approximate pesticide quantity, and estimated cost range in INR (₹).
5. **Human-in-the-Loop Escalation:** If AI confidence score < 70%, mark case as `needs_expert`, notify the farmer that an agri-expert is reviewing their photo, and surface the case in the React Expert Dashboard. Expert replies sent from React automatically go to the farmer's WhatsApp.
6. **Regional Outbreak Radar (Geo-Spatial Heatmap):** Use MongoDB `2dsphere` geospatial queries to detect when >= 3 similar crop disease cases occur within a 15 km radius in the last 7 days. Visualize hotspots on an interactive Leaflet map and trigger preventive WhatsApp alerts.
7. **Automated Recovery Follow-up Loop:** Daily `node-cron` job checks cases diagnosed 4–5 days ago and sends follow-up recovery check-ins (supporting WhatsApp template/text fallback cleanly).

## 2. Monorepo Structure
```
CropDoctor/
├── PROJECT_SPEC.md
├── server/
│   ├── src/
│   │   ├── config/             # db.js, cloudinary.js, gemini.js
│   │   ├── models/             # Farmer.js, CropCase.js, MessageLog.js, AdminUser.js
│   │   ├── middleware/         # authMiddleware.js
│   │   ├── routes/             # webhookRoutes.js, dashboardRoutes.js, authRoutes.js
│   │   ├── controllers/        # webhookController.js, expertController.js, analyticsController.js, authController.js
│   │   ├── services/           # whatsappService.js, aiVisionService.js, weatherService.js, dosageService.js, outbreakService.js
│   │   ├── jobs/               # followUpCron.js
│   │   ├── scripts/            # seedData.js
│   │   └── app.js
│   ├── .env.example
│   └── package.json
└── client/
    ├── src/
    │   ├── components/         # Layout, StatCard, CaseCard, ReplyModal, OutbreakMap
    │   ├── pages/              # Overview, ExpertQueue, OutbreakHeatmap, FarmerDirectory, Login
    │   ├── context/            # AuthContext.jsx
    │   ├── services/           # api.js
    │   ├── App.jsx
    │   └── index.css
    ├── .env.example
    └── package.json
```

## 3. UI Design System (Editorial Botanical Theme)
- **Canvas Background:** `#DCE0D5` (Warm Mineral Sage)
- **Surface / Card White:** `#F3F5EF` / `#FFFFFF`
- **Primary Dark / Ink / Primary Buttons:** `#132211` (Deep Forest Green)
- **Hero Highlight Accent:** `#C7EC6B` (Fresh Chartreuse Lime)
- **Typography:** Space Grotesk / Plus Jakarta Sans (Display) + Inter (Body), tight display tracking (`-0.03em`), pill-shaped action buttons (`rounded-full`), thin dark crisp borders (`1px solid #132211`).

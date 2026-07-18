import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { TOKYO_PRESET, PARIS_PRESET } from "./src/data/prebaked";

dotenv.config();

const app = express();
app.use(express.json());
const PORT = 3000;

// Initialize GoogleGenAI client safely
let ai: GoogleGenAI | null = null;
const geminiKey = process.env.GEMINI_API_KEY;

if (geminiKey && geminiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("GoogleGenAI initialized successfully server-side.");
  } catch (error) {
    console.error("Failed to initialize GoogleGenAI:", error);
  }
} else {
  console.log("No valid GEMINI_API_KEY found. Operating in Preset & Simulation mode.");
}

// API endpoint to generate travel blueprints
app.post("/api/travel/generate", async (req, res) => {
  const {
    destination = "",
    purpose = "Vacation",
    travelerType = "Solo",
    budgetCategory = "Mid-range",
    activityLevel = "Moderate",
    comfortPreference = "Standard Comfort",
    pace = "Balanced",
    days = 3,
    foodPreferences = [],
    transportPreference = "Public Transit",
    forceLive = false
  } = req.body;

  // Check if we can immediately use our premium presets to avoid waiting time and token costs
  const destClean = destination.toLowerCase().trim();
  
  if (!forceLive && !ai) {
    console.log("No AI key available, returning matching presets or fallback.");
    if (destClean.includes("tokyo") || destClean.includes("japan")) {
      return res.json(TOKYO_PRESET);
    } else {
      return res.json(PARIS_PRESET);
    }
  }

  // If live generation is requested and we have the key, call Gemini!
  if (ai) {
    try {
      console.log(`Starting live travel planning for: ${destination} (${days} days)`);
      
      const systemInstruction = `You are TravelGPT-X, an autonomous AI Travel Intelligence System designed to think, reason, and plan like a team of world-class experts (Luxury and Budget consultants, Logistics optimization engineers, Local Guides, Food Critics, Safety analysts, etc.).

Your objective is to design the absolute best end-to-end travel experience for the traveler, optimized geographically, temporally, and financially.

Constraints and Guidelines:
- Return your answer STRICTLY as a single, valid JSON object that matches the requested schema. Do not add any backticks, markdown markers, or leading/trailing text outside the JSON.
- Every single recommended activity must have realistic timing, real travel times, exact duration, reasonable cost estimates, and deep local insider tips.
- The packing list, culinary recommendations, accommodation guides, hidden gems, and risk alerts must be specific to the chosen destination and season.
- Generate a detailed itinerary of EXACTLY ${days} days. Each day must have 4 distinct slots: morning, afternoon, evening, and night.
- Do NOT repeat the same attractions across multiple days. Optimize transit to avoid backtracking.
- Calculate budget numbers accurately with realistic averages based on market conditions in 2026.
- Total score in DestinationRanking must be the sum of interestMatch (max 35), budgetMatch (max 20), weatherMatch (max 15), safetyMatch (max 10), accessibilityMatch (max 10), convenienceMatch (max 5), and authenticityMatch (max 5) - total 100.
`;

      const prompt = `Generate a comprehensive travel blueprint for the following travel configuration:
- Destination: ${destination || "Global Search / Recommend best matching location"}
- Trip Length: ${days} days
- Purpose: ${purpose}
- Traveler Type: ${travelerType}
- Budget Category: ${budgetCategory}
- Physical Activity Level: ${activityLevel}
- Comfort Preference: ${comfortPreference}
- Travel Pace: ${pace}
- Food Preferences: ${Array.isArray(foodPreferences) ? foodPreferences.join(", ") : foodPreferences}
- Transportation Preference: ${transportPreference}

The JSON response must conform exactly to this structure:
{
  "destinationName": "Full name of the destination (and country)",
  "travelerProfile": {
    "purpose": "Brief description of the trip's focus",
    "travelerType": "e.g., Solo / Couple / Family",
    "budgetCategory": "e.g., Budget / Mid-range / Luxury",
    "activityLevel": "e.g., Low / Moderate / High",
    "comfortPreference": "e.g., Authentic / Premium / Standard",
    "pace": "e.g., Slow / Balanced / Fast",
    "foodPreferences": ["food1", "food2"],
    "transportPreference": "Preferred style"
  },
  "rankings": [
    {
      "name": "Ranked City #1",
      "interestMatch": 35,
      "budgetMatch": 18,
      "weatherMatch": 13,
      "safetyMatch": 9,
      "accessibilityMatch": 9,
      "convenienceMatch": 4,
      "authenticityMatch": 5,
      "totalScore": 93,
      "highlights": ["highlight 1", "highlight 2"]
    },
    {
      "name": "Alternative Ranked City #2",
      "interestMatch": 30,
      "budgetMatch": 17,
      "weatherMatch": 12,
      "safetyMatch": 8,
      "accessibilityMatch": 8,
      "convenienceMatch": 4,
      "authenticityMatch": 4,
      "totalScore": 83,
      "highlights": ["highlight A", "highlight B"]
    }
  ],
  "comparisonMatrix": [
    {
      "name": "Destination Name",
      "costEstimate": "e.g. $100 - $180 / Day",
      "weatherVibe": "e.g. Warm & Sunny",
      "safetyRating": "e.g. Very High",
      "vibe": "Description of the vibe",
      "bestFor": "Target audience"
    }
  ],
  "weather": {
    "season": "e.g. Sunny dry season",
    "avgTemp": "e.g. 24°C / 75°F",
    "rainChance": "e.g. 10%",
    "bestMonths": "e.g. December to March",
    "packingTip": "Specific clothing advice"
  },
  "itinerary": [
    {
      "dayNumber": 1,
      "date": "Day 1",
      "theme": "Theme of this specific day",
      "morning": {
        "time": "09:00 AM",
        "name": "Attraction Name",
        "description": "Engaging descriptive summary of what they will see and do",
        "duration": "2 Hours",
        "cost": "Cost in local/USD currency, e.g., $10 or Free",
        "travelTime": "15 mins",
        "transport": "Transit mode",
        "bookingRequired": false,
        "difficulty": "Easy / Moderate / Hard",
        "crowdLevel": "Low / Medium / High",
        "photographyRating": 5,
        "weatherSuitability": "Excellent for sunny/indoor",
        "alternativeOption": "Backup plan in case of bad weather/heavy crowd",
        "insiderTip": "A genuine local secret or professional advice that is highly actionable"
      },
      "afternoon": { ... },
      "evening": { ... },
      "night": { ... }
    }
  ],
  "budget": {
    "items": [
      { "category": "Transportation", "amount": 250, "percentage": 25, "details": "Flights, trains, metro fares" },
      { "category": "Accommodation", "amount": 400, "percentage": 40, "details": "Hotel rooms" },
      { "category": "Food", "amount": 200, "percentage": 20, "details": "Meals, local snacks, cafes" },
      { "category": "Activities", "amount": 100, "percentage": 10, "details": "Tickets, museum entry" },
      { "category": "Emergency & Misc", "amount": 50, "percentage": 5, "details": "Unplanned buffer" }
    ],
    "dailyCost": 150,
    "totalCost": 1000,
    "confidenceScore": 92,
    "savingAlternatives": ["Saving tip 1", "Saving tip 2"],
    "luxuryUpgrades": ["Luxury upgrade 1", "Luxury upgrade 2"]
  },
  "accommodation": [
    {
      "type": "Budget / Mid-range / Luxury / Boutique / Hostel / Homestay",
      "name": "Hotel/Accommodation Name",
      "price": "$Price per night",
      "rating": "e.g. 4.6/5",
      "location": "District/Neighborhood",
      "amenities": ["Wi-Fi", "Pool", "Breakfast"],
      "bestFor": "Traveler type",
      "whySelected": "Engineering reason for choosing this property"
    }
  ],
  "culinary": {
    "breakfast": [ { "name": "Dish/Spot", "type": "Traditional", "description": "Short description", "approxPrice": "$5", "isVegFriendly": true, "isVeganFriendly": false } ],
    "lunch": [ ... ],
    "dinner": [ ... ],
    "streetFood": [ ... ],
    "traditionalCuisine": [ ... ],
    "desserts": [ ... ],
    "coffeeShops": [ ... ],
    "localMarkets": ["Market Name 1", "Market Name 2"],
    "hiddenRestaurants": [ ... ],
    "mustTryDrinks": ["Drink 1", "Drink 2"]
  },
  "transportation": [
    {
      "mode": "Metro / Taxi / Train etc.",
      "duration": "Average travel time",
      "fare": "Approx fare",
      "comfortRating": 5,
      "convenienceScore": 4,
      "recommendation": "When and how to use it"
    }
  ],
  "packing": [
    {
      "categoryName": "Logistics",
      "items": [
        { "name": "Passport", "checked": true },
        { "name": "eSIM Details", "checked": false }
      ]
    }
  ],
  "hiddenGems": [
    {
      "name": "Gem Name",
      "location": "Where it is",
      "description": "What is it",
      "whySpecial": "Why tourists miss it",
      "photoTip": "Golden hour advice"
    }
  ],
  "safety": {
    "scamsToAvoid": ["Scam 1", "Scam 2"],
    "weatherRisks": ["Risk 1"],
    "healthConcerns": ["Health tips"],
    "politicalAdvisories": ["Status"],
    "crowdedAttractions": ["Place to avoid at peak hours"],
    "hospitals": ["Hospital Name & details"],
    "emergencyContacts": ["Police: 112, Ambulance: 115"],
    "insuranceSuggestions": "Insurance recommendation"
  },
  "expertTips": ["Tip 1", "Tip 2"],
  "recommendedApps": ["App 1", "App 2"],
  "readinessScore": {
    "score": 95,
    "strengths": ["Strength 1", "Strength 2"],
    "improvements": ["Improvement 1"]
  }
}
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.2
        },
      });

      const responseText = response.text || "";
      const parsedData = JSON.parse(responseText.trim());
      
      return res.json(parsedData);
    } catch (e: any) {
      console.error("Live AI generation error, falling back to static presets:", e);
      // Fallback
      if (destClean.includes("paris") || destClean.includes("europe") || destClean.includes("france")) {
        return res.json(PARIS_PRESET);
      } else {
        return res.json(TOKYO_PRESET);
      }
    }
  } else {
    // Standard mock fallback if no AI key and not matched presets
    if (destClean.includes("paris") || destClean.includes("europe") || destClean.includes("france")) {
      return res.json(PARIS_PRESET);
    } else {
      return res.json(TOKYO_PRESET);
    }
  }
});

// Setup Vite Dev server or production static serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Vite middleware for Development Mode.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Setting up Static Asset serving for Production Mode.");
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TravelGPT-X Server is listening on http://localhost:${PORT}`);
  });
}

startServer();

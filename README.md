# Resell Scanner

Expo React Native MVP for spotting profitable resale opportunities.

## What is included

- Email auth with Firebase Auth, plus local demo fallback when keys are missing
- Home screen with product search, scan entry, and trending profitable items
- Product analysis screen with buy price, resale price, profit, ROI, and BUY/SKIP style verdict
- Mock pricing engine simulating Facebook Marketplace, Vinted, and Sbazar comps
- Saved scan history and favorites
- Free plan daily scan limit plus mock premium paywall
- Optional mock Node backend for future scraping/pricing expansion
- Light and dark mode friendly UI

## Project structure

```text
ResellScanner/
├── App.tsx
├── app.json
├── package.json
├── .env.example
├── backend/
│   ├── package.json
│   └── server.js
└── src/
    ├── components/
    ├── config/
    ├── constants/
    ├── context/
    ├── hooks/
    ├── navigation/
    ├── screens/
    ├── services/
    ├── types/
    └── utils/
```

## Core pricing function

The MVP price engine lives in `src/services/pricing.ts`.

```ts
getMarketPrices(productName) => {
  avgBuyPrice,
  avgSellPrice,
  marketplaces
}
```

It uses seeded mock data for known products and generated marketplace comps for everything else.

## Firebase setup

1. Create a Firebase project.
2. Enable `Authentication -> Email/Password`.
3. Enable `Firestore Database`.
4. Copy `.env.example` to `.env`.
5. Fill in:

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

### Firestore data shape

- `users/{uid}`
- `users/{uid}/history/{analysisId}`
- `users/{uid}/favorites/{analysisId}`

If Firebase keys are not added, the app still works in local MVP demo mode using AsyncStorage.

## How to run

1. Open a terminal in `/Users/tomasdobias/Documents/New project/ResellScanner`
2. Install dependencies:

```bash
npm install
```

3. Start Expo:

```bash
npm start
```

4. Press:
- `i` for iOS simulator
- `a` for Android emulator
- or scan the QR code with Expo Go

## Optional backend

Use the mock backend if you want a separate pricing endpoint now and real scraping later.

1. Open a second terminal in `/Users/tomasdobias/Documents/New project/ResellScanner/backend`
2. Install backend dependencies:

```bash
npm install
```

3. Start the server:

```bash
npm start
```

4. Example endpoint:

```bash
http://localhost:4000/prices?productName=Nike%20Dunk%20Low%20Panda
```

## MVP notes

- Daily free scan limit is set in `src/constants/mockData.ts`
- Premium upgrade is mocked and flips the user profile to unlimited scans
- Notifications are represented as in-app hot deal prompts for this MVP
- Camera barcode scanning uses Expo Camera
- Product photo input uses Expo Image Picker

## Next upgrades

- Replace mock pricing with marketplace APIs or scraping workers
- Add push notifications with Expo Notifications
- Add image recognition for item naming from photos
- Add fee/shipping deductions for more realistic net profit

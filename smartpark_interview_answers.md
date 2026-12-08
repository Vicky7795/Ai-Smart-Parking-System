# 🅿️ SmartPark — Interview Answer Guide
> Based on a complete code analysis of your actual project. Every answer is grounded in real code.

---

## 1. System Architecture — What is it and where is the "AI"?

### How to Answer:

> "SmartPark is a full-stack web application with two roles: **Admin** and **User**. The architecture is three-tiered — React frontend, a Node.js/Spring Boot backend, and MongoDB as the database."

### Architecture Breakdown:

```
┌──────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                  │
│  UserDashboard → ParkingView → SlotBooking → Ticket       │
│  AdminDashboard → ParkingForm → SlotDrawer → SlotManager │
└────────────────────────┬─────────────────────────────────┘
                         │ REST API (JSON over HTTP, Axios)
        ┌────────────────┴────────────────┐
        │  Node.js (Express) Backend       │   ← Primary backend
        │   /api/auth  /api/parking        │
        │   /api/booking  /api/payment     │
        └────────────────┬────────────────┘
                         │
        ┌────────────────┴────────────────┐
        │    Spring Boot (Java) Backend    │   ← Parallel backend (same APIs)
        │  AuthController, ParkingController│
        │  BookingController, PaymentController│
        └────────────────┬────────────────┘
                         │
                  ┌──────┴──────┐
                  │  MongoDB     │
                  │ Users/Slots  │
                  │ ParkingAreas │
                  │ Bookings     │
                  └─────────────┘
```

### Where is the "AI"?

**The AI is in `SlotManager.jsx`.** The system uses **TensorFlow.js + COCO-SSD (Common Objects in Context - Single Shot MultiBox Detector)** — a pre-trained object detection model — to automatically detect whether a parking slot is occupied or empty by analyzing a live CCTV feed.

**Exact logic (from your code):**
```javascript
import '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

// Loads the model once
modelRef.current = await cocoSsd.load();

// Runs every 3 seconds
detectionIntervalRef.current = setInterval(runDetection, 3000);
```

**Detection pipeline:**
1. A hidden `<img>` tag fetches the live CCTV frame via a proxy endpoint (`/api/parking/proxy-stream`) to bypass CORS.
2. COCO-SSD runs `.detect()` on that image and returns bounding boxes with confidence scores.
3. Any object with confidence > 0.35 is treated as an "obstacle" (car, person, bottle — anything, so you can demo without a real car).
4. A **Ray-Casting / Point-in-Polygon algorithm** (`isPointInPolygon`) checks if the center of any detected bounding box falls inside a slot's polygon coordinates.
5. If an object is inside the polygon → slot is marked **occupied**; otherwise → **empty**.
6. The status update is pushed to MongoDB via `PUT /api/parking/:id/slots/:slotId/status`.

**Algorithm name:** Ray-casting algorithm for Point-in-Polygon detection.

---

## 2. Remote Slot Availability — How Does It Work in Real Time?

### How to Answer:

> "The frontend uses **HTTP polling every 3 seconds** — not WebSockets. The `ParkingView` component calls `GET /api/parking/:id` on a fixed interval, which returns the full parking area including all slots and their current statuses from MongoDB."

### Exact Code (`ParkingView.jsx`):
```javascript
useEffect(() => {
  fetchParkingArea();
  const interval = setInterval(fetchParkingArea, 3000); // polls every 3 seconds
  return () => clearInterval(interval);                  // cleanup on unmount
}, [id]);
```

### Flow:
```
User opens ParkingView
    ↓
GET /api/parking/:id  (every 3 seconds)
    ↓
Backend queries MongoDB → returns { parkingArea + slots[] with statuses }
    ↓
React re-renders the slot grid with latest status
    ↓
Green = empty, Red = occupied, Gray = reserved
```

### Why polling and not WebSockets?
> "For a parking application with ~3 second refresh needs, polling is simpler to implement and sufficient. WebSockets would add complexity. Since the AI model also runs every 3 seconds on the admin side, the data change frequency matches the polling interval on the user side."

---

## 3. Razorpay Integration — Payment Flow

### How to Answer:

> "Razorpay is integrated using their JavaScript SDK on the frontend and their REST API on the backend. The payment flow is: create order → open Razorpay checkout → on success verify signature → create booking."

### Exact 5-Step Flow:

```
STEP 1: User selects a slot + date → clicks "Pay ₹X & Book"
         ↓
STEP 2: POST /api/payment/create-order  { amount, currency: 'INR', receipt }
        Backend (Node.js / Spring Boot) calls Razorpay API:
          amount × 100  (converts ₹ to paise — Razorpay requirement)
        Returns: { order_id, amount, currency }
         ↓
STEP 3: GET /api/payment/key → fetches Razorpay key_id for frontend
        new window.Razorpay(options).open()  ← opens the payment modal
         ↓
STEP 4: User pays → Razorpay calls handler() with:
        { razorpay_order_id, razorpay_payment_id, razorpay_signature }
         ↓
STEP 5: POST /api/payment/verify
        Backend computes HMAC-SHA256:
          expectedSignature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
        Compares with razorpay_signature
        If match → payment is authentic
         ↓
STEP 6: POST /api/booking  { slotId, parkingAreaId, paymentId, orderId, amount }
        Slot status → 'reserved', Booking created in MongoDB
```

### No webhook in this project:
> "This project does **not use Razorpay webhooks**. Instead, signature verification is done synchronously in the payment success callback on the frontend. This is the standard Razorpay client-side integration pattern. For a production system, webhooks would be added for reliability."

### Java equivalent (Spring Boot):
The Java backend in `PaymentController.java` implements the same logic using:
- `RazorpayClient` from `com.razorpay` library
- `javax.crypto.Mac` with `HmacSHA256` for signature verification

---

## 4. Navigation to Parking Location

### How to Answer:

> "Navigation uses the **Google Maps Directions API via a deep link**, not an embedded map or static directions. When the user clicks 'Navigate to Parking', the app opens Google Maps in a new tab with the destination set to the parking area's lat/lng coordinates."

### Exact Code (`ParkingView.jsx`):
```javascript
const openNavigation = () => {
  if (parkingArea?.location) {
    const { lat, lng } = parkingArea.location;
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
      '_blank'
    );
  }
};
```

### Data model (`ParkingArea`):
```javascript
location: {
  address: String,  // "MG Road, Bangalore"
  lat: Number,      // 12.9716
  lng: Number       // 77.5946
}
```

### Why this approach?
> "The admin provides the lat/lng when creating a parking area. This link-based approach works on all devices — on mobile it auto-opens Google Maps or any default navigation app. It requires no Google Maps API key billing, since it's just a URL redirect, not an embedded map."

---

## 5. Biggest Challenge and How You Solved It

### How to Answer (choose one or combine):

**Challenge 1 — CORS on CCTV Stream:**
> "The biggest technical challenge was fetching a live MJPEG CCTV stream from the browser for AI detection. Browsers block cross-origin video/image streams (CORS). I solved this by building a **server-side proxy endpoint** (`GET /api/parking/proxy-stream?url=...`) in Node.js. The server fetches the CCTV stream and pipes it to the frontend, bypassing CORS entirely. I also had to ensure this route was defined before `/:id` in Express, otherwise Express would treat 'proxy-stream' as a MongoDB ObjectId and crash."

From `parking.js`:
```javascript
router.get('/proxy-stream', (req, res) => {
  const streamUrl = req.query.url;
  const client = streamUrl.startsWith('https') ? https : http;
  const proxyReq = client.get(streamUrl, (stream) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    stream.pipe(res); // stream the CCTV feed to the browser
  });
});
```

**Challenge 2 — Slot Coordinate Mapping:**
> "Another challenge was mapping the AI bounding boxes (from CCTV image pixels) to the polygon coordinates drawn in the Slot Drawer (which were scaled to a max width of 800px). I had to compute a `scaleFactor = 800 / imgWidth` and apply it to the detected bounding box centers before running the point-in-polygon check."

**Challenge 3 — Dual Backend:**
> "The project has two backends — Node.js and Spring Boot — exposing identical REST APIs. Managing identical business logic in two languages required careful coordination."

---

## 6. Tech Stack — How Frontend Talks to Backend

### How to Answer:

> "The frontend is built with **React 19 + Vite**, using **React Router v7** for routing and **Axios** for all HTTP calls. It communicates with the backend via **REST APIs**, all exchanging data in **JSON format**. Authentication is handled with **JWT Bearer tokens** stored in React Context (localStorage)."

### Full Tech Stack:

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, React Router v7 |
| HTTP Client | Axios |
| Styling | Vanilla CSS (custom design system) |
| AI/ML | TensorFlow.js, COCO-SSD |
| QR Code | qrcode.react |
| Primary Backend | Node.js + Express.js |
| Alternate Backend | Spring Boot (Java) |
| Auth | JWT (jsonwebtoken / Spring Security) |
| Database | MongoDB (Mongoose ODM / Spring Data MongoDB) |
| Payments | Razorpay (Node SDK + Java SDK) |
| Build Tool | Vite (frontend), Maven (Java backend) |

### How the Frontend talks to the Backend:
```javascript
// Every API call uses Axios with a JWT Bearer token
axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

// Example REST call:
const res = await axios.get('/api/parking');           // GET all parking areas
const res = await axios.post('/api/booking', { ... }); // POST create booking
```

### API Routes:
```
POST   /api/auth/register      → Register user
POST   /api/auth/login         → Login, returns JWT
GET    /api/parking            → Get all parking areas + slot counts
GET    /api/parking/:id        → Get parking area + all slots
POST   /api/parking/:id/slots  → Admin: save slot coordinates
PUT    /api/parking/:id/slots/:slotId/status → AI updates slot status
POST   /api/payment/create-order → Create Razorpay order
POST   /api/payment/verify     → Verify payment signature
POST   /api/booking            → Create booking after payment
GET    /api/booking/my         → User's booking history
```

---

## 7. Group or Solo? Your Contribution?

### How to Answer (if solo):

> "This is an individual project. I designed and built the entire system end-to-end — from database schema design to frontend UI, REST API backend, AI integration, and Razorpay payment flow."

### If it's a group project, highlight your specific parts:
> "My primary contributions were:
> - **AI detection module** — integrating TensorFlow.js COCO-SSD with the CCTV feed and building the point-in-polygon slot detection logic
> - **Canvas-based Slot Drawer** — custom HTML5 Canvas polygon drawing tool for admins to map slot boundaries
> - **Razorpay payment integration** — full order → payment → verify → booking flow
> - **Dual backend** — porting the Node.js Express backend to Spring Boot Java"

---

## 8. How Canvas is Implemented (SlotDrawer)

### How to Answer:

> "The Slot Drawer (`SlotDrawer.jsx`) uses the HTML5 Canvas API to let admins draw polygon boundaries over the CCTV image. Each slot is defined as a set of (x, y) pixel coordinates forming a polygon."

### Step-by-step:
1. **Background**: The CCTV image (or a dark grid pattern) is loaded and drawn as the canvas background using `ctx.drawImage(bgImage, ...)`.
2. **Admin drawing flow**:
   - Admin enters a slot number (e.g., "A1") → clicks "Start Drawing"
   - Each click on the canvas adds an `{x, y}` point to `currentPoints[]`
   - The coordinate is calculated as: `x = (e.clientX - rect.left) * scaleX` to handle CSS scaling
3. **Polygon rendering**: Once ≥ 3 points are placed, "Finish Slot" closes the polygon using `ctx.closePath()`
4. **Color coding**: empty=green, occupied=red, reserved=gray — drawn with semi-transparent fill + solid stroke
5. **Continuous animation**: Uses `requestAnimationFrame` in a loop to keep the canvas live
6. **Save**: Sends `POST /api/parking/:id/slots` with `{ slots: [{ slotNumber, coordinates[] }] }` to MongoDB

### Coordinate scaling trick:
```javascript
const scaleX = canvas.width / rect.width;   // handles CSS scaling
const scaleY = canvas.height / rect.height;
const x = Math.round((e.clientX - rect.left) * scaleX);
const y = Math.round((e.clientY - rect.top)  * scaleY);
```

---

## 9. Additional: How Authentication Works

> "Authentication uses **JWT (JSON Web Tokens)**. On login, the server signs a JWT with the user's ID using a secret key (30-day expiry). The frontend stores this token and attaches it as a `Bearer` token in every API request header. The server's `protect` middleware verifies the JWT on every protected route and loads the user from MongoDB."

```javascript
// JWT generation (Node.js):
jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

// Verification on every request:
const decoded = jwt.verify(token, process.env.JWT_SECRET);
req.user = await User.findById(decoded.id).select('-password');
```

Role-based access:
- `protect` → any logged-in user
- `adminOnly` → role === 'admin'
- `userOnly` → role === 'user'

---

## 10. Additional: Java (Spring Boot) vs Node.js — Why Two Backends?

### How to Answer:

> "The project was built with both a Node.js Express backend and a Spring Boot Java backend. They expose **identical REST API endpoints** and connect to the **same MongoDB database**. The Java backend uses Spring Data MongoDB with `MongoRepository` and Spring Security with JWT. This demonstrates the ability to implement the same backend logic in both JavaScript and Java. The active backend can be switched by changing the Vite proxy target in `vite.config.js`."

---

## 11. Additional: How the Ticket / QR Code Works

The `Ticket.jsx` component uses `qrcode.react` to generate a QR code from the booking ID:
```jsx
import { QRCodeSVG } from 'qrcode.react';
<QRCodeSVG value={booking._id} size={120} />
```
This QR code can be scanned at the parking lot to verify the reservation.

---

## Quick Cheat Sheet for Interview

| Question | One-line Answer |
|----------|----------------|
| AI algorithm | TensorFlow.js COCO-SSD + Ray-casting Point-in-Polygon |
| Real-time update | HTTP Polling every 3 seconds |
| Payment flow | create-order → Razorpay SDK → verify HMAC-SHA256 → create booking |
| Navigation | Google Maps deep link with lat/lng |
| Frontend-backend communication | REST APIs, JSON, Axios, JWT Bearer tokens |
| Canvas | HTML5 Canvas API polygon drawing, stored as coordinate arrays |
| Tech stack | React + Vite + Node.js/Spring Boot + MongoDB + TensorFlow.js + Razorpay |

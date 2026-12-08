# SmartPark — AI-Based Smart Parking Management System

SmartPark is a full-stack smart parking management web application that lets drivers discover parking areas, view live slot availability, book hourly slots in advance, pay online via Razorpay, and enter using digital QR tickets—while giving parking owners a dashboard to map slots onto CCTV feeds, monitor occupancy, and track net revenue.

---

## Screenshots

> Add screenshots under `docs/screenshots/` to populate these previews:

- `docs/screenshots/login.png` — Split-screen authentication view
- `docs/screenshots/find-parking.png` — User parking discovery dashboard
- `docs/screenshots/slot-booking.png` — Hourly slot selection & Razorpay checkout summary
- `docs/screenshots/admin-dashboard.png` — Parking owner dashboard & slot management

![Login](docs/screenshots/login.png)
![Find Parking](docs/screenshots/find-parking.png)
![Slot Booking](docs/screenshots/slot-booking.png)
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

---

## Features

### User Portal
- **Browse Parking Areas**: Search parking locations by name or address with real-time available/occupied/reserved counts and hourly rates.
- **Hourly Booking (`1–12` hours)**: Pick a booking date, start time, and duration via stepper or quick chips; the server computes `pricePerHour × hours` and enforces time-window overlap protection.
- **Razorpay Online Checkout**: Order creation and HMAC signature verification before confirming reservations.
- **Booking Cancellation with 50% Refund**: Cancel confirmed bookings prior to start time to trigger an automatic 50% refund via the Razorpay Refunds API and immediately free the slot.
- **Digital QR Tickets & Navigation**: View/print QR-coded booking confirmation tickets (with a `CANCELLED` stamp on cancelled bookings) and launch Google Maps directions.

### Admin Portal
- **Parking Area Management**: Create and edit parking lots with coordinates, hourly rates, and CCTV stream/image URLs.
- **Canvas Slot Drawing**: Draw polygon boundaries for each parking slot directly over the parking area's CCTV frame.
- **Live Slot Manager**: Monitor slot status (`empty`, `occupied`, `reserved`) with live polling and manual status controls.
- **Booking History & Net Revenue**: View confirmed, completed, and cancelled bookings with refund amounts and net revenue (`amount - refundAmount`).

### Live CCTV Detection
- **Python YOLO Microservice**: Lightweight Flask service (`python-yolo/`) using YOLOv5n ONNX via OpenCV DNN (`opencv-python-headless`) to detect vehicles (`car`, `motorcycle`, `bus`, `truck`) and surface occupancy in CCTV frames.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite, React Router DOM v7, Axios, `lucide-react`, `qrcode.react`, Leaflet / React-Leaflet |
| **Backend (Primary)** | Node.js, Express.js, Mongoose, JWT, bcryptjs |
| **Database** | MongoDB |
| **Payments & Refunds** | Razorpay Node SDK (`razorpay`) & Razorpay Checkout |
| **AI / Computer Vision** | Python, Flask, OpenCV DNN (`yolov5n.onnx`), NumPy, Pillow |
| **Backend (Alternative)** | Java Spring Boot (`server-java/` — *alternative, not currently verified*) |

---

## Architecture Overview

```text
SmartPark/
├── src/
│   ├── context/AuthContext.jsx      # JWT auth state & axios defaults
│   ├── utils/time.js                # Single IST (Asia/Kolkata) frontend date/time helpers
│   └── components/
│       ├── auth/                    # Login, Register (split-screen UI)
│       ├── common/                  # Sidebar/Topbar shell (Navbar), Loader, ProtectedRoute
│       ├── user/                    # UserDashboard, ParkingCard, ParkingView, SlotBooking, MyBookings, Ticket
│       └── admin/                   # AdminDashboard, ParkingForm, SlotDrawer, SlotManager, BookingHistory
├── server/                          # Primary Node.js + Express backend
│   ├── config/                      # db.js, razorpay.js, time.js (Asia/Kolkata)
│   ├── middleware/auth.js           # JWT & role guards
│   ├── models/                      # User, ParkingArea, Slot, Booking
│   ├── routes/                      # auth, parking, booking, payment
│   ├── scripts/migrate-booking-times.js
│   └── tests/time.test.js
├── python-yolo/                     # Flask + YOLOv5n ONNX vehicle detection service
├── server-java/                     # Alternative Spring Boot backend (unverified)
└── docs/screenshots/                # Documentation screenshot assets
```

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and npm
- **MongoDB** (local instance or MongoDB Atlas)
- **Python** 3.9+ (for `python-yolo`)
- **Razorpay** test/live API keys

### 1. Environment Configuration
Copy the example environment file and fill in your credentials:

```bash
cp server/.env.example server/.env
```

| Variable | Description | Example / Default |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/smartpark` |
| `JWT_SECRET` | Secret key for signing JWT auth tokens | `replace_with_a_long_random_secret` |
| `RAZORPAY_KEY_ID` | Razorpay API key ID | `rzp_test_your_key_id` |
| `RAZORPAY_KEY_SECRET` | Razorpay API key secret | `your_razorpay_key_secret` |
| `PORT` | Node.js Express server port | `5000` |

**Optional Vite Proxy Variables** (configured in `vite.config.js` when running backends on custom ports):

| Variable | Description | Default |
|---|---|---|
| `VITE_API_PROXY` | Target URL for `/api/*` requests | `http://localhost:5000` |
| `VITE_YOLO_PROXY` | Target URL for `/yolo/*` requests | `http://localhost:8000` |

### 2. Install & Run All Services

Start the three services in separate terminals:

```bash
# Terminal 1 — Node.js Backend (default port 5000)
cd server
npm install
npm run dev
```

```bash
# Terminal 2 — Python YOLO Inference Service (default port 8000)
cd python-yolo
python -m venv venv
# Windows: venv\Scripts\activate  |  macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py
```

```bash
# Terminal 3 — Vite + React Frontend (default port 5173)
npm install
npx vite
```

> **Note**: In `package.json`, `npm run dev` targets the alternative Java backend; use `npm run dev-node` or run `npx vite` alongside `cd server && npm run dev` for the primary Node.js backend.

---

## Booking, Refund & Timezone Policy

- **Hourly Pricing & Validation**: Bookings accept `1–12` integer hours and a 24-hour `HH:mm` start time. The backend computes `amount = round2(pricePerHour × hours)` server-side (any client-supplied `amount` is ignored) and rejects start times more than 5 minutes in the past or overlapping confirmed bookings.
- **Cancellation & 50% Refund**: Only the booking owner can cancel a `confirmed` booking, and only before `startAt` (or before `00:00 IST` of `bookingDate` for legacy bookings without `startAt`). Cancellation uses an atomic status lock, issues a 50% refund via Razorpay (`refundStatus: 'processed'`, reverting to `confirmed` with HTTP `502` if Razorpay fails), and releases the slot if it still points to the cancelled booking.
- **Timezone (`Asia/Kolkata`)**: All booking dates and wall-clock times represent India Standard Time (`Asia/Kolkata`, `UTC+05:30`, no DST) and are converted to true UTC instants in one module per layer (`server/config/time.js`, `server-java/.../util/AppTime.java`, `src/utils/time.js`). Legacy `timeModel: 1` records can be inspected or migrated with `cd server && npm run migrate:times -- --dry-run` (pass `--apply` to write).

---

## Known Limitations

- **Manual Slot Release**: Slots remain `reserved` until freed manually by an admin (via Slot Manager) or cancelled by the user; there is no background scheduler auto-completing or freeing slots after `endAt`.
- **Payment-to-Booking Coupling**: `POST /api/booking` stores `paymentId` and `orderId` provided after client-side verification, rather than re-verifying on the server that the Razorpay payment status/amount matches that specific booking.
- **Java Backend Unverified**: The Spring Boot implementation in `server-java/` has not been compiled or tested against the latest hourly booking and cancellation changes due to the absence of a Java/Maven toolchain in the current environment.

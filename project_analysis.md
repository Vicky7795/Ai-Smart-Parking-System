# SmartPark — Technical Project Analysis & Recruiter Guide

Welcome to the comprehensive technical documentation and recruitment guide for **SmartPark**. This document provides an in-depth breakdown of the project architecture, features, database schema, technology stack, and a set of frequently asked interview questions with highly technical answers.

---

## 1. Project Overview & Business Value

**SmartPark** is a full-stack smart parking management solution designed to bridge the gap between parking area operators (Admins) and drivers (Users). It addresses real-world parking inefficiencies through:

1. **Discovery & Real-Time Availability**: Users can locate parking areas nearby, check live slot counts (available, occupied, reserved), and get directions.
2. **Contactless Slot Reservation**: Users can select specific parking slots, book them in advance, and pay securely online.
3. **Computer Vision-Based Auto-Detection**: Integrates on-device AI/ML using CCTV video streams to automatically detect parking slot occupancy.
4. **Digitized Entrance/Exit**: Generates digital tickets with embedded booking-specific QR codes to facilitate seamless validation.

---

## 2. Technical Architecture & Dual-Stack Backend

SmartPark features a **decoupled Client-Server architecture** with a single frontend SPA communicating with two alternate backend implementations: a **Node.js (Express)** server and a **Java (Spring Boot)** server. This demonstrates high adaptability and an understanding of enterprise vs. rapid-prototyping design patterns.

### Architecture Overview Diagram

```mermaid
graph TB
    subgraph Client["Frontend SPA (React 19 + Vite)"]
        UI[User / Admin UI Components]
        TF[TensorFlow.js / COCO-SSD]
        RZP[Razorpay Web SDK]
    end

    subgraph BackendGateway["Backend Options (Both Implement Matching REST APIs)"]
        subgraph NodeStack["Node.js Stack"]
            Express[Express.js Engine]
            Mongoose[Mongoose ODM]
        end
        
        subgraph JavaStack["Java Stack (Spring Boot 3.3, Java 21)"]
            SpringSec[Spring Security + JWT]
            SpringData[Spring Data MongoDB]
        end
    end

    subgraph Storage["Database Layer"]
        DB[(MongoDB Atlas)]
    end

    UI -->|JSON API / JWT Auth| Express
    UI -->|JSON API / JWT Auth| SpringSec
    TF -->|CORS Proxy Stream Feed| Express
    TF -->|CORS Proxy Stream Feed| SpringSec
    Express --> Mongoose --> DB
    SpringSec --> SpringData --> DB
```

---

## 3. Technology Stack Breakdown

The application is built using the following modern libraries and frameworks:

### Frontend
* **Core Library**: [React 19](https://react.dev/) — utilized for component-based UI rendering, custom hooks, and context APIs.
* **Build Tool**: [Vite 8](https://vite.dev/) — chosen for fast hot module replacement (HMR) and optimized build bundling.
* **Routing**: [React Router DOM 7](https://reactrouter.com/) — manages declarative routing, route guards (`ProtectedRoute`), and path parameters.
* **On-Device Machine Learning**:
  * [@tensorflow/tfjs 4](https://www.tensorflow.org/js) — provides the core TensorFlow execution environment inside the browser.
  * [@tensorflow-models/coco-ssd 2](https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd) — pre-trained Single Shot MultiBox Detector model utilized for real-time bounding box detection of cars, objects, or people inside the slot boundaries.
* **Maps & Navigation**: [Leaflet](https://leafletjs.com/) and [React Leaflet](https://react-leaflet.js.org/) for location pin mapping; utilizes deep-linking redirects to Google Maps for turn-by-turn navigation coordinates.
* **QR Codes**: `qrcode.react` to generate printable, high-density SVG QR codes containing encrypted or verified booking metadata.
* **HTTP Client**: `axios` with global config and request interceptors to pass bearer JWT tokens.

### Backend Stack A: Node.js
* **Runtime**: Node.js (ES Module support)
* **Framework**: Express.js
* **Database Driver**: Mongoose ODM (Object Document Mapper) for schemas, validation, and relationships.
* **Security & Auth**: `jsonwebtoken` (JWT creation/verification) and `bcryptjs` (password hashing).
* **Payment**: `razorpay` Node SDK.

### Backend Stack B: Java (Spring Boot)
* **Runtime**: Java 21 (JDK 21)
* **Framework**: Spring Boot 3.3.4 (utilizing Starter Web, Data MongoDB, and Security).
* **Security**: **Spring Security** filter chains with custom stateless authentication configurations.
* **Database Driver**: Spring Data MongoDB repositories.
* **Utilities**: Lombok (boilerplate removal for DTOs/Entities).
* **Payment**: Razorpay Java SDK.

---

## 4. Key Code Implementations & Core Design Highlights

### A. Real-Time Occupancy Detection with TensorFlow.js
Located in [SlotManager.jsx](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/admin/SlotManager.jsx), the application loads the COCO-SSD model client-side. The logic pulls a CCTV feed, gets coordinates defined in [SlotDrawer.jsx](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/admin/SlotDrawer.jsx), and matches prediction coordinates:
1. **Ray-Casting Algorithm (`isPointInPolygon`)**: Calculates if the center of a detected object bounding box falls inside the arbitrary polygon defined by the admin:
   ```javascript
   const isPointInPolygon = (point, polygon) => {
     let inside = false;
     for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
       const xi = polygon[i].x, yi = polygon[i].y;
       const xj = polygon[j].x, yj = polygon[j].y;
       const intersect = ((yi > point.y) !== (yj > point.y)) && 
         (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
       if (intersect) inside = !inside;
     }
     return inside;
   };
   ```
2. **CORS Bypass Reverse Proxy**: Since external CCTV video/image URLs throw CORS errors when processed by Canvas/WebGL, the backend routes in [parking.js:L90-127 (Node)](file:///c:/Users/Lenovo/Desktop/SmartPark/server/routes/parking.js#L90-L127) and [ProxyStreamController.java:L19-71 (Java)](file:///c:/Users/Lenovo/Desktop/SmartPark/server-java/src/main/java/com/smartpark/backend/controller/ProxyStreamController.java#L19-L71) stream the image bytes directly and set headers (`Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin`).

### B. Payment Flow Integrity (Razorpay)
Rather than trusting the client-side to assert that a booking was paid, the system implements a secure double-handshake in [SlotBooking.jsx](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/user/SlotBooking.jsx), [payment.js (Node)](file:///c:/Users/Lenovo/Desktop/SmartPark/server/routes/payment.js), and [PaymentController.java (Java)](file:///c:/Users/Lenovo/Desktop/SmartPark/server-java/src/main/java/com/smartpark/backend/controller/PaymentController.java):
1. **Order Creation**: The backend contacts Razorpay using secret credentials to generate an `order_id` for a specific amount.
2. **Client Checkout**: The Razorpay SDK opens a secure payment modal.
3. **Verification**: Upon completion, Razorpay returns a cryptographic signature. The backend verifies this using:
   $$\text{HMAC-SHA256}(\text{order\_id} + "|" + \text{payment\_id}, \text{KEY\_SECRET})$$
   If the generated signature matches the signature returned by Razorpay, the payment is deemed authentic, and the database status changes to `confirmed` and `reserved`.

---

## 5. Recruiter & Technical Interview Guide

Here is a list of major questions a recruiter or technical hiring manager might ask, along with comprehensive answers showing expertise in architecture, security, and performance.

### Category 1: Architecture & System Design

#### Q1: Can you explain the high-level architecture of the SmartPark application and why you chose MongoDB?
**Answer:**
> "SmartPark is designed as a decoupled, multi-tier Single Page Application (SPA). The frontend is built on React 19 and Vite, which connects via REST APIs to the backend. We built two fully functional backends: a Node.js Express backend for fast, asynchronous execution, and a Java Spring Boot 3.3 backend using Spring Security to demonstrate production-grade, type-safe development.
>
> We chose MongoDB (NoSQL) because of its schema flexibility, document nesting, and geographic queries. Specifically, in parking systems, slot layouts vary (some are rectangles, some are odd polygons). We store slot coordinates as nested arrays of `{ x, y }` pairs within a single Slot document linked to the `ParkingArea`. This nested structure makes it easy to fetch a parking area and all its slot polygons in a single, fast query rather than performing complex multi-table SQL joins."

#### Q2: The project features both Node.js and Java backend stacks. What are the key differences in how they handle authentication and route protection?
**Answer:**
> "Both backends use stateless JWT (JSON Web Tokens) for security, but the implementations differ:
> - In **Node.js Express**, we implemented a custom middleware function `protect` and `adminOnly` in [auth.js](file:///c:/Users/Lenovo/Desktop/SmartPark/server/middleware/auth.js). It parses the `Authorization` header, extracts the Bearer token, decodes it using `jsonwebtoken`, looks up the user in MongoDB, and appends the user object to the Request object.
> - In **Java Spring Boot**, we used **Spring Security 6** with a stateless `SecurityFilterChain`. We configured a custom `JwtAuthenticationFilter` that extends `OncePerRequestFilter`. The filter parses the token, loads the user context into a `UserPrincipal`, and populates the `SecurityContextHolder`. We then used method-level security annotation `@PreAuthorize("hasRole('admin')")` directly on controller endpoints (like in [ParkingController.java](file:///c:/Users/Lenovo/Desktop/SmartPark/server-java/src/main/java/com/smartpark/backend/controller/ParkingController.java#L175-L178)) to restrict access declaratively. This provides compile-time security definitions."

---

### Category 2: Machine Learning & Client-Side Processing

#### Q3: Why did you decide to run TensorFlow.js and object detection on the client side (browser) instead of the backend?
**Answer:**
> "Running the object detection client-side has major cost and scalability benefits. Real-time video/image processing is CPU/GPU intensive. If we processed CCTV streams for hundreds of parking slots on the backend, server costs would grow exponentially, and the backend would suffer from performance bottlenecks.
>
> By leveraging **TensorFlow.js (COCO-SSD)** in the browser, we offload the heavy computational processing of object detection to the client's local GPU (via WebGL acceleration). The server's only job is to proxy the stream bytes and process simple, low-payload database updates. This makes the system highly scalable and extremely cheap to run in production."

#### Q4: What is the purpose of the CORS reverse proxy (`/api/parking/proxy-stream`) and how does it prevent canvas tainting?
**Answer:**
> "When the browser loads an image from an external CCTV domain (e.g., an RTSP camera stream converted to JPEG) and draws it on an HTML5 canvas, the browser marks the canvas as **tainted** if CORS headers are not set by the remote server. A tainted canvas blocks security-sensitive scripts from calling `getImageData()` or feeding the WebGL context to TensorFlow.js, raising a security exception.
>
> To resolve this, we built a reverse stream proxy in both [Node.js](file:///c:/Users/Lenovo/Desktop/SmartPark/server/routes/parking.js#L90-L127) and [Java](file:///c:/Users/Lenovo/Desktop/SmartPark/server-java/src/main/java/com/smartpark/backend/controller/ProxyStreamController.java). The backend acts as a mediator: it fetches the image stream from the CCTV URL, pipes the response to the client, and appends `Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin` headers. This lets the frontend read the canvas safely, enabling real-time detection without security blocks."

#### Q5: How does the AI Slot Manager determine if a specific parking slot is occupied? Can you explain the geometry and logic behind it?
**Answer:**
> "The workflow works by combining custom Canvas polygons with bounding box detection:
> 1. **Slot Creation**: In the [SlotDrawer](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/admin/SlotDrawer.jsx), the admin clicks coordinates on the canvas representing the corners of the parking slot, which are saved in the database as an array of points, e.g., `[{x:120, y:200}, {x:180, y:200}, {x:190, y:280}, {x:110, y:280}]`.
> 2. **Object Detection**: Every 3 seconds in [SlotManager](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/admin/SlotManager.jsx), the COCO-SSD model returns predictions: bounding boxes formatted as `[x, y, width, height]`.
> 3. **Polygon Mapping**: We compute the center point of the detected object's bounding box:
>    $$\text{centerX} = x + \frac{\text{width}}{2}, \quad \text{centerY} = y + \frac{\text{height}}{2}$$
> 4. **Intersection Check**: We run a **Ray-Casting Algorithm** (`isPointInPolygon`) to check if the center point is inside the slot's polygon. If a point intersects, we flag the slot as occupied. If the predicted status differs from the current database status, we dispatch a PUT request to update the database in real-time."

---

### Category 3: Integration & Payment

#### Q6: How do you guarantee the integrity of payments in SmartPark? What happens if a user closes the browser mid-transaction?
**Answer:**
> "We implement a strict, server-verified transaction lifecycle using the Razorpay API. 
> 
> When the user initiates a booking, we do not write to the bookings collection immediately. Instead, we call the backend `/api/payment/create-order` endpoint, which generates a unique order on Razorpay's servers with a set amount and stores that order ID. The user enters their payment details on the Razorpay modal.
>
> If they close the browser mid-transaction, nothing changes in our database — the slot remains 'empty' because no confirmation ever reached the backend. Only when a payment completes does Razorpay return a payload containing `razorpay_payment_id` and `razorpay_signature`. The client sends this to `/api/payment/verify`. The backend calculates a SHA256 HMAC of the order ID and payment ID using the secret key. If they match, we record the transaction details and mark the slot as `reserved`. This ensures a booking is never created without a cryptographically verified signature."

#### Q7: If you were to deploy this system at scale (e.g., thousands of parking garages and millions of bookings), what optimizations would you introduce?
**Answer:**
> "To scale the system, I would introduce several core changes:
> 1. **Caching Layer**: Use **Redis** to cache parking area details and live slot availability status. This prevents hitting MongoDB on every API call (like the 3-second status polls by users and admins).
> 2. **WebSockets for Real-Time State**: Instead of polling the server every 3 seconds for updates, I would implement **Socket.io** or Spring WebSockets. When a slot changes status (e.g., empty to occupied), the backend pushes a single message to all users viewing that parking area.
> 3. **Database Indexing**: Add compound indexes on MongoDB collections. For example, indexing `slots` by `(parkingAreaId, status)` and `bookings` by `(userId, bookingDate)` to ensure queries execute in $O(1)$ logarithmic time.
> 4. **Microservices Migration**: Split the system into smaller, scaling services: an Auth Service, a Booking Service, and a Stream/Proxy Service. The Stream Proxy can be deployed to high-bandwidth nodes close to CDN edges, reducing latency."

---

## 6. Project Setup & Verification Instructions

### Prerequisites
* **Node.js** (v18 or higher)
* **Java Development Kit (JDK 21)**
* **Maven** (for compiling and running the Java stack)
* **MongoDB** (Local instance or MongoDB Atlas cluster connection string)

### Environment Configurations

Create a `.env` file inside the `server/` directory:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_signature_secret_key
RAZORPAY_KEY_ID=your_razorpay_test_key_id
RAZORPAY_KEY_SECRET=your_razorpay_test_key_secret
```

Create an `application.properties` file inside `server-java/src/main/resources/`:
```properties
spring.data.mongodb.uri=your_mongodb_connection_string
jwt.secret=your_jwt_signature_secret_key
razorpay.key.id=your_razorpay_test_key_id
razorpay.key.secret=your_razorpay_test_key_secret
```

### Running the Application

To run both the React frontend and the Java backend concurrently:
```bash
npm run dev
```

To run the Node.js backend alternative:
```bash
npm run dev-node
```

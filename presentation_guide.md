# SmartPark: Interview Presentation & Video Recording Guide

Preparing a video for an interview round is an excellent opportunity to showcase your communication, architecture, and coding skills. This guide provides a step-by-step script, live-demo walkthrough, code highlights, and recruiter questions to ensure your video is outstanding.

---

## Part 1: How to Structure Your Video (Timeline)

Aim for a **5 to 8-minute video**. Recruiters and managers have limited time, so keep it structured:

1. **Introduction & Project Goal (1 min)**: Who you are, what SmartPark is, and the real-world problems it solves.
2. **System Architecture (1 min)**: Explain the React frontend, MongoDB, and the unique **Dual-Stack Backend** (Node.js + Spring Boot).
3. **Live Admin Demo + AI Auto-Detection (2.5 mins)**: Show how an admin sets up parking, draws slot boundaries, and runs TensorFlow.js object detection.
4. **Live User Demo + Payment Integrity (2 mins)**: Show the booking flow from a driver's perspective, including Razorpay checkout and QR code tickets.
5. **Key Code Walkthrough (1.5 mins)**: Open your IDE and show the Ray-Casting algorithm and CORS proxy.

---

## Part 2: Step-by-Step Screen Recording Script

Here is exactly what to do on screen and what to say during the recording:

### Step 1: Introduction (Show landing page / Login page)
* **What to show on screen**: The Login screen of SmartPark (or Dashboard if logged in).
* **What to say**:
  > *"Hi everyone, my name is [Your Name], and today I am excited to demonstrate my project, **SmartPark** — a full-stack smart parking management solution designed to connect parking area operators with drivers. 
  > 
  > Parking in urban cities is highly inefficient, leading to traffic congestion and lost time. SmartPark solves this by providing:
  > 1. Real-time slot availability using client-side AI computer vision.
  > 2. Secure cashless bookings with integrated Razorpay payments.
  > 3. Seamless check-in/check-out using digital QR codes."*

### Step 2: The Core Tech Stack & Architecture (Show diagram or just talk)
* **What to show on screen**: If you have a slide, show the architecture diagram (from [project_analysis.md](file:///c:/Users/Lenovo/Desktop/SmartPark/project_analysis.md)). Otherwise, show the folder structure in your VS Code.
* **What to say**:
  > *"From a technical perspective, I designed this as a decoupled Single Page Application (SPA).
  > - **Frontend**: React 19 and Vite for fast rendering, Leaflet for maps, and TensorFlow.js for on-device AI.
  > - **Dual-Stack Backend**: To demonstrate adaptability, I built two matching backend services. A Node.js Express server for lightweight, asynchronous performance, and a Java Spring Boot 3.3 server with Spring Security for enterprise-grade, type-safe development.
  > - **Database**: MongoDB Atlas, selected for its flexible document-nesting model, allowing us to store arbitrary parking slot polygons easily."*

### Step 3: Admin Workflow & AI Detection (Demonstrate in Admin Dashboard)
* **What to show on screen**: Log in as an `admin`. Click on a parking area and go to **Draw Slots**.
* **What to say**:
  > *"Let's log in as an administrator. Administrators can register parking areas and define slot layouts.
  >
  > Under the **Draw Slots** page, instead of using simple rectangles, I created a canvas-based custom drawing tool. Administrators can click on coordinates directly over a CCTV stream to define the boundary coordinates of each individual parking slot as a polygon. This accommodates diagonal slots, curved spaces, or odd parking layouts. These points are saved in MongoDB as an array of coordinate nodes."*
* **What to show on screen**: Navigate to the **Slot Manager** page. Point out the live CCTV image stream (you can use a sample public image URL that has cars/obstacles) and click **"Start AI Auto-Detect"**.
* **What to say**:
  > *"Now let's open the **Slot Manager**. Here, I integrated client-side machine learning using **TensorFlow.js** and the pre-trained **COCO-SSD** model.
  > 
  > When I turn on 'AI Auto-Detect', the browser runs object detection on the CCTV image. If an obstacle (such as a car, person, or bottle) is detected, we calculate its center bounding point. 
  >
  > We run a **Ray-Casting Algorithm** to check if that center point falls inside the boundaries of any drawn slot polygon. If it does, the browser automatically dispatches a secure request to mark that slot as `occupied`. 
  > 
  > This offloads computationally heavy AI processing from our servers directly to the client's WebGL-accelerated GPU, making the system highly scalable and cost-effective!"*

### Step 4: User Workflow & Payment Integrity (Demonstrate User Dashboard)
* **What to show on screen**: Log in as a `user`. Select the parking area you just managed. Click to book an empty slot.
* **What to say**:
  > *"Now, let's log in as a driver looking for parking. I can view available parking areas on an interactive map. Let's select our parking area and reserve a slot.
  > 
  > Clicking 'Book Slot' launches the payment checkout. I integrated **Razorpay** with a dual-handshake security verification. The backend contacts Razorpay's API to generate a secure order ID. 
  > 
  > Once payment succeeds inside the SDK, Razorpay returns a cryptographic signature. Our backend validates this signature using an HMAC-SHA256 hash before updating the booking to 'reserved'. This guarantees that a user cannot bypass payments by spoofing requests from the browser."*
* **What to show on screen**: Navigate to the **My Bookings** page and show the generated ticket.
* **What to say**:
  > *"Once confirmed, the driver gets a digital ticket with a dynamically generated **QR code** containing the encrypted booking metadata. When they arrive at the parking gate, the security guard can scan this QR code to instantly validate their booking."*

### Step 5: Code Highlights (Show VS Code)
* **What to show on screen**: Open VS Code and show the `isPointInPolygon` function in [SlotManager.jsx](file:///c:/Users/Lenovo/Desktop/SmartPark/src/components/admin/SlotManager.jsx#L77-L86).
* **What to say**:
  > *"Let's take a quick look at the code. This is the **Ray-Casting algorithm** (`isPointInPolygon`) inside our React client. It determines if a coordinate is inside a polygon by casting a semi-infinite ray and counting how many times it crosses the polygon edges. An odd number of crossings means the point is inside."*
* **What to show on screen**: Open [proxy-stream in Node.js](file:///c:/Users/Lenovo/Desktop/SmartPark/server/routes/parking.js#L90-L127) or [ProxyStreamController in Java](file:///c:/Users/Lenovo/Desktop/SmartPark/server-java/src/main/java/com/smartpark/backend/controller/ProxyStreamController.java).
* **What to say**:
  > *"Also, loading CCTV streams directly into canvas causes CORS errors (canvas tainting). To solve this, I wrote a custom **CORS Reverse Proxy** on the backend. The backend acts as a gateway, fetching the CCTV bytes and piping them to the client with appropriate cross-origin headers. This allows TensorFlow to scan the image without triggering security exceptions."*

### Step 6: Conclusion (Show Dashboard or your face)
* **What to say**:
  > *"To summarize, SmartPark demonstrates full-stack proficiency, client-side ML integration, secure transaction lifecycles, and a flexible architectural layout. Thank you for your time, and I look forward to discussing the project further in the interview!"*

---

## Part 3: Technical Preparation Checklist

Make sure your local setup is ready before recording to avoid glitches:

1. **Clean Database state**: Have a mock parking area already set up. Make sure you have at least 1 user account and 1 admin account registered.
2. **CCTV Feed Simulation**: 
   - A real camera can be simulated by using a static image URL containing a car (e.g., from Unsplash) and an image URL without a car.
   - Alternatively, you can use a live webcam stream or any public CCTV stream.
3. **Razorpay Sandbox Mode**: Ensure Razorpay is set to **Test Mode** (Sandbox) so you can checkout using test credentials (like credit card number `4111 1111 1111 1111`) without spending real money.
4. **Have both backends ready to run**: If they ask, you can show that you can run both Node.js (`npm run dev-node`) and Spring Boot (`npm run dev`). Showing this versatility is a major bonus!

---

## Part 4: Key Interview Questions & Answers

Be prepared for these follow-up questions during the live round after they watch the video:

| Question | Short Answer Strategy |
| :--- | :--- |
| **Why NoSQL/MongoDB?** | Schema flexibility. Parking layouts differ, and storing polygon coords as nested arrays `[{x, y}]` prevents slow SQL joins on multiple tables. |
| **Why TensorFlow in browser?** | Computational scaling. Processing image/video frames on a server requires high CPU/GPU resources. Offloading detection to client WebGL makes the app free/inexpensive to run. |
| **How does payment verification work?** | We verify the signature server-side. HMAC-SHA256 verification prevents client-side bypass. |
| **How do you handle CORS issues for CCTV?** | We built a CORS Reverse Proxy in our backend that fetches camera streams and serves them with `Access-Control-Allow-Origin: *`. |

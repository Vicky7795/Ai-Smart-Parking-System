package com.smartpark.backend.controller;

import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.smartpark.backend.model.ParkingArea;
import com.smartpark.backend.repository.ParkingAreaRepository;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/payment")
public class PaymentController {

    @Autowired
    private ParkingAreaRepository parkingAreaRepository;

    @Value("${razorpay.key.id}")
    private String keyId;

    @Value("${razorpay.key.secret}")
    private String keySecret;

    private RazorpayClient razorpayClient;

    private synchronized RazorpayClient getRazorpayClient() throws Exception {
        if (razorpayClient == null) {
            razorpayClient = new RazorpayClient(keyId, keySecret);
        }
        return razorpayClient;
    }

    private Integer parseValidHours(Object rawHours) {
        if (rawHours == null || rawHours instanceof Boolean) {
            return null;
        }
        int parsed;
        if (rawHours instanceof Integer) {
            parsed = (Integer) rawHours;
        } else if (rawHours instanceof Long) {
            long val = (Long) rawHours;
            if (val < 1 || val > 12) return null;
            parsed = (int) val;
        } else if (rawHours instanceof Number) {
            double d = ((Number) rawHours).doubleValue();
            if (Double.isNaN(d) || d != Math.floor(d)) return null;
            parsed = (int) d;
        } else {
            String s = rawHours.toString().trim();
            if (s.isEmpty()) return null;
            try {
                parsed = Integer.parseInt(s);
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return (parsed >= 1 && parsed <= 12) ? parsed : null;
    }

    // POST /api/payment/create-order
    @PostMapping("/create-order")
    public ResponseEntity<?> createOrder(@RequestBody Map<String, Object> body) {
        try {
            Object rawAreaId = body.get("parkingAreaId");
            String parkingAreaId = rawAreaId != null ? rawAreaId.toString().trim() : "";
            if (parkingAreaId.isEmpty()) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Valid parkingAreaId is required"));
            }

            Integer hours = parseValidHours(body.get("hours"));
            if (hours == null) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Hours must be an integer between 1 and 12"));
            }

            Optional<ParkingArea> areaOpt = parkingAreaRepository.findById(parkingAreaId);
            if (areaOpt.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "Parking area not found"));
            }

            ParkingArea area = areaOpt.get();
            double amount = Math.round(area.getPricePerHour() * hours * 100) / 100.0;
            int paise = (int) Math.round(amount * 100);

            String currency = body.getOrDefault("currency", "INR").toString();
            String receipt = body.getOrDefault("receipt", "receipt_" + System.currentTimeMillis()).toString();

            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", paise); // amount in paise
            orderRequest.put("currency", currency);
            orderRequest.put("receipt", receipt);

            Order order = getRazorpayClient().orders.create(orderRequest);

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .body(order.toString());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Failed to create payment order", "error", e.getMessage()));
        }
    }

    // POST /api/payment/verify
    @PostMapping("/verify")
    public ResponseEntity<?> verifyPayment(@RequestBody Map<String, String> body) {
        try {
            String razorpayOrderId = body.get("razorpay_order_id");
            String razorpayPaymentId = body.get("razorpay_payment_id");
            String razorpaySignature = body.get("razorpay_signature");

            String payload = razorpayOrderId + "|" + razorpayPaymentId;
            String expectedSignature = calculateHmacSha256(payload, keySecret);

            boolean isAuthentic = expectedSignature.equals(razorpaySignature);

            if (isAuthentic) {
                return ResponseEntity.ok(Map.of(
                        "success", true,
                        "message", "Payment verified successfully",
                        "paymentId", razorpayPaymentId,
                        "orderId", razorpayOrderId
                ));
            } else {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("success", false, "message", "Payment verification failed"));
            }
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // GET /api/payment/key
    @GetMapping("/key")
    public ResponseEntity<?> getPaymentKey() {
        return ResponseEntity.ok(Map.of("key", keyId));
    }

    private String calculateHmacSha256(String data, String key) throws Exception {
        SecretKeySpec signingKey = new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(signingKey);
        byte[] rawHmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        StringBuilder result = new StringBuilder();
        for (byte b : rawHmac) {
            result.append(String.format("%02x", b));
        }
        return result.toString();
    }
}

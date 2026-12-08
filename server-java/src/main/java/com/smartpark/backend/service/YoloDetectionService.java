package com.smartpark.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartpark.backend.model.ParkingArea;
import com.smartpark.backend.model.Slot;
import com.smartpark.backend.repository.ParkingAreaRepository;
import com.smartpark.backend.repository.SlotRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class YoloDetectionService {

    @Autowired
    private ParkingAreaRepository parkingAreaRepository;

    @Autowired
    private SlotRepository slotRepository;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    private final ObjectMapper objectMapper = new ObjectMapper();

    // Run every 2 seconds
    @Scheduled(fixedDelay = 2000)
    public void runDetection() {
        System.out.println("YoloDetectionService: runDetection scheduler ticked.");
        try {
            List<ParkingArea> areas = parkingAreaRepository.findAll();
            for (ParkingArea area : areas) {
                if (area.getCctvUrl() == null || area.getCctvUrl().trim().isEmpty()) {
                    continue;
                }

                List<Slot> slots = slotRepository.findByParkingAreaId(area.getId());

                // Prepare request body for Python YOLO service
                Map<String, Object> body = new HashMap<>();
                body.put("url", area.getCctvUrl());

                List<Map<String, Object>> slotsPayload = new ArrayList<>();
                for (Slot slot : slots) {
                    Map<String, Object> sMap = new HashMap<>();
                    sMap.put("slotNumber", slot.getSlotNumber());
                    sMap.put("coordinates", slot.getCoordinates());
                    slotsPayload.add(sMap);
                }
                body.put("slots", slotsPayload);

                String requestBody = objectMapper.writeValueAsString(body);

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create("http://localhost:8000/detect"))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                        .timeout(Duration.ofSeconds(10))
                        .build();

                try {
                    HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                    if (response.statusCode() == 200) {
                        JsonNode root = objectMapper.readTree(response.body());
                        JsonNode detections = root.get("detections");
                        double imgWidth = root.get("img_width").asDouble();

                        if (imgWidth <= 0) {
                            imgWidth = 1280.0;
                        }
                        double scaleFactor = 800.0 / imgWidth;

                        for (Slot slot : slots) {
                            // Don't overwrite reserved slots
                            if ("reserved".equals(slot.getStatus())) {
                                continue;
                            }
                            if (slot.getCoordinates() == null || slot.getCoordinates().size() < 3) {
                                continue;
                            }

                            boolean vehicleInSlot = false;

                            // Calculate slot center
                            double slotCenterX = 0;
                            double slotCenterY = 0;
                            for (Slot.Coordinate coord : slot.getCoordinates()) {
                                slotCenterX += coord.getX();
                                slotCenterY += coord.getY();
                            }
                            slotCenterX /= slot.getCoordinates().size();
                            slotCenterY /= slot.getCoordinates().size();

                            for (JsonNode det : detections) {
                                JsonNode bbox = det.get("bbox");
                                double x1 = bbox.get(0).asDouble() * scaleFactor;
                                double y1 = bbox.get(1).asDouble() * scaleFactor;
                                double x2 = bbox.get(2).asDouble() * scaleFactor;
                                double y2 = bbox.get(3).asDouble() * scaleFactor;

                                // Check 1: Is slot center inside vehicle bounding box?
                                if (slotCenterX >= x1 && slotCenterX <= x2 && slotCenterY >= y1 && slotCenterY <= y2) {
                                    vehicleInSlot = true;
                                    break;
                                }

                                // Check 2: Is any slot vertex inside vehicle bounding box?
                                boolean anyVertexInBbox = false;
                                for (Slot.Coordinate coord : slot.getCoordinates()) {
                                    if (coord.getX() >= x1 && coord.getX() <= x2 && coord.getY() >= y1 && coord.getY() <= y2) {
                                        anyVertexInBbox = true;
                                        break;
                                    }
                                }
                                if (anyVertexInBbox) {
                                    vehicleInSlot = true;
                                    break;
                                }

                                // Check 3: Is any corner or center of vehicle bounding box inside slot polygon?
                                double[][] testPoints = {
                                    { (x1 + x2) / 2.0, (y1 + y2) / 2.0 }, // center
                                    { x1, y1 }, // top-left
                                    { x2, y1 }, // top-right
                                    { x1, y2 }, // bottom-left
                                    { x2, y2 }  // bottom-right
                                };
                                boolean anyPointInPolygon = false;
                                for (double[] pt : testPoints) {
                                    if (isPointInPolygon(pt[0], pt[1], slot.getCoordinates())) {
                                        anyPointInPolygon = true;
                                        break;
                                    }
                                }
                                if (anyPointInPolygon) {
                                    vehicleInSlot = true;
                                    break;
                                }
                            }

                            String predictedStatus = vehicleInSlot ? "occupied" : "empty";
                            if (!predictedStatus.equals(slot.getStatus())) {
                                slot.setStatus(predictedStatus);
                                if ("empty".equals(predictedStatus)) {
                                    slot.setCurrentBookingId(null);
                                }
                                slot.setUpdatedAt(Instant.now());
                                slotRepository.save(slot);
                            }
                        }
                    }
                } catch (Exception e) {
                    System.err.println("YoloDetectionService: Failed to fetch detections for " + area.getName() + ": " + e.getMessage());
                }
            }
        } catch (Exception e) {
            System.err.println("YoloDetectionService global error: " + e.getMessage());
        }
    }

    private boolean isPointInPolygon(double px, double py, List<Slot.Coordinate> polygon) {
        boolean inside = false;
        int n = polygon.size();
        for (int i = 0, j = n - 1; i < n; j = i++) {
            double xi = polygon.get(i).getX(), yi = polygon.get(i).getY();
            double xj = polygon.get(j).getX(), yj = polygon.get(j).getY();
            boolean intersect = ((yi > py) != (yj > py)) &&
                    (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
            if (intersect) {
                inside = !inside;
            }
        }
        return inside;
    }
}

package com.smartpark.backend.controller;

import com.smartpark.backend.dto.BookingResponse;
import com.smartpark.backend.dto.CreateBookingRequest;
import com.smartpark.backend.model.Booking;
import com.smartpark.backend.model.ParkingArea;
import com.smartpark.backend.model.Slot;
import com.smartpark.backend.model.User;
import com.smartpark.backend.repository.BookingRepository;
import com.smartpark.backend.repository.ParkingAreaRepository;
import com.smartpark.backend.repository.SlotRepository;
import com.smartpark.backend.repository.UserRepository;
import com.smartpark.backend.security.UserPrincipal;
import com.smartpark.backend.service.RazorpayRefundService;
import com.smartpark.backend.util.AppTime;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/booking")
public class BookingController {

    private static final String TIME_REGEX = "^([01]\\d|2[0-3]):[0-5]\\d$";
    private static final int REFUND_PERCENT = 50;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private SlotRepository slotRepository;

    @Autowired
    private ParkingAreaRepository parkingAreaRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MongoTemplate mongoTemplate;

    @Autowired
    private RazorpayRefundService razorpayRefundService;

    private boolean isBeforeCancelCutoff(Booking booking) {
        if (booking.getStartAt() != null) {
            return Instant.now().isBefore(booking.getStartAt());
        }
        return booking.getBookingDate() != null && !booking.getBookingDate().isBefore(AppTime.todayStart());
    }

    // POST /api/booking
    @PostMapping
    @PreAuthorize("hasRole('user')")
    public ResponseEntity<?> createBooking(@RequestBody CreateBookingRequest request, @AuthenticationPrincipal UserPrincipal userPrincipal) {
        User user = userPrincipal.getUser();

        if (request.getHours() == null || request.getHours() < 1 || request.getHours() > 12) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Hours must be an integer between 1 and 12"));
        }

        if (request.getStartTime() == null || !request.getStartTime().matches(TIME_REGEX)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Invalid startTime format (expected HH:mm)"));
        }

        // Parse date and start/end instants in APP_ZONE (Asia/Kolkata)
        Instant bookingInstant;
        Instant startAt;
        Instant endAt;
        try {
            bookingInstant = AppTime.dayStart(request.getBookingDate());
            startAt = AppTime.toInstant(request.getBookingDate(), request.getStartTime());
            endAt = startAt.plus(Duration.ofHours(request.getHours()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Invalid booking date or start time"));
        }

        if (startAt.isBefore(Instant.now().minus(Duration.ofMinutes(5)))) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Start time is in the past"));
        }

        Optional<ParkingArea> areaOpt = request.getParkingAreaId() != null
                ? parkingAreaRepository.findById(request.getParkingAreaId())
                : Optional.empty();
        if (areaOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Parking area not found"));
        }
        ParkingArea area = areaOpt.get();
        double computedAmount = Math.round(area.getPricePerHour() * request.getHours() * 100) / 100.0;

        // Check if slot exists
        Optional<Slot> slotOpt = slotRepository.findById(request.getSlotId());
        if (slotOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Slot not found"));
        }

        Slot slot = slotOpt.get();
        if ("reserved".equalsIgnoreCase(slot.getStatus())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Slot is already reserved"));
        }

        // Check if slot overlaps an existing confirmed booking (or legacy booking where startAt is null)
        Optional<Booking> overlappingBooking = bookingRepository
                .findFirstBySlotIdAndStatusAndStartAtLessThanAndEndAtGreaterThan(
                        request.getSlotId(), "confirmed", endAt, startAt
                );
        Optional<Booking> legacyBooking = bookingRepository
                .findFirstBySlotIdAndBookingDateAndStatusAndStartAtIsNull(
                        request.getSlotId(), bookingInstant, "confirmed"
                );

        if (overlappingBooking.isPresent() || legacyBooking.isPresent()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Slot is already booked for this time"));
        }

        // Create booking (server-computed amount, timeModel = 2)
        Booking booking = Booking.builder()
                .userId(user.getId())
                .parkingAreaId(request.getParkingAreaId())
                .slotId(request.getSlotId())
                .bookingDate(bookingInstant)
                .hours(request.getHours())
                .startTime(request.getStartTime())
                .startAt(startAt)
                .endAt(endAt)
                .timeModel(2)
                .paymentId(request.getPaymentId() != null ? request.getPaymentId() : "")
                .orderId(request.getOrderId() != null ? request.getOrderId() : "")
                .amount(computedAmount)
                .status("confirmed")
                .refundAmount(0.0)
                .refundId("")
                .refundStatus("none")
                .createdAt(Instant.now())
                .build();

        Booking savedBooking = bookingRepository.save(booking);

        // Update slot status to reserved
        slot.setStatus("reserved");
        slot.setCurrentBookingId(savedBooking.getId());
        slot.setUpdatedAt(Instant.now());
        slotRepository.save(slot);

        return ResponseEntity.status(HttpStatus.CREATED).body(convertToResponse(savedBooking));
    }

    // PUT /api/booking/{id}/cancel
    @PutMapping("/{id}/cancel")
    @PreAuthorize("hasRole('user')")
    public ResponseEntity<?> cancelBooking(@PathVariable String id, @AuthenticationPrincipal UserPrincipal userPrincipal) {
        User user = userPrincipal.getUser();

        Optional<Booking> bookingOpt = bookingRepository.findById(id);
        if (bookingOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Booking not found"));
        }

        Booking booking = bookingOpt.get();
        if (!booking.getUserId().equals(user.getId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Not authorized to cancel this booking"));
        }

        if (!"confirmed".equals(booking.getStatus())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Only confirmed bookings can be cancelled"));
        }

        if (!isBeforeCancelCutoff(booking)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Booking has already started, it can no longer be cancelled"));
        }

        // Atomic lock
        Booking locked = mongoTemplate.findAndModify(
                Query.query(Criteria.where("_id").is(id).and("status").is("confirmed")),
                new Update().set("status", "cancelled").set("cancelledAt", Instant.now()),
                FindAndModifyOptions.options().returnNew(true),
                Booking.class
        );
        if (locked == null) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Booking is already cancelled or completed"));
        }

        double baseAmount = booking.getAmount() != null ? booking.getAmount() : 0.0;
        double refundAmount = Math.round(((baseAmount * REFUND_PERCENT) / 100.0) * 100.0) / 100.0;
        String refundId = "";
        String refundStatus = "none";
        double finalRefundAmount = 0.0;

        if (booking.getPaymentId() != null && !booking.getPaymentId().isBlank() && refundAmount > 0) {
            try {
                int paise = (int) Math.round(refundAmount * 100);
                refundId = razorpayRefundService.refund(booking.getPaymentId(), paise);
                refundStatus = "processed";
                finalRefundAmount = refundAmount;
            } catch (Exception e) {
                mongoTemplate.findAndModify(
                        Query.query(Criteria.where("_id").is(id)),
                        new Update().set("status", "confirmed").set("cancelledAt", null),
                        Booking.class
                );
                e.printStackTrace();
                return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                        .body(Map.of("message", "Refund failed, your booking was NOT cancelled. Please try again."));
            }
        }

        Booking updatedBooking = mongoTemplate.findAndModify(
                Query.query(Criteria.where("_id").is(id)),
                new Update()
                        .set("refundAmount", finalRefundAmount)
                        .set("refundId", refundId)
                        .set("refundStatus", refundStatus),
                FindAndModifyOptions.options().returnNew(true),
                Booking.class
        );

        // Free slot only if it points to this booking
        if (booking.getSlotId() != null) {
            Optional<Slot> slotOpt = slotRepository.findById(booking.getSlotId());
            if (slotOpt.isPresent()) {
                Slot slot = slotOpt.get();
                if (booking.getId().equals(slot.getCurrentBookingId())) {
                    slot.setCurrentBookingId(null);
                    if ("reserved".equalsIgnoreCase(slot.getStatus())) {
                        slot.setStatus("empty");
                    }
                    slot.setUpdatedAt(Instant.now());
                    slotRepository.save(slot);
                }
            }
        }

        return ResponseEntity.ok(convertToResponse(updatedBooking != null ? updatedBooking : locked));
    }

    // GET /api/booking/my
    @GetMapping("/my")
    public ResponseEntity<?> getMyBookings(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        User user = userPrincipal.getUser();
        List<Booking> bookings = bookingRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<BookingResponse> response = new ArrayList<>();
        for (Booking b : bookings) {
            response.add(convertToResponse(b));
        }
        return ResponseEntity.ok(response);
    }

    // GET /api/booking/parking/{parkingId}
    @GetMapping("/parking/{parkingId}")
    @PreAuthorize("hasRole('admin')")
    public ResponseEntity<?> getParkingBookings(@PathVariable String parkingId, @AuthenticationPrincipal UserPrincipal userPrincipal) {
        User admin = userPrincipal.getUser();

        // Verify admin owns the parking area
        Optional<ParkingArea> areaOpt = parkingAreaRepository.findById(parkingId);
        if (areaOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Parking area not found"));
        }

        ParkingArea area = areaOpt.get();
        if (!area.getAdminId().equals(admin.getId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Not authorized"));
        }

        List<Booking> bookings = bookingRepository.findByParkingAreaIdOrderByCreatedAtDesc(parkingId);
        List<BookingResponse> response = new ArrayList<>();
        for (Booking b : bookings) {
            response.add(convertToResponse(b));
        }
        return ResponseEntity.ok(response);
    }

    // GET /api/booking/{id}
    @GetMapping("/{id}")
    public ResponseEntity<?> getBookingById(@PathVariable String id) {
        Optional<Booking> bookingOpt = bookingRepository.findById(id);
        if (bookingOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Booking not found"));
        }

        return ResponseEntity.ok(convertToResponse(bookingOpt.get()));
    }

    private BookingResponse convertToResponse(Booking booking) {
        BookingResponse.UserNested userNested = null;
        Optional<User> userOpt = userRepository.findById(booking.getUserId());
        if (userOpt.isPresent()) {
            User u = userOpt.get();
            userNested = BookingResponse.UserNested.builder()
                    .id(u.getId())
                    .name(u.getName())
                    .email(u.getEmail())
                    .phone(u.getPhone())
                    .build();
        }

        BookingResponse.ParkingAreaNested areaNested = null;
        Optional<ParkingArea> areaOpt = parkingAreaRepository.findById(booking.getParkingAreaId());
        if (areaOpt.isPresent()) {
            ParkingArea a = areaOpt.get();
            areaNested = BookingResponse.ParkingAreaNested.builder()
                    .id(a.getId())
                    .name(a.getName())
                    .location(a.getLocation())
                    .pricePerHour(a.getPricePerHour())
                    .build();
        }

        BookingResponse.SlotNested slotNested = null;
        Optional<Slot> slotOpt = slotRepository.findById(booking.getSlotId());
        if (slotOpt.isPresent()) {
            Slot s = slotOpt.get();
            slotNested = BookingResponse.SlotNested.builder()
                    .id(s.getId())
                    .slotNumber(s.getSlotNumber())
                    .status(s.getStatus())
                    .build();
        }

        return BookingResponse.builder()
                .id(booking.getId())
                .userId(userNested)
                .parkingAreaId(areaNested)
                .slotId(slotNested)
                .bookingDate(booking.getBookingDate())
                .hours(booking.getHours())
                .startTime(booking.getStartTime())
                .startAt(booking.getStartAt())
                .endAt(booking.getEndAt())
                .timeModel(booking.getTimeModel())
                .paymentId(booking.getPaymentId())
                .orderId(booking.getOrderId())
                .amount(booking.getAmount())
                .status(booking.getStatus())
                .cancelledAt(booking.getCancelledAt())
                .refundAmount(booking.getRefundAmount() != null ? booking.getRefundAmount() : 0.0)
                .refundId(booking.getRefundId() != null ? booking.getRefundId() : "")
                .refundStatus(booking.getRefundStatus() != null ? booking.getRefundStatus() : "none")
                .createdAt(booking.getCreatedAt())
                .build();
    }
}

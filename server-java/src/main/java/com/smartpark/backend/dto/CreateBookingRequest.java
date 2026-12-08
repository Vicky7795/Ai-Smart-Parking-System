package com.smartpark.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateBookingRequest {
    private String parkingAreaId;
    private String slotId;
    private String bookingDate;
    private String startTime;
    private Integer hours;
    private String paymentId;
    private String orderId;
    private Double amount;
}

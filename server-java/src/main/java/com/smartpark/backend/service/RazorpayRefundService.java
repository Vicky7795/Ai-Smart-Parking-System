package com.smartpark.backend.service;

import com.razorpay.RazorpayClient;
import com.razorpay.Refund;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RazorpayRefundService {

    @Value("${razorpay.key.id}")
    private String keyId;

    @Value("${razorpay.key.secret}")
    private String keySecret;

    private RazorpayClient razorpayClient;

    private synchronized RazorpayClient getClient() throws Exception {
        if (razorpayClient == null) {
            razorpayClient = new RazorpayClient(keyId, keySecret);
        }
        return razorpayClient;
    }

    public String refund(String paymentId, int paise) throws Exception {
        JSONObject request = new JSONObject().put("amount", paise);
        Refund refund = getClient().payments.refund(paymentId, request);
        Object id = refund.get("id");
        return id != null ? id.toString() : "";
    }
}

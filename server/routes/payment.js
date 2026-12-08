import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import ParkingArea from '../models/ParkingArea.js';
import { getRazorpay } from '../config/razorpay.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// @route   POST /api/payment/create-order
// @desc    Create a Razorpay order
router.post('/create-order', protect, async (req, res) => {
  try {
    const { parkingAreaId, hours, currency = 'INR', receipt } = req.body;

    if (!parkingAreaId || !mongoose.Types.ObjectId.isValid(parkingAreaId)) {
      return res.status(400).json({ message: 'Valid parkingAreaId is required' });
    }

    const parsedHours = typeof hours === 'string' && hours.trim() === '' ? NaN : Number(hours);
    if (typeof hours === 'boolean' || !Number.isInteger(parsedHours) || parsedHours < 1 || parsedHours > 12) {
      return res.status(400).json({ message: 'Hours must be an integer between 1 and 12' });
    }

    const area = await ParkingArea.findById(parkingAreaId);
    if (!area) {
      return res.status(404).json({ message: 'Parking area not found' });
    }

    const amount = Math.round(area.pricePerHour * parsedHours * 100) / 100;
    const paise = Math.round(amount * 100);

    const options = {
      amount: paise, // Razorpay expects amount in paise
      currency,
      receipt: receipt || `receipt_${Date.now()}`
    };

    const order = await getRazorpay().orders.create(options);
    res.json(order);
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    res.status(500).json({ message: 'Failed to create payment order', error: error.message });
  }
});

// @route   POST /api/payment/verify
// @desc    Verify Razorpay payment signature
router.post('/verify', protect, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    const isAuthentic = expectedSignature === razorpay_signature;

    if (isAuthentic) {
      res.json({
        success: true,
        message: 'Payment verified successfully',
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id
      });
    } else {
      res.status(400).json({ success: false, message: 'Payment verification failed' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/payment/key
// @desc    Get Razorpay key ID for frontend
router.get('/key', (req, res) => {
  res.json({ key: process.env.RAZORPAY_KEY_ID });
});

export default router;

import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Slot from '../models/Slot.js';
import ParkingArea from '../models/ParkingArea.js';
import { getRazorpay } from '../config/razorpay.js';
import { toInstant, addHours, istDayStart, istDateStr } from '../config/time.js';
import { protect, adminOnly, userOnly } from '../middleware/auth.js';

const router = express.Router();

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const REFUND_PERCENT = 50;

const checkCancellationCutoff = (booking) => {
  if (booking.startAt) {
    return Date.now() < new Date(booking.startAt).getTime();
  }
  return new Date(booking.bookingDate).getTime() >= istDayStart().getTime();
};

// @route   POST /api/booking
// @desc    Create a new booking (user only)
router.post('/', protect, userOnly, async (req, res) => {
  try {
    const { parkingAreaId, slotId, bookingDate, startTime, hours, paymentId, orderId } = req.body;

    const parsedHours = typeof hours === 'string' && hours.trim() === '' ? NaN : Number(hours);
    if (typeof hours === 'boolean' || !Number.isInteger(parsedHours) || parsedHours < 1 || parsedHours > 12) {
      return res.status(400).json({ message: 'Hours must be an integer between 1 and 12' });
    }

    if (typeof startTime !== 'string' || !TIME_REGEX.test(startTime)) {
      return res.status(400).json({ message: 'Invalid startTime format (expected HH:mm)' });
    }

    if (typeof bookingDate !== 'string' || !DATE_REGEX.test(bookingDate)) {
      return res.status(400).json({ message: 'Invalid bookingDate format (expected YYYY-MM-DD)' });
    }

    let bookingDayStart;
    let startAt;
    try {
      bookingDayStart = toInstant(bookingDate);
      if (istDateStr(bookingDayStart) !== bookingDate) {
        return res.status(400).json({ message: 'Invalid booking date' });
      }
      startAt = toInstant(bookingDate, startTime);
    } catch {
      return res.status(400).json({ message: 'Invalid booking date or start time' });
    }

    if (startAt.getTime() < Date.now() - 5 * 60 * 1000) {
      return res.status(400).json({ message: 'Start time is in the past' });
    }

    const endAt = addHours(startAt, parsedHours);

    if (!parkingAreaId || !mongoose.Types.ObjectId.isValid(parkingAreaId)) {
      return res.status(404).json({ message: 'Parking area not found' });
    }

    const area = await ParkingArea.findById(parkingAreaId);
    if (!area) {
      return res.status(404).json({ message: 'Parking area not found' });
    }

    const computedAmount = Math.round(area.pricePerHour * parsedHours * 100) / 100;

    // Check if slot is available
    const slot = await Slot.findById(slotId);
    if (!slot) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    if (slot.status === 'reserved') {
      return res.status(400).json({ message: 'Slot is already reserved' });
    }

    // Check if slot overlaps an existing confirmed booking (or legacy same-date booking)
    const legacyUtcMidnight = new Date(`${bookingDate}T00:00:00.000Z`);
    const existingBooking = await Booking.findOne({
      slotId,
      status: 'confirmed',
      $or: [
        { startAt: { $lt: endAt }, endAt: { $gt: startAt } },
        { startAt: { $exists: false }, bookingDate: { $in: [bookingDayStart, legacyUtcMidnight] } },
        { startAt: null, bookingDate: { $in: [bookingDayStart, legacyUtcMidnight] } }
      ]
    });

    if (existingBooking) {
      return res.status(400).json({ message: 'Slot is already booked for this time' });
    }

    // Create booking
    const booking = await Booking.create({
      userId: req.user._id,
      parkingAreaId,
      slotId,
      bookingDate: bookingDayStart,
      hours: parsedHours,
      startTime,
      startAt,
      endAt,
      timeModel: 2,
      paymentId: paymentId || '',
      orderId: orderId || '',
      amount: computedAmount,
      status: 'confirmed'
    });

    // Update slot status to reserved
    slot.status = 'reserved';
    slot.currentBookingId = booking._id;
    await slot.save();

    // Populate booking with slot and parking area details
    const populatedBooking = await Booking.findById(booking._id)
      .populate('slotId', 'slotNumber')
      .populate('parkingAreaId', 'name location')
      .populate('userId', 'name email phone');

    res.status(201).json(populatedBooking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/booking/:id/cancel
// @desc    Cancel a confirmed booking with 50% Razorpay refund (user only)
router.put('/:id/cancel', protect, userOnly, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (String(booking.userId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to cancel this booking' });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({ message: 'Only confirmed bookings can be cancelled' });
    }

    if (!checkCancellationCutoff(booking)) {
      return res.status(400).json({ message: 'Booking has already started, it can no longer be cancelled' });
    }

    // Atomic lock to prevent double-click / double refund
    const locked = await Booking.findOneAndUpdate(
      { _id: id, status: 'confirmed' },
      { status: 'cancelled', cancelledAt: new Date() },
      { new: true }
    );
    if (!locked) {
      return res.status(409).json({ message: 'Booking is already cancelled or completed' });
    }

    const refundAmount = Math.round(((booking.amount * REFUND_PERCENT) / 100) * 100) / 100;
    let refundId = '';
    let refundStatus = 'none';
    let finalRefundAmount = 0;

    if (booking.paymentId && refundAmount > 0) {
      try {
        const refund = await getRazorpay().payments.refund(booking.paymentId, {
          amount: Math.round(refundAmount * 100),
          notes: { bookingId: String(booking._id) }
        });
        refundId = refund.id;
        refundStatus = 'processed';
        finalRefundAmount = refundAmount;
      } catch (refundError) {
        await Booking.findByIdAndUpdate(id, { status: 'confirmed', cancelledAt: null });
        console.error('Razorpay refund failed:', refundError);
        return res.status(502).json({
          message: 'Refund failed, your booking was NOT cancelled. Please try again.'
        });
      }
    }

    await Booking.findByIdAndUpdate(id, {
      refundAmount: finalRefundAmount,
      refundId,
      refundStatus
    });

    // Free slot only if it points to this booking
    const slot = await Slot.findById(booking.slotId);
    if (slot && String(slot.currentBookingId) === String(booking._id)) {
      slot.currentBookingId = null;
      if (slot.status === 'reserved') {
        slot.status = 'empty';
      }
      await slot.save();
    }

    const populatedBooking = await Booking.findById(booking._id)
      .populate('slotId', 'slotNumber')
      .populate('parkingAreaId', 'name location')
      .populate('userId', 'name email phone');

    res.json(populatedBooking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/booking/my
// @desc    Get current user's bookings
router.get('/my', protect, async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .populate('slotId', 'slotNumber')
      .populate('parkingAreaId', 'name location pricePerHour')
      .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/booking/parking/:parkingId
// @desc    Get all bookings for a parking area (admin only)
router.get('/parking/:parkingId', protect, adminOnly, async (req, res) => {
  try {
    // Verify admin owns this parking area
    const parkingArea = await ParkingArea.findById(req.params.parkingId);
    if (!parkingArea) {
      return res.status(404).json({ message: 'Parking area not found' });
    }

    if (parkingArea.adminId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const bookings = await Booking.find({ parkingAreaId: req.params.parkingId })
      .populate('userId', 'name email phone')
      .populate('slotId', 'slotNumber status')
      .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/booking/:id
// @desc    Get single booking details
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('userId', 'name email phone')
      .populate('slotId', 'slotNumber')
      .populate('parkingAreaId', 'name location pricePerHour');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;

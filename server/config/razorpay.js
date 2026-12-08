import Razorpay from 'razorpay';

// Lazily create Razorpay instance so env vars are loaded first (dotenv runs in server.js)
let _razorpay = null;

export const getRazorpay = () => {
  if (!_razorpay) {
    _razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
  }
  return _razorpay;
};

import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/config';

export const cancelBookingAsPassenger = async (booking) => {
  try {
    const bookingRef = doc(db, 'bookings', booking.id);
    const bookingSnap = await getDoc(bookingRef);
    if (!bookingSnap.exists()) throw new Error('Booking not found');

    const bookingData = bookingSnap.data();

    const rideSnap = await getDoc(doc(db, 'rides', booking.rideId));
    const rideData = rideSnap.data();

    const rideDateTime = new Date(`${rideData.date}T${rideData.time}`);
    const now = new Date();
    const timeDiffMs = rideDateTime.getTime() - now.getTime();
    const hoursDiff = timeDiffMs / (1000 * 60 * 60);

    const fullRefund = hoursDiff > 24;

    const refundRes = await fetch(
      'https://us-central1-skiptheride.cloudfunctions.net/refundPaymentPassenger',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentIntentId: bookingData.paymentIntentId,
          refundPercentage: fullRefund ? 100 : 50,
        }),
      }
    );

    const refundJson = await refundRes.json();
    if (!refundRes.ok) throw new Error(refundJson.error || 'Refund failed');

    await updateDoc(bookingRef, {
      status: 'cancelled',
      paymentStatus: 'refunded',
      refundStatus: 'refunded',
      refundAmount: refundJson.amount || null,
      refundId: refundJson.id || null,
      cancelledBy: auth.currentUser.uid,
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    alert(`Booking cancelled. ${fullRefund ? 'Full' : 'Partial'} refund processed.`);
  } catch (err) {
    console.error('Cancel booking error:', err);
    alert('Cancellation failed. Please try again.');
  }
};

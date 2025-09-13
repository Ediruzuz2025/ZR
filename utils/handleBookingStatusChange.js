import { doc, getDoc, updateDoc, serverTimestamp, increment } from 'firebase/firestore';
import { sendPushNotification } from './notifications';
import { httpsCallable } from 'firebase/functions';
import {auth, db, functions } from '../firebase/config';
import { sendRideUpdateEmail } from './sendRideUpdateEmail';
export const handleBookingStatusChange = async ({
  booking,
  newStatus,
  onSuccess,
  onError,
}) => {
  if (!booking) {
    alert('You have already responded to this booking.');
    return;
  }

  const bookingRef = doc(db, 'bookings', booking.bookingId);

  try {
    const bookingSnap = await getDoc(bookingRef);
    if (!bookingSnap.exists()) {
      alert('Booking not found.');
      return;
    }

    const bookingData = bookingSnap.data();
    const paymentIntentId = bookingData.paymentIntentId;
    console.log(paymentIntentId);
    let paymentStatus = 'pending';
    let refundJson = null;

    if (newStatus === 'accepted') {
      const captureRes = await fetch(
        'https://us-central1-skiptheride.cloudfunctions.net/capturePayment',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentIntentId }),
        }
      );

      const captureJson = await captureRes.json();
      if (!captureRes.ok) throw new Error(captureJson.error?.message || 'Failed to capture payment');

      paymentStatus = 'captured';

      const rideSnap = await getDoc(doc(db, 'rides', booking.rideId));
      const rideData = rideSnap.data();
      const distanceInKm = rideData?.distanceInKm || 0;
      const CO2_PER_KM = 170;
      const co2SavedGrams = CO2_PER_KM * distanceInKm;

      await updateDoc(doc(db, 'users', booking.passengerId), {
        allTimeCo2SavedGrams: increment(co2SavedGrams),
      });

      await updateDoc(doc(db, 'users', rideData.driverId), {
        allTimeCo2SavedGrams: increment(co2SavedGrams),
      });
    } else if (newStatus === 'rejected') {
        await fetch('https://us-central1-skiptheride.cloudfunctions.net/cancelPayment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: { paymentIntentId }
          })
        });
        paymentStatus = 'cancelled';
    } else if (newStatus === 'cancelled') {
      const refundRes = await fetch(
        'https://us-central1-skiptheride.cloudfunctions.net/refundPayment',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentIntentId }),
        }
      );
      refundJson = await refundRes.json();
      if (!refundRes.ok) throw new Error(refundJson.error || 'Refund failed');
      paymentStatus = 'refunded';
    }

    const updatePayload = {
      status: newStatus,
      paymentStatus,
      updatedAt: serverTimestamp(),
    };

    if (newStatus === 'cancelled') {
      updatePayload.cancelledBy = booking.cancelledBy || auth.currentUser.uid;
      updatePayload.cancelledAt = serverTimestamp();
      updatePayload.refundStatus = 'refunded';
      updatePayload.refundAmount = refundJson?.amount || null;
      updatePayload.refundId = refundJson?.refundId || null;
    }
    await updateDoc(bookingRef, updatePayload);

    const userDoc = await getDoc(doc(db, 'users', booking.passengerId));
    if (userDoc.exists()) {
      const userData = userDoc.data();
      const pushToken = userData.expoPushToken;
      if (pushToken) {
        await sendPushNotification(
          pushToken,
          'Booking Status Updated',
          `Your booking has been ${newStatus}.`,
          { rideId: booking.rideId, status: newStatus }
        );
      }
    }
    const rideSnap = await getDoc(doc(db, 'rides', booking.rideId));
    const rideData = rideSnap.data();
    await sendRideUpdateEmail(
        userDoc.data()?.email,
        'd-e9eec0c5a6b54fb9be6953aeeb6445e7',
        {
          userName: userDoc.data()?.name,
          pickup: rideData?.from,
          destination: rideData?.to,
          passengerName: userDoc.data()?.name,
          rideDate: rideData?.date,
          seatsRequested: 1,
          year: '2025',
          statusHeadline: `Your booking has been ${newStatus}.`,
          statusMessage: 'Please review more details in the app'
        }
    );

    if (onSuccess) onSuccess();
  } catch (error) {
    alert(`Failed to ${newStatus} booking. Please try again.`);
    if (onError) onError(error);
  }
};

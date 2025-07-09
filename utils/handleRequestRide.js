import { Alert } from 'react-native';
import { auth, db } from '../firebase/config';
import { collection, doc, getDoc, getDocs, query, where, addDoc, serverTimestamp } from 'firebase/firestore';
import { sendPushNotification } from './notifications';
import { initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { sendRideUpdateEmail } from './sendRideUpdateEmail';
export const handleRequestRide = async (ride) => {
  const functionsBaseUrl = 'https://us-central1-skiptheride.cloudfunctions.net';

  try {
    if (!auth.currentUser) {
      Alert.alert('Authentication Error', 'You must be logged in to request a ride.');
      return;
    }

    if (ride.driverId === auth.currentUser.uid) {
      Alert.alert('Invalid Request', 'You cannot request your own ride.');
      return;
    }

    const existingBookingSnapshot = await getDocs(
      query(collection(db, 'bookings'), where('rideId', '==', ride.id), where('passengerId', '==', auth.currentUser.uid))
    );
    if (!existingBookingSnapshot.empty) {
      Alert.alert('Already Requested', "You've already requested this ride.");
      return;
    }

    const acceptedBookingsSnapshot = await getDocs(
      query(collection(db, 'bookings'), where('rideId', '==', ride.id), where('status', '==', 'accepted'))
    );
    if (acceptedBookingsSnapshot.size >= ride.seatsAvailable) {
      Alert.alert('Ride Full', 'This ride is already full.');
      return;
    }

    const driverDoc = await getDoc(doc(db, 'users', ride.driverId));

    if (!driverDoc.exists() || !driverDoc.data().stripeAccountId) {
      Alert.alert('Driver Not Ready', 'This driver is not set up for payouts yet.');
      return;
    }
    const driverStripeAccountId = driverDoc.data().stripeAccountId;

    // Step 1: Create/fetch Stripe Customer
    const userDocRef = doc(db, 'users', auth.currentUser.uid);
    const userDoc = await getDoc(userDocRef);

    let stripeCustomerId = userDoc.data()?.stripeCustomerId;

    if (!stripeCustomerId) {
      const res = await fetch(`${functionsBaseUrl}/createStripeCustomer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: auth.currentUser.uid,
          email: auth.currentUser.email,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error?.message || 'Failed to create Stripe customer.');
      stripeCustomerId = data.customerId;
    }

    const amount = ride.price * 100;

    const [paymentIntentRes, ephemeralKeyRes] = await Promise.all([
      fetch(`${functionsBaseUrl}/createPaymentIntent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount,
          connectedAccountId: driverStripeAccountId,
          customerId: stripeCustomerId,
        }),
      }),
      fetch(`${functionsBaseUrl}/createEphemeralKey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: stripeCustomerId }),
      }),
    ]);

    const paymentIntentData = await paymentIntentRes.json();
    const ephemeralKeyData = await ephemeralKeyRes.json();

    if (!paymentIntentRes.ok || !ephemeralKeyRes.ok) {
      throw new Error(paymentIntentData.error?.message || ephemeralKeyData.error?.message || 'Stripe setup failed.');
    }

    const { clientSecret, id: paymentIntentId } = paymentIntentData;
    const { secret: ephemeralKeySecret } = ephemeralKeyData;

    const { error: initError } = await initPaymentSheet({
      merchantDisplayName: 'ZuzuRide',
      paymentIntentClientSecret: clientSecret,
      customerId: stripeCustomerId,
      customerEphemeralKeySecret: ephemeralKeySecret,
      setupFutureUsage: 'on_session',
      allowsDelayedPaymentMethods: false,
      returnURL: 'skiptheride://stripe-redirect',
    });

    if (initError) {
      console.error('initPaymentSheet error:', initError);
      Alert.alert('Payment Error', `Could not initialize payment screen: ${initError.message}`);
      return;
    }

    const { error: paymentError } = await presentPaymentSheet();
    if (paymentError) {
      if (paymentError.code !== 'Canceled') {
        Alert.alert('Payment Failed', `An error occurred: ${paymentError.message}`);
      }
      return;
    }

    // Booking record
    await addDoc(collection(db, 'bookings'), {
      rideId: ride.id,
      passengerId: auth.currentUser.uid,
      driverId: ride.driverId,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),

      paymentIntentId: paymentIntentId,
      paymentStatus: 'authorized',
      refundStatus: 'none',
      refundAmount: null,
      refundId: null,

      cancelledBy: null,
      cancelledAt: null,
    });

    const pushToken = driverDoc.data().expoPushToken;
    if (pushToken) {
      await sendPushNotification(
        pushToken,
        'New Ride Request',
        `${auth.currentUser.displayName || 'A user'} has requested your ride.`,
        { rideId: ride.id }
      );
    }

    await sendRideUpdateEmail(
        driverDoc.data()?.email,
        'd-83379b4548d44e7e9d82447fbc40e739',
        {
          driverName: driverDoc.data()?.name,
          pickup: ride?.from,
          destination: ride?.to,
          passengerName: userDoc.data()?.name,
          rideDate: ride?.date,
          seatsRequested: 1,
          year: '2025',
        }
    );

    Alert.alert('Request Sent!', 'Your request has been sent. Payment is pending driver confirmation!');
  } catch (error) {
    console.error('handleRequestRide error:', error);
    Alert.alert('Error', error.message || 'Something went wrong. Please try again.');
  }
};

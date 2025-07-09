const functions = require('firebase-functions');
const stripe = require('stripe')("sk_test_51RaNgVGPmI4qbSqkF7NXz3K6DMBrPshPH98OKLXEZwb8TaBCzC95LDDqSMufBPzfUo6LSBTuvWTWSe6WJu2eRqPA000lOVcauP",{ apiVersion: '2023-10-16' });
const admin = require('firebase-admin');
const cors = require("cors");
const { onRequest } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");
const stripeWebhookSecret = defineString("STRIPE_WEBHOOK_SECRET");
admin.initializeApp();
const corsMiddleware = cors({ origin: true });
const sgMail = require('@sendgrid/mail');
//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


if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();


//================================================================================
// New Functions for Saved Cards
//================================================================================

/**
 * NEW: Creates a Stripe Customer object for a given Firebase user.
 * Saves the resulting customer ID to the user's document in Firestore.
 */
exports.createStripeCustomer = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    // Check for POST request
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const { userId, email } = req.body;
    if (!userId) {
      res.status(400).json({ error: { message: "Missing userId in request body." } });
      return;
    }

    try {
      // Create a customer in Stripe
      const customer = await stripe.customers.create({
        email: email, // Optional, but recommended
        metadata: {
          firebaseUID: userId,
        },
      });

      // Save the new customer ID to the user's Firestore document
      const userDocRef = db.collection('users').doc(userId);
      await userDocRef.set({ stripeCustomerId: customer.id }, { merge: true });

      res.status(200).json({ customerId: customer.id });

    } catch (error) {
      console.error("Error creating Stripe customer:", error);
      res.status(500).json({ error: { message: "Failed to create Stripe customer." } });
    }
  });
});


/**
 * NEW: Creates an Ephemeral Key for the Stripe Customer.
 * This key is used by the mobile SDK to securely display saved payment methods.
 */
exports.createEphemeralKey = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
        res.status(405).send('Method Not Allowed');
        return;
    }

    const { customerId } = req.body;
    if (!customerId) {
      res.status(400).json({ error: { message: "Missing customerId in request body." } });
      return;
    }

    try {
      // Use the latest Stripe API version for ephemeral keys
      const ephemeralKey = await stripe.ephemeralKeys.create(
        { customer: customerId },
        { apiVersion: '2023-10-16' } // Use a recent, stable Stripe API version
      );

      res.status(200).json({ secret: ephemeralKey.secret });

    } catch (error) {
      console.error("Error creating ephemeral key:", error);
      res.status(500).json({ error: { message: "Failed to create ephemeral key." } });
    }
  });
});


//================================================================================
// Updated Core Payment Functions
//================================================================================

/**
 * UPDATED: Creates a PaymentIntent, now linked to a Stripe Customer to enable
 * saving payment methods for future use.
 */
exports.createPaymentIntent = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
        res.status(405).send('Method Not Allowed');
        return;
    }

    // Now accepts customerId
    const { amount, connectedAccountId, customerId } = req.body;

    if (!amount || !connectedAccountId || !customerId) {
      res.status(400).json({ error: { message: "Missing required parameters: amount, connectedAccountId, or customerId." } });
      return;
    }

    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: 'usd',
        capture_method: 'manual',
        payment_method_types: ['card'],
        customer: customerId, // Link the payment to the customer
        setup_future_usage: 'on_session', // Crucial for saving the card
        transfer_data: {
          destination: connectedAccountId,
        },
        application_fee_amount: Math.floor(amount * 0.10),
      });

      res.status(200).json({
        clientSecret: paymentIntent.client_secret,
        id: paymentIntent.id
      });

    } catch (error) {
      console.error('createPaymentIntent error:', error);
      res.status(500).json({ error: { message: "Failed to create PaymentIntent." } });
    }
  });
});


/**
 * UPDATED: Captures a previously created PaymentIntent.
 */
exports.capturePayment = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
        res.status(405).send('Method Not Allowed');
        return;
    }

    const { paymentIntentId } = req.body;

    if (!paymentIntentId) {
      res.status(400).json({ error: { message: "Missing paymentIntentId." } });
      return;
    }

    try {
      const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId);
      res.status(200).json({ status: paymentIntent.status });
    } catch (error) {
      console.error('Capture error:', error);
      res.status(500).json({ error: { message: "Failed to capture payment." } });
    }
  });
});


/**
 * UPDATED: Cancels a previously created PaymentIntent.
 */
exports.cancelPayment = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') {
        res.status(405).send('Method Not Allowed');
        return;
    }

    const { paymentIntentId } = req.body;

    if (!paymentIntentId) {
      res.status(400).json({ error: { message: "Missing paymentIntentId." } });
      return;
    }

    try {
      await stripe.paymentIntents.cancel(paymentIntentId);
      res.status(200).json({ status: 'cancelled' });
    } catch (error) {
      console.error('Cancel error:', error);
      res.status(500).json({ error: { message: "Failed to cancel payment." } });
    }
  });
});

/**
 * UPDATED: Refund a Payment "Driver side logic".
 */
exports.refundPayment = functions.https.onRequest(async (req, res) => {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).send({ error: 'Method Not Allowed' });
  }

  const { paymentIntentId } = req.body;

  if (!paymentIntentId) {
    return res.status(400).send({ error: 'Missing paymentIntentId' });
  }

  try {
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
    });

    return res.status(200).send({
      success: true,
      refundId: refund.id,
      amount: refund.amount,
    });
  } catch (error) {
    console.error('Refund error:', error.message);
    return res.status(500).send({ error: error.message });
  }
});

/**
 * UPDATED: Refund a Payment "Passenger side logic".
 */
exports.refundPaymentPassenger = onRequest(async (req, res) => {
  try {
    const { paymentIntentId, refundPercentage = 100 } = req.body;
    if (!paymentIntentId || typeof refundPercentage !== 'number') {
      return res.status(400).json({ error: 'Missing paymentIntentId or refundPercentage' });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const amountToRefund = Math.round((paymentIntent.amount * refundPercentage) / 100);

    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amountToRefund,
    });

    return res.status(200).json({
      id: refund.id,
      amount: refund.amount,
      status: refund.status,
    });
  } catch (error) {
    console.error('Refund error:', error.message);
    return res.status(500).json({ error: error.message });
  }
});


//================================================================================
// Stripe Connect Onboarding Functions (UPDATED)
//================================================================================

exports.createStripeOnboardingLink = functions.https.onRequest(async (req, res) => {
  // --- Set CORS headers for preflight requests ---
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.set('Access-Control-Max-Age', '3600');
    return res.status(204).send('');
  }

  try {
    if (req.method !== 'POST') {
      return res.status(405).send('Method Not Allowed');
    }

    // --- Verify Firebase Auth token ---
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).send('Unauthorized: Missing or invalid authorization header.');
    }

    const idToken = authHeader.split('Bearer ')[1];
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const uid = decodedToken.uid;

    // --- Extract user data from request body ---
    const {
      firstName,
      lastName,
      email,
      dob,
      address,
      bank,
      ip = '127.0.0.1', // It's best practice to capture the real user IP
    } = req.body;

    // --- Check Firestore for existing Stripe Account ID ---
    const userRef = admin.firestore().collection('users').doc(uid);
    const userSnap = await userRef.get();
    let accountId = userSnap.data()?.stripeAccountId;

    // --- Step 1: Create a new Stripe account if one doesn't exist ---
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'custom',
        country: 'CA',
        email,
        business_type: 'individual',

        // --- Updated individual details ---
        individual: {
          first_name: firstName,
          last_name: lastName,
          email,
          dob,
          address,
          phone: '+13065550123',
          metadata: {
            job_title: 'driver',
          },
        },

        business_profile: {
            // MCC for "Taxicabs and Limousines"
            mcc: '4121',
            // Generic product description
            product_description: 'On-demand transportation and ride-sharing services.',
            // Placeholder website URL
            url: 'https://zuzuride.com',
        },

        external_account: {
          object: 'bank_account',
          country: 'CA',
          currency: 'CAD',
          // Per Stripe's requirements for Canada, this is the transit number + institution number
          routing_number: `${bank.transitNumber}${bank.institutionNumber}`,
          account_number: bank.accountNumber,
        },

        capabilities: {
          transfers: { requested: true },
          card_payments: { requested: true },
        },

        tos_acceptance: {
          date: Math.floor(Date.now() / 1000),
          ip,
        },
      });

      accountId = account.id;

      // Save the new Stripe account ID to the user's document in Firestore
      await userRef.set({ // Use set with merge true to create or update
        stripeAccountId: accountId,
        stripeOnboarded: false,
      }, { merge: true });
    }

    // --- Step 2: Create and return a new onboarding link ---
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: 'https://zuzuride.com/reauth', // Your actual refresh URL
      return_url: 'https://zuzuride.com/verification-complete', // Your actual return URL
      type: 'account_onboarding',
      collection_options: {
        fields: 'currently_due',
      },
    });

    return res.status(200).json({ url: accountLink.url });

  } catch (err) {
    console.error('❌ Stripe onboarding error:', err.message);
    // Provide a more user-friendly error message
    const errorMessage = err.type === 'StripeInvalidRequestError'
      ? 'There was an issue with the information provided. Please double-check your details and try again.'
      : 'An unexpected error occurred. Please try again later.';
    return res.status(500).json({ error: errorMessage, details: err.message });
  }
});


/**
 * Retrieves the status and details of a Stripe account.
 */
exports.checkStripeAccountStatus = functions.https.onRequest(async (req, res) => {
    // Add CORS
    res.set('Access-Control-Allow-Origin', '*');
    if (req.method === 'POST') {
        const { stripeAccountId } = req.body;

        if (!stripeAccountId) {
            return res.status(400).json({ error: 'Missing stripeAccountId' });
        }

        try {
            const account = await stripe.accounts.retrieve(stripeAccountId);

            return res.status(200).json({
                id: account.id,
                email: account.email,
                requirements: account.requirements,
                capabilities: account.capabilities,
                payouts_enabled: account.payouts_enabled,
                charges_enabled: account.charges_enabled,
                details_submitted: account.details_submitted,
            });
        } catch (error) {
            console.error('Error retrieving Stripe account:', error);
            return res.status(500).json({ error: error.message || 'Failed to retrieve account status' });
        }
    }
     // Handle pre-flight for other methods if needed
    return res.status(405).send({ error: 'Method Not Allowed' });
});


//================================================================================
// UPDATED FUNCTION FOR PAYOUTS DASHBOARD (onRequest)
//================================================================================
exports.getPayoutsAndBalance = functions.https.onRequest(async (req, res) => {
  // Set CORS headers for browser pre-flight requests
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Max-Age', '3600');
    return res.status(204).send('');
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Get data from the request body
  const { stripeAccountId } = req.body;

  if (!stripeAccountId) {
    return res.status(400).json({ error: 'Missing required field: stripeAccountId' });
  }


  try {
    // We make two parallel requests to Stripe for efficiency
    const [balance, payouts] = await Promise.all([
      // 1. Get the current and pending balance for the account
      stripe.balance.retrieve({
        stripeAccount: stripeAccountId,
      }),
      // 2. Get a list of the most recent payouts
      stripe.payouts.list({
        limit: 10, // Get the last 10 payouts
      }, {
        stripeAccount: stripeAccountId,
      }),
    ]);

    // Process the balance information
    // Balance amounts are in cents, so we find the CAD amounts
    const availableBalance = balance.available.find(b => b.currency === 'cad')?.amount || 0;
    const pendingBalance = balance.pending.find(b => b.currency === 'cad')?.amount || 0;

    // Process the payout history
    const pastPayouts = payouts.data.map(payout => ({
      id: payout.id,
      amount: payout.amount, // in cents
      currency: payout.currency.toUpperCase(),
      // arrival_date is a Unix timestamp, convert to ISO string for the frontend
      arrivalDate: new Date(payout.arrival_date * 1000).toISOString(),
      status: payout.status,
    }));

    // Send the successful response
    return res.status(200).json({
      success: true,
      availableBalance,
      pendingBalance,
      pastPayouts,
    });

  } catch (error) {
    console.error('Error fetching Stripe balance/payouts:', error);
    // Send an error response
    return res.status(500).json({
        error: 'Failed to retrieve payout information.',
        details: error.message
    });
  }
});
/**
 * Retrieves the primary external bank account details for a given Stripe Connected Account.
 */
exports.getConnectedAccountDetails = functions.https.onRequest(async (req, res) => {
  // Set CORS headers for browser pre-flight requests
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Max-Age', '3600');
    return res.status(204).send('');
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Get data from the request body
  const { stripeAccountId } = req.body;

  if (!stripeAccountId) {
    return res.status(400).json({ error: 'Missing required field: stripeAccountId' });
  }

  try {
    // List the external accounts, filtering for bank accounts and limiting to 1
    const externalAccounts = await stripe.accounts.listExternalAccounts(
      stripeAccountId,
      { object: 'bank_account', limit: 1 }
    );

    if (externalAccounts.data.length === 0) {
      return res.status(404).json({ error: 'No bank account found for this Stripe account.' });
    }

    const bankAccount = externalAccounts.data[0];

    // Return the relevant, non-sensitive details
    return res.status(200).json({
      success: true,
      id: bankAccount.id,
      bankName: bankAccount.bank_name,
      last4: bankAccount.last4,
      routingNumber: bankAccount.routing_number,
      currency: bankAccount.currency.toUpperCase(),
      status: bankAccount.status,
    });

  } catch (error) {
    console.error("Error fetching connected account details:", error);
    return res.status(500).json({
        error: 'Failed to retrieve account details.',
        details: error.message
    });
  }
});

//================================================================================
// New Functions for Sending Emails
//================================================================================
const SENDGRID_API_KEY = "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";
sgMail.setApiKey(SENDGRID_API_KEY);
exports.sendRideUpdateEmail = functions.https.onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).send({ error: 'Method Not Allowed' });
  }

  const { to, templateId, dynamic_template_data } = req.body;

  // Validate required fields
  if (!to || !templateId || !dynamic_template_data) {
    return res.status(400).send({ error: 'Missing required fields (to, templateId, dynamic_template_data)' });
  }

  const msg = {
    to,
    from: 'support@zuzuride.com', // Must be a verified sender or domain
    templateId,
    dynamic_template_data,
  };

  try {
    await sgMail.send(msg);
    return res.status(200).send({
      success: true,
      message: 'Templated email sent successfully',
    });
  } catch (error) {
    console.error('SendGrid error:', error.response?.body || error.message);
    return res.status(500).send({ error: error.message });
  }
});
/**************************************************
******************NOT IN USE************************/
//================================================================================
// Payment Functions (No changes needed here, included for context)
//================================================================================

// 1. Create PaymentIntent (with connected account & optional platform fee)
//exports.createPaymentIntent = functions.https.onCall(async (data, context) => {
//  const { amount, connectedAccountId } = data.data;
//
//  if (!amount || !connectedAccountId) {
//    throw new functions.https.HttpsError('invalid-argument', 'Missing amount or connectedAccountId');
//  }
//
//  try {
//    const paymentIntent = await stripe.paymentIntents.create({
//      amount,
//      currency: 'usd',
//      capture_method: 'manual',
//      payment_method_types: ['card'],
//      transfer_data: {
//        destination: connectedAccountId,
//      },
//      // Optional: collect 10% platform fee
//      application_fee_amount: Math.floor(amount * 0.10),
//    });
//
//    return {
//      clientSecret: paymentIntent.client_secret,
//      id: paymentIntent.id
//    };
//  } catch (error) {
//    console.error('createPaymentIntent error:', error);
//    throw new functions.https.HttpsError('internal', 'Failed to create PaymentIntent');
//  }
//});
//
//// 2. Capture PaymentIntent (after driver accepts ride)
//exports.capturePayment = functions.https.onCall(async (data, context) => {
//  const { paymentIntentId } = data.data;
//
//  if (!paymentIntentId) {
//    throw new functions.https.HttpsError('invalid-argument', 'Missing paymentIntentId');
//  }
//
//  try {
//    const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId);
//    return { status: paymentIntent.status };
//  } catch (error) {
//    console.error('Capture error:', error);
//    throw new functions.https.HttpsError('internal', 'Failed to capture payment');
//  }
//});
//
//// 3. Cancel PaymentIntent (if driver rejects or no response)
//exports.cancelPayment = functions.https.onCall(async (data, context) => {
//  const { paymentIntentId } = data.data;
//
//  if (!paymentIntentId) {
//    throw new functions.https.HttpsError('invalid-argument', 'Missing paymentIntentId');
//  }
//
//  try {
//    await stripe.paymentIntents.cancel(paymentIntentId);
//    return { status: 'cancelled' };
//  } catch (error) {
//    console.error('Cancel error:', error);
//    throw new functions.https.HttpsError('internal', 'Failed to cancel payment');
//  }
//});
// Webhook handler to process the verification results
//exports.handleStripeWebhook = functions.https.onRequest(async (req, res) => {
//  const sig = req.headers['stripe-signature'];
//  const endpointSecret = "whsec_t7yNZtda0CnI2Etyrv2fb0J6JlaX6fqz"; // Use environment config for this
//
//  let event;
//  try {
//    event = stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret);
//  } catch (err) {
//    console.error('Webhook signature verification failed.', err.message);
//    return res.status(400).send(`Webhook Error: ${err.message}`);
//  }
//
//  if (event.type === 'identity.verification_session.verified') {
//    const session = event.data.object;
//    const uid = session.metadata.uid;
//
//    if (!uid) {
//        console.error('Webhook received without a uid in metadata.');
//        return res.status(400).send('Missing uid in metadata');
//    }
//
//    try {
//          const verification = await stripe.identity.verificationSessions.retrieve(session.id);
//          const verificationReport = await stripe.identity.verificationReports.retrieve(
//            verification.last_verification_report
//          );
//
//        // Utility function to download and re-upload a file with the correct purpose
//        const reuploadFileForAccount = async (fileId) => {
//            if (!fileId) return null;
//
//            // Step 1: Retrieve the original file object to get its URL for downloading
//            const originalFile = await stripe.files.retrieve(fileId);
//            if (!originalFile.url) {
//                console.error(`File ${fileId} does not have a downloadable URL.`);
//                return null;
//            }
//
//            // Step 2: Download the file content using its URL.
//            // This requires authentication with your secret key.
//            const response = await axios.get(originalFile.url, {
//                responseType: 'arraybuffer',
//                headers: { 'Authorization': `Bearer sk_test_51RaNgVGPmI4qbSqkF7NXz3K6DMBrPshPH98OKLXEZwb8TaBCzC95LDDqSMufBPzfUo6LSBTuvWTWSe6WJu2eRqPA000lOVcauP` } // Use your secret key here
//            });
//
//            // Step 3: Create a NEW file by uploading the downloaded content.
//            // THIS is where we set the correct purpose for Connect account verification.
//            const newFile = await stripe.files.create({
//                file: {
//                    data: response.data,
//                    name: originalFile.filename || 'id_document.jpg',
//                    type: originalFile.type || 'image/jpeg',
//                },
//                purpose: 'identity_document', // CRITICAL: This is the required purpose
//            });
//
//            return newFile.id;
//        };
//
//        // Re-upload all necessary files
//        const newDocumentFrontId = await reuploadFileForAccount(verificationReport.document?.files?.[0]);
//        const newDocumentBackId = await reuploadFileForAccount(verificationReport.document?.files?.[1]);
//        const newSelfieId = await reuploadFileForAccount(verificationReport.selfie?.selfie);
//
//        // Prepare the payload for the account update
//        const individualUpdatePayload = { verification: { document: {}, } };
//
//        if (newDocumentFrontId) {
//            individualUpdatePayload.verification.document.front = newDocumentFrontId;
//        }
//        if (newDocumentBackId) {
//            individualUpdatePayload.verification.document.back = newDocumentBackId;
//        }
//        if (newSelfieId) {
//            individualUpdatePayload.verification.additional_document = { front: newSelfieId };
//        }
//
//        // Only proceed if we have at least one document
//        if (!newDocumentFrontId) {
//           console.log('No document front found to attach.');
//           return res.json({ received: true, message: 'No document front found.' });
//        }
//
//        const userDoc = await admin.firestore().collection('users').doc(uid).get();
//        const accountId = userDoc.data()?.stripeAccountId;
//
//        if (!accountId) {
//             console.error(`No stripeAccountId found for uid: ${uid}`);
//             return res.status(400).send('Could not find Stripe Account ID for user.');
//        }
//
//        // Attach the NEWLY created file IDs to the Connected Account
//        await stripe.accounts.update(accountId, {
//            individual: individualUpdatePayload,
//        });
//
//        console.log(`✅ Successfully attached ID & Selfie to Stripe account ${accountId}`);
//
//    } catch (err) {
//      console.error('❌ Error attaching files to Stripe account:', err);
//      // It's often better to send a 200 to Stripe to prevent retries for logic errors
//      // and rely on your logs for debugging.
//    }
//  }
//
//  return res.json({ received: true });
//});
//
//exports.createStripeAccount = functions.https.onRequest(async (req, res) => {
//  try {
//    if (req.method !== 'POST') {
//      return res.status(405).send('Method Not Allowed');
//    }
//
//    const authHeader = req.headers.authorization;
//    if (!authHeader || !authHeader.startsWith('Bearer ')) {
//      return res.status(401).send('Unauthorized');
//    }
//
//    const idToken = authHeader.split('Bearer ')[1];
//    const decodedToken = await admin.auth().verifyIdToken(idToken);
//    const uid = decodedToken.uid;
//
//    const {
//      firstName,
//      lastName,
//      email,
//      dob,
//      address,
//      bank,
//      ip = '127.0.0.1',
//    } = req.body;
//
//    const account = await stripe.accounts.create({
//      type: 'custom',
//      country: 'CA',
//      email,
//      business_type: 'individual',
//      individual: {
//        first_name: firstName,
//        last_name: lastName,
//        email,
//        dob,
//        address,
//      },
//      external_account: {
//        object: 'bank_account',
//        country: 'CA',
//        currency: 'CAD',
//        routing_number: `${bank.transitNumber}${bank.institutionNumber}`,
//        account_number: bank.accountNumber,
//      },
//      capabilities: {
//        transfers: { requested: true },
//        card_payments: { requested: true },
//      },
//      tos_acceptance: {
//        date: Math.floor(Date.now() / 1000),
//        ip,
//      },
//    });
//
//    await admin.firestore().collection('users').doc(uid).update({
//      stripeAccountId: account.id,
//      stripeOnboarded: true,
//    });
//
//    return res.status(200).json({ accountId: account.id });
//  } catch (error) {
//    console.error('Stripe account creation failed:', error);
//    return res.status(500).json({ error: error.message });
//  }
//});
//exports.createIdentityVerificationSession = functions.https.onRequest(async (req, res) => {
//  try {
//    if (req.method !== 'POST') {
//      return res.status(405).send('Method Not Allowed');
//    }
//
//    const authHeader = req.headers.authorization;
//    if (!authHeader || !authHeader.startsWith('Bearer ')) {
//      return res.status(401).send('Unauthorized');
//    }
//
//    const idToken = authHeader.split('Bearer ')[1];
//    const decodedToken = await admin.auth().verifyIdToken(idToken);
//    const uid = decodedToken.uid;
//
//    const session = await stripe.identity.verificationSessions.create({
//      type: 'document',
//      metadata: { uid },
//      options: {
//        document: {
//          require_matching_selfie: true, // ✅ This enables selfie + liveness check
//        },
//      },
//    });
//
//    return res.status(200).json({ url: session.url, sessionId: session.id });
//  } catch (error) {
//    console.error('Stripe Identity session error:', error);
//    return res.status(500).json({ error: error.message });
//  }
//});
//

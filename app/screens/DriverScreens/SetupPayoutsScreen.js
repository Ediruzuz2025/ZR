import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
  ActivityIndicator, KeyboardAvoidingView
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

// --- Enhanced Form Validation Schema ---
const provincesAndTerritories = [ 'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT' ];
const schema = yup.object().shape({
    firstName: yup.string().matches(/^[A-Za-z]+$/, 'First name can only contain letters').required('First name is required'),
    lastName: yup.string().matches(/^[A-Za-z]+$/, 'Last name can only contain letters').required('Last name is required'),
    email: yup.string().email('Invalid email format').required('Email is required'),
    dobDay: yup.number().typeError('Day must be a number').min(1, 'Day must be at least 1').max(31, 'Day must be at most 31').required('Day is required'),
    dobMonth: yup.number().typeError('Month must be a number').min(1, 'Month must be at least 1').max(12, 'Month must be at most 12').required('Month is required'),
    dobYear: yup.number().typeError('Year must be a number').min(1900, 'Invalid year').max(new Date().getFullYear() - 18, 'You must be at least 18 years old').required('Year is required'),
    address: yup.string().required('Address is required'),
    city: yup.string().matches(/^[A-Za-z\s]+$/, 'City can only contain letters and spaces').required('City is required'),
    province: yup.string().oneOf(provincesAndTerritories, 'Invalid province/territory').required('Province is required'),
    postalCode: yup.string().transform(value => value.toUpperCase()).matches(/^[A-Z]\d[A-Z] \d[A-Z]\d$/, 'Invalid postal code format (e.g., A1A 1A1)').required('Postal code is required'),
    transitNumber: yup.string().matches(/^\d{5}$/, 'Transit number must be 5 digits').required('Transit number is required'),
    institutionNumber: yup.string().matches(/^\d{3}$/, 'Institution number must be 3 digits').required('Institution number is required'),
    accountNumber: yup.string().matches(/^\d{7,12}$/, 'Account number must be between 7 and 12 digits').required('Account number is required'),
});


const Card = ({ title, children }) => (
  <View style={styles.card}>
    {title && <Text style={styles.cardTitle}>{title}</Text>}
    {children}
  </View>
);

const LoadingIndicator = () => (
    <View style={styles.centered}>
        <ActivityIndicator size="large" color="#555" />
        <Text style={styles.loadingText}>Loading Account Details...</Text>
    </View>
);


const AccountDetailsView = ({ bankAccount, navFunc }) => (
    <View>

        <Card>
            <Text style={styles.title}>Payout Account is Connected</Text>
            <Text style={styles.subtitle}>This is the bank account where your payouts will be sent.</Text>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Bank</Text><Text style={styles.detailValue}>{bankAccount.bankName}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Account</Text><Text style={styles.detailValue}>**** {bankAccount.last4}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Status</Text><Text style={[styles.detailValue, styles.status, styles[`status_${bankAccount.status}`]]}>{bankAccount.status.replace('_', ' ').toUpperCase()}</Text></View>
            <TouchableOpacity style={[styles.button,{marginTop:20}]} onPress={navFunc}><Text style={styles.buttonText}>Check transactions & Balance</Text></TouchableOpacity>
        </Card>

    </View>
);

// --- Component for the onboarding form ---
const PayoutOnboardingForm = () => {
  const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: yupResolver(schema),
    mode: 'onBlur',
  });

//  const onSubmit = async (data) => {
//    try {
//        const auth = getAuth();
//        const currentUser = auth.currentUser;
//        if (!currentUser) throw new Error("Authentication error. Please sign in again.");
//
//        const token = await currentUser.getIdToken();
//
//        const dob = {
//            day: parseInt(data.dobDay, 10),
//            month: parseInt(data.dobMonth, 10),
//            year: parseInt(data.dobYear, 10),
//        };
//        const address = {
//            line1: data.address,
//            city: data.city,
//            state: data.province,
//            postal_code: data.postalCode,
//        };
//        const bank = {
//            transitNumber: data.transitNumber,
//            institutionNumber: data.institutionNumber,
//            accountNumber: data.accountNumber,
//        };
//
//        const res = await fetch('https://us-central1-skiptheride.cloudfunctions.net/createStripeOnboardingLink', {
//            method: 'POST',
//            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
//            body: JSON.stringify({
//                firstName: data.firstName,
//                lastName: data.lastName,
//                email: data.email,
//                dob,
//                address,
//                bank,
//                ip: '127.0.0.1'
//            }),
//        });
//
//        const json = await res.json();
//        if (!res.ok || !json.url) throw new Error(json.error || 'Failed to create onboarding link.');
//
//        const supported = await Linking.canOpenURL(json.url);
//        if (supported) {
//            await Linking.openURL(json.url);
//        } else {
//            Alert.alert(`Could not open the URL: ${json.url}`);
//        }
//
//    } catch (err) {
//        Alert.alert('Submission Error', err.message);
//    }
//  };
  const onSubmit = async (data) => {
    try {
      const auth = getAuth();
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("Authentication error. Please sign in again.");

      const token = await currentUser.getIdToken();

      const dob = {
        day: parseInt(data.dobDay, 10),
        month: parseInt(data.dobMonth, 10),
        year: parseInt(data.dobYear, 10),
      };

      const address = {
        line1: data.address,
        city: data.city,
        state: data.province,
        postal_code: data.postalCode,
      };

      const bank = {
        transitNumber: data.transitNumber,
        institutionNumber: data.institutionNumber,
        accountNumber: data.accountNumber,
      };

      const res = await fetch('https://us-central1-skiptheride.cloudfunctions.net/createOrUpdateStripeAccount', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          dob,
          address,
          bank,
          ip: '127.0.0.1', // You may fetch this dynamically later
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || 'Failed to create or update Stripe account.');
      }

      Alert.alert('Success', 'Your payout setup has been saved successfully!');

    } catch (err) {
      console.error('❌ Error in onSubmit:', err.message);
      Alert.alert('Submission Error', err.message);
    }
  };


  const renderTextInput = (name, label, placeholder, options = {}) => (
    <View key={name} style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <Controller name={name} control={control} render={({ field: { value, onChange, onBlur } }) => (
        <TextInput style={[styles.input, errors[name] && styles.inputError]} value={value || ''} onChangeText={onChange} onBlur={onBlur} placeholder={placeholder} placeholderTextColor="#999" {...options} />
      )} />
      {errors[name] && <Text style={styles.error}>{errors[name].message}</Text>}
    </View>
  );

  return (
    <>
      <Card title="Personal Information">
        {renderTextInput('firstName', 'First Name', 'John', { autoCapitalize: 'words' })}
        {renderTextInput('lastName', 'Last Name', 'Doe', { autoCapitalize: 'words' })}
        {renderTextInput('email', 'Email', 'john.doe@example.com', { keyboardType: 'email-address' })}
        <Text style={styles.label}>Date of Birth</Text>
        <View style={styles.row}>
            <View style={styles.flex}>{renderTextInput('dobDay', 'Day', 'DD', { keyboardType: 'number-pad', maxLength: 2 })}</View>
            <View style={styles.flex}>{renderTextInput('dobMonth', 'Month', 'MM', { keyboardType: 'number-pad', maxLength: 2 })}</View>
            <View style={styles.flex}>{renderTextInput('dobYear', 'Year', 'YYYY', { keyboardType: 'number-pad', maxLength: 4 })}</View>
        </View>
      </Card>
      <Card title="Address">
        {renderTextInput('address', 'Street Address', '123 Main St', { autoCapitalize: 'words' })}
        {renderTextInput('city', 'City', 'Anytown', { autoCapitalize: 'words' })}
        <View style={styles.row}>
            <View style={styles.flex}>{renderTextInput('province', 'Province', 'ON', { autoCapitalize: 'characters', maxLength: 2 })}</View>
            <View style={styles.flex}>{renderTextInput('postalCode', 'Postal Code', 'A1A 1A1', { autoCapitalize: 'characters', maxLength: 7 })}</View>
        </View>
      </Card>
      <Card title="Banking Details">
        {renderTextInput('transitNumber', 'Transit Number', '12345', { keyboardType: 'number-pad', maxLength: 5 })}
        {renderTextInput('institutionNumber', 'Institution Number', '001', { keyboardType: 'number-pad', maxLength: 3 })}
        {renderTextInput('accountNumber', 'Account Number', '123456789', { keyboardType: 'number-pad', maxLength: 12 })}
      </Card>
      <TouchableOpacity style={styles.button} onPress={handleSubmit(onSubmit)}>
        <Text style={styles.buttonText}>Submit & Continue to Stripe</Text>
      </TouchableOpacity>
    </>
  );
};


// --- Main Screen Component ---
export default function SetupPayoutsScreen({navigation}) {
  const [isLoading, setIsLoading] = useState(true);
  const [bankAccount, setBankAccount] = useState(null);
  const auth = getAuth();

  const fetchAccountDetails = useCallback(async (user) => {
    if (!user) {
        setIsLoading(false);
        return;
    }

    try {
      const db = getFirestore();
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists() && userDoc.data().stripeAccountId) {
        // Get the Stripe Account ID from the user's document
        const stripeAccountId = userDoc.data().stripeAccountId;

        // ======================= MODIFIED SECTION =======================
        // This fetch call now sends the stripeAccountId in the body
        // and does not use the authentication token, as per the
        // cloud function you provided.
        const res = await fetch('https://us-central1-skiptheride.cloudfunctions.net/getConnectedAccountDetails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ stripeAccountId: stripeAccountId }),
        });
        // ==============================================================

        const data = await res.json();
        if (!res.ok){
        console.log(Error(data.error || 'Failed to fetch account details.'));
        return;
        }

        setBankAccount(data);
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
        setIsLoading(true);
        setBankAccount(null);
        fetchAccountDetails(user);
    });
    return () => unsubscribe();
  }, [auth, fetchAccountDetails]);



  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {isLoading ? (
            <LoadingIndicator />
          ) : bankAccount ? (
            <AccountDetailsView bankAccount={bankAccount} navFunc={() => navigation.navigate('PayoutsDashboardScreen')}  />
          ) : (
            <PayoutOnboardingForm />
          )}
        </ScrollView>
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
}

// --- Styles (with additions for new components) ---
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: {  paddingVertical: 10, flexGrow: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 50 },
  loadingText: { marginTop: 10, fontSize: 16, color: '#555' },
  title: { textAlign: 'center', fontSize: 20, fontWeight: 'bold', color: '#000', marginBottom: 8 },
  subtitle: { textAlign: 'center', fontSize: 16, color: '#545454', lineHeight: 22, marginBottom: 20 },
  card: { backgroundColor: '#fff', padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  cardTitle: { fontSize: 20, fontWeight: '600', color: '#333', marginBottom: 16, borderBottomWidth: 1, borderBottomColor: '#eee', paddingBottom: 10 },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, color: '#333', marginBottom: 8, fontWeight: '500' },
  input: { backgroundColor: '#f9f9f9', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 16, paddingVertical: Platform.OS === 'ios' ? 14 : 12, fontSize: 16, color: '#333' },
  inputError: { borderColor: '#D92D20', backgroundColor: '#FFF9F9' },
  error: { color: '#D92D20', fontSize: 12, marginTop: 6 },
  row: { flexDirection: 'row', marginHorizontal: -6, },
  flex: { flex: 1, marginHorizontal: 6 },
  button: { backgroundColor: '#000', borderRadius: 10, paddingVertical: 16, alignItems: 'center', marginHorizontal: 20, marginTop: 10 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  detailLabel: { fontSize: 16, color: '#555' },
  detailValue: { fontSize: 16, color: '#111', fontWeight: '600' },
  status: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden', fontSize: 12, fontWeight: 'bold' },
  status_new: { backgroundColor: '#E0EFFF', color: '#0052CC' },
  status_verified: { backgroundColor: '#E3FCEF', color: '#006644' },
  status_errored: { backgroundColor: '#FFEBE6', color: '#BF2600' },

});

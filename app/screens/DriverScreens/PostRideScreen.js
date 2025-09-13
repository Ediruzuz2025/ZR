import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, Platform, KeyboardAvoidingView, ScrollView, Switch, ActivityIndicator
} from 'react-native';
import ngeohash from 'ngeohash';
import { addDoc, collection, serverTimestamp, doc, getDoc, setDoc, GeoPoint } from 'firebase/firestore';
import { db, auth } from '../../../firebase/config';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { sendPushNotification } from '../../../utils/notifications';
import { sendRideUpdateEmail } from '../../../utils/sendRideUpdateEmail';
import { getCoordinatesForCity } from '../../../utils/getCoordinatesForCity';
import { getRoutePolyline } from '../../../utils/getRoutePolyline';

const GOOGLE_MAPS_API_KEY = 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8';


export default function PostRideScreen({ navigation }) {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [selectedDates, setSelectedDates] = useState([]);  //  array of Date objects
  const [time, setTime] = useState(new Date());
  const [isDatePickerVisible, setDatePickerVisibility] = useState(false);
  const [isTimePickerVisible, setTimePickerVisibility] = useState(false);
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [postAsDriver, setPostAsDriver] = useState(true);
  const [loading, setLoading] = useState(false);
  // New state for preferences
  const [luggage, setLuggage] = useState('Small'); // 'Small', 'Medium', 'Large'
  const [petsAllowed, setPetsAllowed] = useState(false);
  const [musicAllowed, setMusicAllowed] = useState(true);
  const [femaleOnly, setFemaleOnly] = useState(false);

  // State for Google Maps API data
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [distanceInKm, setDistanceInKm] = useState('');
  const [maxPrice, setMaxPrice] = useState(null);

  // This effect will run when 'from' or 'to' locations are updated
  useEffect(() => {
    if (from && from.details && to && to.details) {
      getDirections(from.details.place_id, to.details.place_id);
    }
  }, [from, to]);

  // --- Google Maps Routes API Call (Corrected Version) ---
    const getDirections = async (originId, destinationId) => {
      // The new endpoint for the Routes API
      const url = 'https://routes.googleapis.com/directions/v2:computeRoutes';

      const body = {
        origin: { placeId: originId },
        destination: { placeId: destinationId },
        travelMode: 'DRIVE',
      };

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            // The API Key is sent as a header in the new API
            'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
            // This header specifies we only want the distance and duration fields, which saves data
            'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters'
          },
          body: JSON.stringify(body)
        });

        const json = await response.json();

        if (json.routes && json.routes.length > 0) {
          const route = json.routes[0];
          const distanceInMeters = route.distanceMeters;
          // Duration is a string like "946s". We parse the number out of it.
          const durationInSeconds = parseInt(route.duration.slice(0, -1));

          // Simple function to format seconds into a readable string like "1h 35m"
          const hours = Math.floor(durationInSeconds / 3600);
          const minutes = Math.round((durationInSeconds % 3600) / 60);
          let durationText = '';
          if (hours > 0) {
            durationText += `${hours}h `;
          }
          durationText += `${minutes}m`;

          setEstimatedDuration(durationText.trim());

          // Calculate max price from the distance
          const distanceInKm = distanceInMeters / 1000;
          setDistanceInKm(distanceInKm);
          const calculatedMaxPrice = (distanceInKm * 0.72) + 5;
          setMaxPrice(calculatedMaxPrice.toFixed(2));

        } else {
          // Handle cases where the API returns an error
          console.error("Routes API Error:", json);
          Alert.alert("Route Calculation Error", json.error?.message || "Could not find a route.");
        }
      } catch (error) {
        console.error("Failed to call Routes API:", error);
        Alert.alert("API Error", "An error occurred while fetching route information.");
      }
    };


  const formatDate = (dateObj) => dateObj.toISOString().split('T')[0];
  const formatTime = (timeObj) => {
    const hh = timeObj.getHours().toString().padStart(2, '0');
    const mm = timeObj.getMinutes().toString().padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const addDateToList = (newDate) => {
    const iso = formatDate(newDate);
    // Avoid adding duplicate dates
    if (selectedDates.some(d => formatDate(d) === iso)) return;
    setSelectedDates(prev => [...prev, newDate].sort((a,b) => a - b));
  };

  const removeDateFromList = (isoDate) => {
    setSelectedDates(prev => prev.filter(d => formatDate(d) !== isoDate));
  };

  // --- Price Validation ---
  const handlePriceChange = (text) => {
      // Allow user to clear input
      if (text === '') {
          setPrice('');
          return;
      }

      const numericValue = parseFloat(text);
      // Check if price exceeds the calculated max price
      if (maxPrice && !isNaN(numericValue) && numericValue > parseFloat(maxPrice)) {
          Alert.alert(
              'Price Cap Exceeded',
              `Based on CRA guidelines, the maximum recommended price for this route is $${maxPrice}.`,
              [{ text: 'OK', onPress: () => setPrice(maxPrice.toString()) }]
          );
      } else {
          setPrice(text);
      }
  };


  const handlePostRide = async () => {
    setLoading(true);
    if (
      !from || !to ||
      selectedDates.length === 0 ||
      !time ||
      (postAsDriver && (!seatsAvailable || !price))
    ) {
      Alert.alert(
        'Missing Fields',
        'Please fill in all required fields and pick at least one date.'
      );
      return;
    }

    if (postAsDriver && maxPrice && parseFloat(price) > parseFloat(maxPrice)) {
        Alert.alert(
          'Price Limit',
          `Your price of $${price} exceeds the recommended maximum of $${maxPrice}. Please adjust it.`
        );
        return;
    }

    try {
      const rideCollection = collection(db, postAsDriver ? 'rides' : 'rideRequests');
      const formattedTime = formatTime(time);
      const currentUser = auth.currentUser;
      const polyline = await getRoutePolyline(from.data.description, to.data.description);
      const coords = await getCoordinatesForCity(from.data.description);

      if (!coords) {
        Alert.alert('Geocoding Error', 'Could not resolve pickup location to coordinates.');
        return;
      }

      const geopoint = new GeoPoint(coords.lat, coords.lng);
      const geohash = ngeohash.encode(coords.lat, coords.lng);

      if (!currentUser) {
          Alert.alert('Not Authenticated', 'You need to be logged in to post a ride.');
          return;
      }

      for (const date of selectedDates) {
        await addDoc(rideCollection, {
          ...(postAsDriver
            ? { driverId: currentUser.uid }
            : { userId: currentUser.uid }
          ),
          from: from.data.description,
          to: to.data.description,
          date: formatDate(date),
          time: formattedTime,
          ...(postAsDriver && {
            seatsAvailable: parseInt(seatsAvailable, 10),
            price: parseFloat(price),
            estimatedDuration,
            distanceInKm,
            preferences: {
              luggage,
              petsAllowed,
              musicAllowed,
              femaleOnly,
            }
          }),
          originLocation: {
            geopoint,
            geohash,
          },
          pathPolyline: polyline,
          notes,
          createdAt: serverTimestamp(),
          role: postAsDriver ? 'driver' : 'passenger',
        });
      }

      const userDocRef = doc(db, 'users', currentUser.uid);
      if (postAsDriver) {
        const userDocSnap = await getDoc(userDocRef);
        let stripeAccountId = userDocSnap.data()?.stripeAccountId;

        if (!stripeAccountId) {
          const account = await fetch('https://us-central1-skiptheride.cloudfunctions.net/createMinimalStripeAccount', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${await currentUser.getIdToken()}`,
            },
            body: JSON.stringify({ email: currentUser.email }),
          }).then(res => res.json());

          stripeAccountId = account.id;

          await setDoc(userDocRef, {
            stripeAccountId,
            stripeOnboarded: false,
          }, { merge: true });
        }else{console.log("Already setup")}
      }
      if (postAsDriver) {
        const driverPreferences = {
          luggage,
          petsAllowed,
          musicAllowed,
          femaleOnly
        };
        await setDoc(userDocRef, {
          driverPreferences: driverPreferences
        }, { merge: true });
      }

      // Send push notification (existing logic)
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const expoPushToken = userDocSnap.data().expoPushToken;
        if (expoPushToken) {
          await sendPushNotification(
            expoPushToken,
            'Ride Posted',
            `Your ${postAsDriver ? 'ride' : 'ride request'} has been posted successfully!`,
            { type: 'ride_posted' }
          );
        }
      }
      await sendRideUpdateEmail(
        userDocSnap.data()?.email,
        'd-3b931d9fbd194a99848f56339430ba7a',
        {
          userName: userDocSnap.data().name,
          pickup: from.data.description,
          destination: to.data.description,
          year: '2025',
        }
      );
      Alert.alert('Success!', 'Your ride(s) have been posted.');
      navigation.goBack();
    } catch (err) {
      console.error("Error posting ride or updating preferences:", err);
      Alert.alert('Error', 'Could not post ride(s). Please try again later.');
    }finally{ setLoading(false); }
  };


  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, postAsDriver && styles.toggleActive]}
            onPress={() => setPostAsDriver(true)}
          >
            <Text style={[styles.toggleText, postAsDriver && styles.toggleTextActive]}>Driver</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, !postAsDriver && styles.toggleActive]}
            onPress={() => setPostAsDriver(false)}
          >
            <Text style={[styles.toggleText, !postAsDriver && styles.toggleTextActive]}>Passenger</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.innerContainer}>
            {/* FROM / TO */}
            <Text style={styles.title}>Travel Itinerary</Text>
            <Text style={styles.header}>Enter the origin and destination of your trip!</Text>
            <Text style={styles.header}>Origin</Text>
            <GooglePlacesAutocomplete
              placeholder="From (City)"
              onPress={(data, details = null) => setFrom({data, details})}
              query={{ key: GOOGLE_MAPS_API_KEY, language: 'en', types: '(cities)', components: 'country:ca' }}
              fetchDetails
              enablePoweredByContainer={false}
              styles={{
                container: { ...styles.autocompleteContainer, zIndex: 10 },
                textInput: styles.autocompleteInput,
                listView: { backgroundColor: '#fff' },
              }}
              textInputProps={{ placeholderTextColor: '#545454' }}
            />
            <Text style={styles.header}>Destination</Text>
            <GooglePlacesAutocomplete
              placeholder="To (City)"
              onPress={(data, details = null) => setTo({data, details})}
              query={{ key: GOOGLE_MAPS_API_KEY, language: 'en', types: '(cities)', components: 'country:ca' }}
              fetchDetails
              enablePoweredByContainer={false}
              styles={{
                container: { ...styles.autocompleteContainer, zIndex: 9 },
                textInput: styles.autocompleteInput,
                listView: { backgroundColor: '#fff' },
              }}
              textInputProps={{ placeholderTextColor: '#545454' }}
            />

            {estimatedDuration && (
                <Text style={styles.durationText}>
                    Estimated Trip Time: {estimatedDuration}
                </Text>
            )}

            <View style={styles.separator} />
            {/* MULTIPLE DATES */}
            {/* MULTIPLE DATES */}
            <Text style={styles.title}>Ride Schedule</Text>
            <Text style={styles.header}>Enter the date and time of your travel, you can select multiple dates.</Text>

            <View style={styles.inlinePickerRow}>
              <TouchableOpacity onPress={() => setDatePickerVisibility(true)} style={styles.inlineBtn}>
                <Text style={styles.inlineBtnText}>＋ Add Date</Text>
              </TouchableOpacity>
              <View style={styles.inlineChipGroup}>
                {selectedDates.map(d => {
                  const iso = formatDate(d);
                  return (
                    <View key={iso} style={styles.inlineChip}>
                      <Text style={styles.inlineChipText}>{iso}</Text>
                      <TouchableOpacity onPress={() => removeDateFromList(iso)}>
                        <Text style={styles.removeText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Date Picker Modal */}
            <DateTimePickerModal
              isVisible={isDatePickerVisible}
              mode="date"
              onConfirm={(picked) => {
                if (picked) {
                  const normalized = new Date(Date.UTC(picked.getFullYear(), picked.getMonth(), picked.getDate()));
                  addDateToList(normalized);
                }
                setDatePickerVisibility(false);
              }}
              onCancel={() => setDatePickerVisibility(false)}
            />

            {/* TIME */}
            <View style={styles.inlinePickerRow}>
              <TouchableOpacity onPress={() => setTimePickerVisibility(true)} style={styles.inlineBtn}>
                <Text style={styles.inlineBtnText}>🕒 Pick Time</Text>
              </TouchableOpacity>
              <Text style={styles.inlineTimeText}>{formatTime(time)}</Text>
            </View>

            {/* Time Picker Modal */}
            <DateTimePickerModal
              isVisible={isTimePickerVisible}
              mode="time"
              is24Hour
              onConfirm={(picked) => {
                if (picked) setTime(picked);
                setTimePickerVisibility(false);
              }}
              onCancel={() => setTimePickerVisibility(false)}
            />


            {/* Show seats and price only in Driver mode */}
            {postAsDriver && (
              <>
                <View style={styles.separator} />
                <Text style={styles.title}>Ride Details</Text>
                <Text style={styles.header}>Number of available seats</Text>
                <View style={styles.seatSelectionRow}>
                    {[1, 2, 3, 4, 5].map((number) => (
                        <TouchableOpacity
                            key={number}
                            // We convert the number to a string to keep the state type consistent
                            onPress={() => setSeatsAvailable(String(number))}
                            style={[
                                styles.seatButton,
                                // Check for equality against the string version of the number
                                seatsAvailable === String(number) && styles.seatButtonActive
                            ]}
                        >
                            <Text style={[
                                styles.seatButtonText,
                                seatsAvailable === String(number) && styles.seatButtonTextActive
                            ]}>
                                {number}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
                <Text style={styles.header}>Price per seat</Text>
                {maxPrice && (
                    <Text style={styles.priceCapText}>
                        Suggested max: ${maxPrice} (CRA Guideline)
                    </Text>
                )}
                <TextInput style={styles.input} placeholder="Price per seat ($)" placeholderTextColor="#aaa" value={price} onChangeText={handlePriceChange} keyboardType="decimal-pad" />

                <View style={styles.separator} />


                {/* Luggage Preference */}
                <Text style={styles.title}>Luggage Allowance</Text>
                <View style={styles.preferenceRow}>
                    {['Small', 'Medium', 'Large'].map((size) => (
                        <TouchableOpacity key={size} style={[styles.preferenceBtn, luggage === size && styles.preferenceBtnActive]} onPress={() => setLuggage(size)}>
                            <Text style={[styles.preferenceBtnText, luggage === size && styles.preferenceBtnTextActive]}>{size}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
                <View style={styles.separator} />
                <Text style={styles.title}>Ride Preferences</Text>
                {/* Other Preferences */}
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>Pets Allowed</Text>
                    <Switch value={petsAllowed} onValueChange={setPetsAllowed} trackColor={{false: '#767577', true: '#276EF1'}} thumbColor={'#e5e5e5'}/>
                </View>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>Music Allowed</Text>
                    <Switch value={musicAllowed} onValueChange={setMusicAllowed} trackColor={{false: '#767577', true: '#276EF1'}} thumbColor={'#e5e5e5'}/>
                </View>
                 <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>Female Only</Text>
                    <Switch value={femaleOnly} onValueChange={setFemaleOnly} trackColor={{false: '#767577', true: '#276EF1'}} thumbColor={'#e5e5e5'}/>
                </View>
              </>
            )}
            <View style={styles.separator} />
            <Text style={styles.title}>Notes</Text>
            <Text style={styles.header}>Enter any important details for the trip.</Text>
            <TextInput style={styles.textArea} placeholder="e.g., meeting point, no strong scents" placeholderTextColor="#aaa" value={notes} onChangeText={setNotes} multiline />

            <TouchableOpacity style={styles.postButton} onPress={handlePostRide}>
            {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ):
              (<Text style={styles.postButtonText}> Post Ride</Text>)}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFF" },
  scrollContainer: { paddingHorizontal: 20, paddingBottom: 50 },
  innerContainer: { flexGrow: 1 },
  autocompleteContainer: {
    marginBottom: 10,
    flex: 0
  },
  autocompleteInput: {
    height: 50,
    paddingHorizontal: 15,
    backgroundColor: '#e5e5e5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  durationText: {
    textAlign: 'center',
    fontWeight: 'bold',
    color: '#276EF1',
    marginVertical: 10,
    fontSize: 16
  },
  priceCapText: {
    textAlign: 'right',
    color: '#545454',
    marginBottom: 5,
    marginRight: 10,
    fontSize: 12,
    fontStyle: 'italic',
  },
  inlinePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    flexWrap: 'wrap',
  },
  inlineBtn: {
    backgroundColor: '#000',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    marginRight: 10,
    marginBottom: 5,
  },
  inlineBtnText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  inlineTimeText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  inlineChipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flex: 1,
  },
  inlineChip: {
    flexDirection: 'row',
    backgroundColor: '#e5e5e5',
    borderRadius: 15,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    margin: 4,
  },
  inlineChipText: {
    color: '#000',
    marginRight: 8,
    fontWeight: '500',
  },
  removeText: {
    color: 'red',
    fontWeight: 'bold',
  },
  input: {
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    backgroundColor: '#e5e5e5',
    borderWidth: 1,
    borderColor: '#ddd'
  },
  textArea: {
    borderRadius: 10,
    padding: 15,
    height: 100,
    marginBottom: 20,
    backgroundColor: '#e5e5e5',
    borderWidth: 1,
    borderColor: '#ddd',
    textAlignVertical: 'top',
  },
  postButton: {
    backgroundColor: '#000',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  postButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 20,
    marginHorizontal:20,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: '#fff',
    borderBottomWidth:1,
    borderBottomColor: "#000"
  },
  toggleText: {
    color: '#545454',
    fontWeight: 'bold',
  },
  toggleTextActive: {
    color: '#000',
    fontWeight: 'bold',
  },
  separator: {
    height: 1,
    width: '90%',
    alignSelf: 'center',
    backgroundColor: '#e0e0e0',
    marginVertical: 25,
  },
  title: {
    fontSize: 20,
    marginBottom: 10,
    marginTop: 25,
    fontWeight: 'bold',
  },
  header: {
    fontSize: 15,
    margin: 10,
    fontWeight: '500',
    color: '#545454'
  },
  preferenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 20,
  },
  preferenceBtn: {
    paddingVertical: 10,
    paddingHorizontal: 25,
    borderRadius: 20,
    backgroundColor: '#e5e5e5',
    borderWidth: 1,
    borderColor: '#ddd'
  },
  preferenceBtnActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  preferenceBtnText: {
    color: '#000',
    fontWeight: 'bold',
  },
  preferenceBtnTextActive: {
    color: '#fff',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 5,
    marginBottom: 10,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#545454'
  },
  seatSelectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around', // This spreads the buttons out evenly
    alignItems: 'center',
    marginBottom: 10,
    width: '80%'
  },
  seatButton: {
    width: 30,
    height: 30,
    borderRadius: 25, // This makes it a perfect circle
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e5e5e5',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  seatButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  seatButtonText: {
    color: '#000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  seatButtonTextActive: {
    color: '#fff',
  },
});


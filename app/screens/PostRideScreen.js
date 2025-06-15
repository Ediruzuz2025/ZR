import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Alert,
  TouchableOpacity, Platform, KeyboardAvoidingView, ScrollView
} from 'react-native';
import { addDoc, collection, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase/config';
import { sendPushNotification } from '../../utils/notifications';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function PostRideScreen({ navigation }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedDates, setSelectedDates] = useState([]);  // <-- array of Date objects
  const [time, setTime] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [postAsDriver, setPostAsDriver] = useState(true);

  const formatDate = (dateObj) => dateObj.toISOString().split('T')[0];
  const formatTime = (timeObj) => {
    const hh = timeObj.getHours().toString().padStart(2, '0');
    const mm = timeObj.getMinutes().toString().padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const addDateToList = (newDate) => {
    const iso = formatDate(newDate);
    if (selectedDates.some(d => formatDate(d) === iso)) return;
    setSelectedDates(prev => [...prev, newDate]);
  };

  const removeDateFromList = (isoDate) => {
    setSelectedDates(prev => prev.filter(d => formatDate(d) !== isoDate));
  };

  const handlePostRide = async () => {
    if (
      !from ||
      !to ||
      selectedDates.length === 0 ||
      !time ||
      (postAsDriver && (!seatsAvailable || !price))
    ) {
      Alert.alert(
        'Missing fields',
        'Please fill in all required fields and pick at least one date.'
      );
      return;
    }

    try {
      const rideCollection = collection(db, postAsDriver ? 'rides' : 'rideRequests');
      const formattedTime = formatTime(time);

      for (const date of selectedDates) {
        await addDoc(rideCollection, {
          ...(postAsDriver
            ? { driverId: auth.currentUser.uid }
            : { userId: auth.currentUser.uid }
          ),
          from,
          to,
          date: formatDate(date),
          time: formattedTime,
          ...(postAsDriver && {
            seatsAvailable: parseInt(seatsAvailable, 10),
            price: parseFloat(price),
          }),
          notes,
          createdAt: serverTimestamp(),
          role: postAsDriver ? 'driver' : 'passenger',
        });
      }

      // 🟡 Fetch the current user's expoPushToken from Firestore
      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const expoPushToken = userDocSnap.data().expoPushToken;
        if (expoPushToken) {
          await sendPushNotification(
            expoPushToken,
            '✅ Ride Posted',
            `Your ${postAsDriver ? 'ride' : 'ride request'} has been posted!`,
            { type: 'ride_posted' }
          );
        }
      }

      Alert.alert('Ride(s) posted!', 'Your ride(s) have been successfully posted.');
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not post ride(s). Try again later.');
    }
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
              onPress={(data) => setFrom(data.description)}
              query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)', components: 'country:ca', }}
              fetchDetails
              enablePoweredByContainer={false}
              styles={{
                container: { ...styles.autocompleteContainer, zIndex: 10 },
                textInputContainer: styles.autocompleteInputContainer,
                textInput: styles.autocompleteInput,
                listView: { backgroundColor: '#fff' },
              }}
              textInputProps={{
                  placeholderTextColor: '#545454', // Set your desired hint text color here
              }}
            />
            <Text style={styles.header}>Destination</Text>
            <GooglePlacesAutocomplete
              placeholder="To (City)"
              onPress={(data) => setTo(data.description)}
              query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)', components: 'country:ca', }}
              fetchDetails
              enablePoweredByContainer={false}
              styles={{
                container: { ...styles.autocompleteContainer, zIndex: 5 },
                textInputContainer: styles.autocompleteInputContainer,
                textInput: styles.autocompleteInput,
                listView: { backgroundColor: '#fff' },
              }}
              textInputProps={{
                  placeholderTextColor: '#545454', // Set your desired hint text color here
              }}
            />
            <View style={styles.separator} />
            {/* MULTIPLE DATES */}
            <Text style={styles.title}>Ride Schedule</Text>
            <Text style={styles.header}>Enter the date and time of your travel</Text>
            <View style={styles.inlinePickerRow}>
              <TouchableOpacity onPress={() => setShowDatePicker(!showDatePicker)} style={styles.inlineBtn}>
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
            {showDatePicker && (
              <DateTimePicker
                value={new Date()}
                mode="date"
                themeVariant="light"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(e, picked) => {
                  setShowDatePicker(false);
                  if (picked) {
                    const normalizedDate = new Date(
                      Date.UTC(picked.getFullYear(), picked.getMonth(), picked.getDate())
                    );
                    addDateToList(normalizedDate);
                  }
                }}

              />
            )}

            {/* TIME */}
            <View style={styles.inlinePickerRow}>
              <TouchableOpacity onPress={() => setShowTimePicker(!showTimePicker)} style={styles.inlineBtn}>
                <Text style={styles.inlineBtnText}>🕒 Pick Time</Text>
              </TouchableOpacity>
              <Text style={styles.inlineTimeText}>{formatTime(time)}</Text>
            </View>
            {showTimePicker && (
              <DateTimePicker
                value={time}
                mode="time"
                themeVariant="light"
                is24Hour
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, picked) => {
                  setShowTimePicker(false);
                  if (picked) setTime(picked);
                }}
              />
            )}

            {/* Show seats and price only in Driver mode */}
            {postAsDriver && (
              <>

                <View style={styles.separator} />
                <Text style={styles.title}>Empty Seats</Text>
                <Text style={styles.header}>Enter the number of empty seats</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Seats Available"
                  placeholderTextColor="#aaa"
                  value={seatsAvailable}
                  onChangeText={setSeatsAvailable}
                  keyboardType="number-pad"
                />
                <Text style={styles.title}>Pricing</Text>
                <Text style={styles.header}>Enter a fair price per seat for your trip.</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Price per seat ($)"
                  placeholderTextColor="#aaa"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                />
              </>
            )}
            <View style={styles.separator} />
            <Text style={styles.title}>Notes</Text>
            <Text style={styles.header}>Enter any important details for the trip.</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Notes (optional)"
              placeholderTextColor="#aaa"
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <TouchableOpacity style={styles.postButton} onPress={handlePostRide}>
              <Text style={styles.postButtonText}> Post Ride</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFF" },
  scrollContainer: { padding: 20, paddingBottom: 50 },
  innerContainer: { flexGrow: 1 },
  autocompleteContainer: {
    marginBottom: 10,
    paddingHorizontal: 10,
    flex: 0
  },
  autocompleteInputContainer: {
    marginBottom: 0,
    padding: 0,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  autocompleteInput: {
    height: 50,
    paddingHorizontal: 10,
    backgroundColor: '#e5e5e5',
  },
  inlinePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  inlineBtn: {
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginRight: 10,
  },
  inlineBtnText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  inlineTimeText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1E293B',
    backgroundColor: '#e5e5e5',
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  inlineChipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  inlineChip: {
    flexDirection: 'row',
    backgroundColor: '#e5e5e5',
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
    margin: 4,
  },
  inlineChipText: {
    color: '#000',
    marginRight: 6,
    fontWeight: '500',
  },
  removeText: {
    color: 'red',
    fontWeight: 'bold',
  },
  input: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#e5e5e5',

  },
  textArea: {
    borderRadius: 10,
    padding: 12,
    height: 90,
    marginBottom: 10,
    backgroundColor: '#e5e5e5',
    textAlignVertical: 'top',
  },
  postButton: {
    backgroundColor: '#000',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  postButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#e5e5e5',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 20,
    marginHorizontal: 20,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: '#000',
  },
  toggleText: {
    color: '#000',
    fontWeight: 'bold',
  },
  toggleTextActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
  separator: {
    height: 3,
    width: '50%',
    backgroundColor: '#545454',
    borderRadius: 12,
    marginBottom: 30,
    marginTop: 20,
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
});

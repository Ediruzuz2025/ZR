import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
  TouchableOpacity, RefreshControl, Image,
} from 'react-native';
import {
  collection, getDocs, query, where, addDoc, serverTimestamp, doc, getDoc,
} from 'firebase/firestore';
import { auth, db } from '../../firebase/config';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import Icon from 'react-native-vector-icons/Ionicons';
import { sendPushNotification } from '../../utils/notifications';

export default function FindRideScreen({ navigation }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showDriverRides, setShowDriverRides] = useState(true);

  const searchRides = async () => {
    try {
      setLoading(true);
      let collectionName = showDriverRides ? 'rides' : 'rideRequests';
      let q = query(collection(db, collectionName));

      if (!from && !to) return null;
      if (from) q = query(q, where('from', '==', from));
      if (to) q = query(q, where('to', '==', to));

      const snapshot = await getDocs(q);
      const today = new Date().toISOString().split('T')[0];

      const ridePromises = snapshot.docs.map(async docSnap => {
        const ride = { id: docSnap.id, ...docSnap.data() };
        const dateToCheck = Array.isArray(ride.dates) ? ride.dates[0] : ride.date;

        if (!dateToCheck || dateToCheck < today) return null;

        const userIdField = showDriverRides ? ride.driverId : ride.userId;
        const userRef = doc(db, 'users', userIdField);
        const userSnap = await getDoc(userRef);
        const user = userSnap.exists() ? userSnap.data() : {};

        return {
          ...ride,
          user,
          rideDate: dateToCheck, // Used for sorting
        };
      });

      const unsortedRides = (await Promise.all(ridePromises)).filter(Boolean);

      const sortedRides = unsortedRides.sort(
        (a, b) => new Date(a.rideDate) - new Date(b.rideDate)
      );

      setRides(sortedRides);
    } catch (error) {
      console.error('Error fetching rides:', error);
      alert('Something went wrong while searching.');
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    searchRides();
  }, [showDriverRides]);


  const handleRequestRide = async (ride) => {
    if (ride.driverId === auth.currentUser.uid) {
      alert("You cannot request your own ride.");
      return;
    }

    try {
      // Check if the user has already requested this ride
      const existingBookingSnapshot = await getDocs(
        query(
          collection(db, 'bookings'),
          where('rideId', '==', ride.id),
          where('passengerId', '==', auth.currentUser.uid)
        )
      );

      if (!existingBookingSnapshot.empty) {
        alert("You've already requested this ride.");
        return;
      }

      // Check if ride is full
      const acceptedBookingsSnapshot = await getDocs(
        query(
          collection(db, 'bookings'),
          where('rideId', '==', ride.id),
          where('status', '==', 'accepted')
        )
      );

      if (acceptedBookingsSnapshot.size >= ride.seatsAvailable) {
        alert('This ride is already full.');
        return;
      }

      // Create new booking
      await addDoc(collection(db, 'bookings'), {
        rideId: ride.id,
        passengerId: auth.currentUser.uid,
        driverId: ride.driverId,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      // Notify driver
      const driverDoc = await getDoc(doc(db, 'users', ride.driverId));
      if (driverDoc.exists()) {
        const driverData = driverDoc.data();
        const pushToken = driverData.expoPushToken;

        if (pushToken) {
          await sendPushNotification(
            pushToken,
            'New Ride Request',
            `Someone has requested a ride from ${ride.from} to ${ride.to}.`,
            { rideId: ride.id }
          );
        }
      }

      alert('Your ride request has been sent!');
    } catch (error) {
      console.error('Booking error:', error);
      alert('Unable to request ride at the moment.');
    }
  };



  const onRefresh = async () => {
    setRefreshing(true);
    await searchRides();
    setRefreshing(false);
  };

  const formatDateUTC = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date));
  };


  const RideCard = ({ ride }) => (
    <View style={styles.rideCard}>
      <View style={styles.routeHeader}>
        <View style={styles.routePoint}>
          <Icon name="ellipse" size={10} color="#60A5FA" />
          <Text style={styles.routeLabel}>{ride.from}</Text>
        </View>

        <View style={styles.routeArrow} />

        <View style={styles.routePoint}>
          <Icon name="location" size={14} color="#34D399" />
          <Text style={styles.routeLabel}>{ride.to}</Text>
        </View>
      </View>
      {/* Ride Date & Time */}
        <View style={styles.metaRow}>
          <Icon name="calendar-outline" size={16} color="#94A3B8" />
          <Text style={styles.rideMeta}>{formatDateUTC(ride.date)}</Text>

          <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
          <Text style={styles.rideMeta}>{ride.time}</Text>
        </View>
      {showDriverRides && <Text style={styles.details}>Seats Available: {ride.seatsAvailable}</Text>}
      {showDriverRides && <Text style={styles.details}>Price: ${ride.price}</Text>}
      {ride.notes && <Text style={styles.notes}>Note: {ride.notes}</Text>}

      {!showDriverRides &&
          <View style={styles.driverInfo}>
            <View style={styles.driverRow}>
              <Icon name="person-circle-outline" size={20} color="#F1F5F9" />
              <Text style={styles.driverName}>{ride.user.name}</Text>
            </View>
            <TouchableOpacity
              style={styles.chatButton}
              onPress={() => {
                if (ride.userId === auth.currentUser.uid) {
                  alert("You cannot start a chat with yourself.");
                  return;
                }

                navigation.navigate('Chat', {
                  rideId: ride.id,
                  otherUserId: ride.userId,
                });
              }}
            >
              <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
              <Text style={styles.chatButtonText}> Chat</Text>
            </TouchableOpacity>
          </View>

      }
      {showDriverRides &&
        <View style={styles.driverInfo}>
          <View style={styles.driverRow}>
            <Icon name="person-circle-outline" size={20} color="#F1F5F9" />
            <Text style={styles.driverName}>{ride.user.name}</Text>
          </View>
          <TouchableOpacity
            style={styles.chatButton}
            onPress={() => {
              if (ride.userId === auth.currentUser.uid) {
                alert("You cannot start a chat with yourself.");
                return;
              }

              navigation.navigate('Chat', {
                rideId: ride.id,
                otherUserId: ride.driverId,
              });
            }}
          >
            <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
            <Text style={styles.chatButtonText}> Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity
              style={styles.chatButton}
              onPress={() => handleRequestRide(ride)}
            >
              <Icon name="id-card-outline" size={18} color="#fff" />
              <Text style={styles.requestText}> Request</Text>
            </TouchableOpacity>
        </View>
      }
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>Travel Itinerary</Text>
        <Text style={styles.header2}>Origin</Text>
        <GooglePlacesAutocomplete
          placeholder="From (City)"
          onPress={(data) => setFrom(data.description)}
          query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)' }}
          fetchDetails
          enablePoweredByContainer={false}
          textInputProps={{
            placeholderTextColor: '#aaa', // Set your desired hint text color here
          }}
          styles={{
            container: { marginBottom: 10, padding: 0, flex: 0 },
            textInputContainer: {
              marginBottom: 0,
              padding: 0,
              borderRadius: 10,
              overflow: 'hidden',
              backgroundColor: '#FAF6E9',
            },
            textInput: {
              height: 50,
              paddingHorizontal: 10,
              backgroundColor: '#FAF6E9',
            },
            listView: { backgroundColor: '#1c1c1c' },
          }}

        />
        <Text style={styles.header2}>Destination</Text>
        <GooglePlacesAutocomplete
          placeholder="To (City)"
          onPress={(data) => setTo(data.description)}
          query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)' }}
          fetchDetails
          enablePoweredByContainer={false}
          textInputProps={{
            placeholderTextColor: '#aaa', // Set your desired hint text color here
          }}
          styles={{
            container: { marginBottom: 10, padding: 0, flex: 0 },
            textInputContainer: {
              marginBottom: 0,
              padding: 0,
              borderRadius: 10,
              overflow: 'hidden',
              backgroundColor: '#FAF6E9',
            },
            textInput: {
              height: 50,
              paddingHorizontal: 10,
              backgroundColor: '#FAF6E9',
            },

            listView: { backgroundColor: '#1c1c1c' },
          }}

        />

        <TouchableOpacity style={styles.searchBtn} onPress={searchRides}>
          <Text style={styles.searchText}>🔍 Search Rides</Text>
        </TouchableOpacity>

        <View style={styles.toggleRow}>
          <TouchableOpacity
            onPress={() => {setShowDriverRides(true);}}
            style={[styles.toggleBtn, showDriverRides && styles.toggleActive]}
          >
            <Text style={[styles.toggleText, showDriverRides && styles.toggleTextActive]}>🚗 Driver Rides</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {setShowDriverRides(false); }}

            style={[styles.toggleBtn, !showDriverRides && styles.toggleActive]}
          >
            <Text style={[styles.toggleText, !showDriverRides && styles.toggleTextActive]}>🧍‍♂️ Passenger Requests</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />
        ) : (
          <FlatList
            data={rides}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <RideCard ride={item} />}
            contentContainerStyle={{ paddingBottom: 30 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            ListEmptyComponent={!loading && (
              <Text style={styles.noRides}>No rides found. Try adjusting your search.</Text>
            )}
            style={{ marginTop: 20 }}
          />
        )}
      </View>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => navigation.navigate('PostRide')}
      >
        <Text style={styles.floatingButtonText}>＋ Post Request</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFFDF6" },
  container: { padding: 20, flex: 1 },
  header: { fontSize: 26, fontWeight: 'bold', marginBottom: 20, color: '#fff' },
  searchBtn: {
    backgroundColor: '#222831',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginVertical: 10,
  },
  searchText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  rideCard: {
    backgroundColor: '#222831',
    padding: 16,
    borderRadius: 20,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  rideText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
    color: '#fff',
  },
  details: {
    fontSize: 14,
    color: '#ccc',
    marginBottom: 2,
  },
  notes: {
    fontStyle: 'italic',
    color: '#aaa',
    marginTop: 6,
  },
  requestBtn: {
    marginTop: 10,
    backgroundColor: '#22c55e',
    paddingVertical: 8,
    borderRadius: 6,
  },
  requestText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  noRides: {
    textAlign: 'center',
    marginTop: 30,
    fontSize: 16,
    color: '#aaa',
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  driverImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  driverName: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FAF6E9',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: '#222831',
  },
  toggleText: {
    color: '#000',
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#fff',
  },
  floatingButton: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: '#222831',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 100,
  },
  floatingButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 20,
    marginBottom: 10,
    fontFamily: "DeliusUnicase-Bold",
  },
  header2: {
    fontSize: 15,
    margin: 10,
    fontFamily: "Delius-Regular",
    color: '#393E46'
  },
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#3B82F6',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginTop: 10,
  },
  chatButtonText: {
    color: '#fff',
    fontSize: 14,
    marginLeft: 6,
    fontWeight: 'bold',
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: '#334155',
    paddingBottom: 10,
    marginBottom: 12,
  },

  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '40%',
  },

  routeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E2E8F0',
    flexShrink: 1,
  },

  routeArrow: {
    flex: 1,
    height: 1,
    backgroundColor: '#475569',
    marginHorizontal: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 4,
  },

  rideMeta: {
    fontSize: 14,
    color: '#94A3B8',
    marginLeft: 4,
  },
  driverInfo: {
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 10,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  driverName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#E5E7EB',
  },

  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },

  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },
});

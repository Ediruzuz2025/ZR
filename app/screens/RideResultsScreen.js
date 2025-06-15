import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
  TouchableOpacity, RefreshControl,
} from 'react-native';
import { collection, getDocs, query, where, addDoc, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../firebase/config';
import Icon from 'react-native-vector-icons/Ionicons';
import {
  Button, Box
} from '@gluestack-ui/themed';
export default function RideResultsScreen({ route, navigation }) {
  const { from, to, showDriverRides } = route.params;

  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRides = async () => {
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
          rideDate: dateToCheck,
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
    fetchRides();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRides();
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

      <View style={styles.metaRow}>
        <Icon name="calendar-outline" size={16} color="#94A3B8" />
        <Text style={styles.rideMeta}>{formatDateUTC(ride.date)}</Text>

        <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
        <Text style={styles.rideMeta}>{ride.time}</Text>
          {showDriverRides && <><Icon name="cash-outline" size={16} color="#16610E" style={{ marginLeft: 12 }} />
          <Text style={[styles.rideMeta, { color: '#16610E' }]}>{`$${ride.price}`}</Text></>}
      </View>

      <View style={styles.driverInfo}>
        <View style={styles.bookRow}>
          <View style={styles.driverRow}>
              <TouchableOpacity
                onPress={() => navigation.navigate('ProfileView', { userId: ride.driverId })}
              >
                <Icon name="person-circle-outline" size={20} color="#444" />
              </TouchableOpacity>

              <Text style={styles.driverName}>{ride.user.name}</Text>
          </View>
           <>
             <Button size="sm" bg="black" action="primary"
              onPress={() => {
                if (ride.driverId === auth.currentUser.uid) {
                  alert("You cannot start a chat with yourself.");
                  return;
                }

                navigation.navigate('Chat', {
                  rideId: ride.id,
                  otherUserId: showDriverRides ? ride.driverId : ride.userId,
                });
              }}>
              <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
              <Text style={styles.chatButtonText}> Chat</Text>
             </Button>
             <Button size="sm" bg="black" action="primary"
             onPress={() => {
                if (ride.driverId === auth.currentUser.uid) {
                  alert("You cannot request ride with yourself.");
                  return;
                }
                handleRequestRide(ride)}}>
                <Icon name="id-card-outline" size={18} color="#fff" />
                <Text style={styles.chatButtonText}> Request</Text>
             </Button>
          </>
        </View>
      </View>



    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
         ListHeaderComponent={() => (
           showDriverRides ? (
             <Text style={styles.title}>Driver Rides</Text>
           ) : (<Text style={styles.title}>Passenger Requests</Text>)
         )}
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
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  title: {
    color: '#000',
    fontWeight:'bold',
    textAlign:'center',
    fontSize: 20,
    marginBottom:10,
    marginHorizontal:20,
  },
  rideCard: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: "#e5e5e5",
    shadowColor: "#000",
    shadowRadius: 4.65,
    elevation: 6,
    marginHorizontal: 20,
  },
  routeHeader: {
    flexDirection: "column",
    marginBottom: 8,
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "center",
  },
  routeLabel: {
    color: "#000",
    marginLeft: 6,
    fontSize: 14,
    fontWeight: 'bold',
  },
  routeArrow: {
    height: 15,
    width:2,
    backgroundColor: "#000",
    marginLeft: -13,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  rideMeta: {
    fontSize: 13,
    color: "#444",
    marginLeft: 4,
  },
  driverInfo: {
    marginTop: 8,
  },
  bookRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: 'space-between'
  },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  driverName: {
    color: "#444",
    marginLeft: 6,
    fontSize: 14,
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

  noRides: { color: '#999', textAlign: 'center', marginTop: 40 },
});

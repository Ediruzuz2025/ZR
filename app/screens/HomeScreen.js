import React, { useEffect, useState, useRef } from "react";
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  Image,
  FlatList,
  ActivityIndicator,
} from "react-native";
import {
  Button,
} from '@gluestack-ui/themed';
import { db, auth } from "../../firebase/config";
import { collection, doc, getDoc, getDocs, query, where, addDoc, serverTimestamp } from "firebase/firestore";
import Ionicons from "react-native-vector-icons/Ionicons";
import Icon from "react-native-vector-icons/Ionicons";

const HomeScreen = ({ navigation }) => {
const scaleAnim = useRef(new Animated.Value(1)).current;
  const [userData, setUserData] = useState(null);
  const [nearbyRides, setNearbyRides] = useState([]);
  const [loadingRides, setLoadingRides] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const docSnap = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (docSnap.exists()) {
        const user = docSnap.data();
        setUserData(user);
        if (user.location) {
          fetchNearbyRides(user.location);
        }
      }
    };
    fetchUser();
  }, []);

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

  const formatDateUTC = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date));
  };

  const RideCard = ({ ride, navigation }) => {
    return (
      <View style={styles.rideCard}>
        {/* Route Info */}
        <View style={styles.routeHeader}>
          <View style={styles.routePoint}>
            <Icon name="ellipse" size={10} color="#60A5FA" />
            <Text style={styles.routeLabel}>{ride.fromCity}</Text>
          </View>
          <View style={styles.routeArrow} />
          <View style={styles.routePoint}>
            <Icon name="location" size={14} color="#34D399" />
            <Text style={styles.routeLabel}>{ride.toCity}</Text>
          </View>
        </View>

        {/* Date & Time */}
        <View style={styles.metaRow}>
          <Icon name="calendar-outline" size={16} color="#94A3B8" />
          <Text style={styles.rideMeta}>
            {formatDateUTC(ride.date)}
          </Text>
          <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
          <Text style={styles.rideMeta}>{ride.time}</Text>
        </View>

        {/* Seats and Price */}
        {ride.seatsAvailable !== undefined && (
          <Text style={styles.details}>Seats Available: {ride.seatsAvailable}</Text>
        )}
        {ride.price !== undefined && (
          <Text style={styles.details}>Price: ${ride.price}</Text>
        )}

        {ride.notes && <Text style={styles.notes}>Note: {ride.notes}</Text>}

        {/* Driver Info and Actions */}
        <View style={styles.driverInfo}>
          <View style={styles.bookRow}>
            <View style={styles.driverRow}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ProfileView', { userId: ride.driverId })}
                >
                  <Icon name="person-circle-outline" size={20} color="#F1F5F9" />
                </TouchableOpacity>

                <Text style={styles.driverName}>{ride.userName}</Text>
            </View>
            {ride.driverId !== auth.currentUser.uid && (
             <>
               <Button
                 bg="red"
                 _pressed={{
                   bg: 'blue',
                 }}

                onPress={() =>
                  navigation.navigate('Chat', {
                    rideId: ride.id,
                    otherUserId: ride.driverId,
                  })
                }>
                <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
                <Text style={styles.chatButtonText}> Chat</Text>
               </Button>
               <Button size="md" variant="solid" action="primary"  onPress={() => handleRequestRide(ride)}>
                  <Icon name="id-card-outline" size={18} color="#fff" />
                  <Text style={styles.chatButtonText}> Request</Text>
               </Button>
            </>
            )}
          </View>


        </View>
      </View>
    );
  };

 const fetchNearbyRides = async (location) => {
   setLoadingRides(true);
   try {
     const q = query(collection(db, 'rides'), where('from', '==', location));
     const snapshot = await getDocs(q);
     const today = new Date().toISOString().split('T')[0];

     const allValidRides = [];

     for (const docSnap of snapshot.docs) {
       const ride = { id: docSnap.id, ...docSnap.data() };
       const dateToCheck = Array.isArray(ride.dates) ? ride.dates[0] : ride.date;
       if (!dateToCheck || dateToCheck < today) continue;

       const userSnap = await getDoc(doc(db, 'users', ride.driverId));
       const driverData = userSnap.exists() ? userSnap.data() : {};

       allValidRides.push({
         ...ride,
         userName: driverData.name,
         userPhoto: driverData.photoURL,
         fromCity: ride.from,
         toCity: ride.to,
         rideDate: dateToCheck,
       });
     }

     // Sort by date (earliest first), then limit to 3
     const upcomingRides = allValidRides
       .sort((a, b) => new Date(a.rideDate) - new Date(b.rideDate))
       .slice(0, 3);

     setNearbyRides(upcomingRides);
   } catch (error) {
     console.error("Error fetching nearby rides:", error);
   } finally {
     setLoadingRides(false);
   }
 };




  if (!userData) return null;
  return (
    <View style={styles.container}>
      {/* Header Section */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.navigate("AppSettingsScreen")}>
          {userData.photoURL ? (
            <Image source={{ uri: userData.photoURL }} style={styles.avatar} />
          ) : (
            <Ionicons name="person-circle-outline" size={50} color="#000" />
          )}
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.name}>
            {userData.name?.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')} 👋
          </Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity onPress={() => navigation.navigate("FindRide")} style={styles.actionCard}>
          <Ionicons name="search" size={24} color="#fff" />
          <Text style={styles.actionLabel}>Find Ride</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate("PostRide")} style={styles.actionCard}>
          <Ionicons name="car" size={24} color="#fff" />
          <Text style={styles.actionLabel}>Post Ride</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate("My Bookings")} style={styles.actionCard}>
          <Ionicons name="calendar" size={24} color="#fff" />
          <Text style={styles.actionLabel}>Bookings</Text>
        </TouchableOpacity>
      </View>

      {/* Scrollable content */}
      <FlatList
        ListHeaderComponent={
          <>
            {/* Tip Section */}
            <View style={styles.tipCard}>
              <Text style={styles.tipTitle}>💡 Tip of the Day</Text>
              <Text style={styles.tipText}>
                Be Mindful of Schedule, come to pick up location 5-10 minutes before departure!
              </Text>
            </View>

            {/* Optional padding between sections */}
            <View style={{ height: 10 }} />
            <View style={styles.ridesHeaderContainer}>
                <Ionicons name="car" size={20} color="#000" style={{ marginRight: 8 }} />
                <Text style={styles.ridesHeaderText}>
                  Nearby Rides
                </Text>
            </View>
          </>
        }
        data={nearbyRides}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <RideCard ride={item} navigation={navigation} />
        )}
        ListEmptyComponent={
          loadingRides ? (
            <ActivityIndicator size="large" color="#1e293b" style={{ marginTop: 20 }} />
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      />
    </View>
  );

};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFDF6",
    paddingTop: 50,
    paddingHorizontal: 20,

  },
  backgroundAnimation: {
    position: "absolute",
    width: "100%",
    height: "100%",
    zIndex: -1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 30,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  headerText: {
    flex: 1,
  },
  greeting: {
    fontSize: 16,
    color: "#333",
  },
  name: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
  },
  roleBadge: {
    backgroundColor: "#ff8c00",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  roleText: {
    color: "#fff",
    fontWeight: "bold",
  },
  quickActionsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  actionCard: {
    backgroundColor: "#222831",
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    width: "30%",
    height: 100,
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 6,
  },
  actionLabel: {
    color: "#fff",
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
  section: {
    backgroundColor: "#222831",
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  sectionTitle: {
    color: "#fff",
    fontSize: 18,
    marginBottom: 10,
    fontWeight: "bold",
  },
  placeholderText: {
    color: "#aaa",
    fontSize: 14,
  },
  tipCard: {
    backgroundColor: "#444",
    padding: 15,
    borderRadius: 12,
  },
  tipTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
  },
  tipText: {
    color: "#ccc",
    fontSize: 14,
  },
  subtitle: {
    fontSize: 16,
    color: "#ccc",
    marginTop: 30,
    marginBottom: 10,
  },
  ridesHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  ridesHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },

  rideCard: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: "#222831",
    shadowColor: "#000",
    shadowRadius: 4.65,
    elevation: 6,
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
    color: "#fff",
    marginLeft: 6,
    fontSize: 14,
  },
  routeArrow: {
    height: 15,
    width:4,
    backgroundColor: "#fff",
    marginLeft: -13,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  rideMeta: {
    fontSize: 13,
    color: "#ccc",
    marginLeft: 4,
  },
  details: {
    fontSize: 13,
    color: "#ccc",
    marginBottom: 2,
  },
  notes: {
    fontSize: 13,
    fontStyle: "italic",
    color: "#aaa",
    marginTop: 4,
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
    color: "#fff",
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


});

export default HomeScreen;

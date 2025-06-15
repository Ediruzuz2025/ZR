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
  ActivityIndicator, Dimensions
} from "react-native";
import {
  Button, Box
} from '@gluestack-ui/themed';
import { db, auth } from "../../firebase/config";
import { collection, doc, getDoc, getDocs, query, where, addDoc, serverTimestamp } from "firebase/firestore";
import Ionicons from "react-native-vector-icons/Ionicons";
import Icon from "react-native-vector-icons/Ionicons";
import FindRideForm from './FindRideScreen';
const { height, width } = Dimensions.get('window');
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
          <Icon name="cash-outline" size={16} color="#16610E" style={{ marginLeft: 12 }} />
          <Text style={[styles.rideMeta, { color: '#16610E' }]}>{`$${ride.price}`}</Text>

        </View>

        {/* Driver Info and Actions */}
        <View style={styles.driverInfo}>
          <View style={styles.bookRow}>
            <View style={styles.driverRow}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ProfileView', { userId: ride.driverId })}
                >
                  <Icon name="person-circle-outline" size={20} color="#444" />
                </TouchableOpacity>

                <Text style={styles.driverName}>{ride.userName}</Text>
            </View>
            {ride.driverId !== auth.currentUser.uid && (
             <>
               <Button size="sm" bg="black" action="primary"
                onPress={() =>
                  navigation.navigate('Chat', {
                    rideId: ride.id,
                    otherUserId: ride.driverId,
                  })
                }>
                <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
                <Text style={styles.chatButtonText}> Chat</Text>
               </Button>
               <Button size="sm" bg="black" action="primary" onPress={() => handleRequestRide(ride)}>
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

        <FlatList
          ListHeaderComponent={
            <>
              {/* Top Header Section */}
              <View style={{ height: height * 0.4, position: 'relative' }}>
                <Image
                  source={require('../../assets/images/car-doodle.png')}
                  style={styles.topImage}
                  resizeMode="cover"
                />
                <View style={styles.headerRow}>
                  <Text style={styles.name}>
                    Hi, {userData.name?.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                  </Text>
                  <TouchableOpacity onPress={() => navigation.navigate("AppSettingsScreen")}>
                    {userData.photoURL ? (
                      <Image source={{ uri: userData.photoURL }} style={styles.avatar} />
                    ) : (
                      <View style={styles.initialAvatar}>
                        <Text style={styles.initialText}>
                          {userData.name?.charAt(0).toUpperCase() || 'U'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Form Overlay */}
              <View style={styles.overlayContainer}>
                <FindRideForm navigation={navigation} />
              </View>

              {/* Rides Header */}
              <View style={styles.ridesHeaderContainer}>
                <Ionicons name="car" size={20} color="#000" style={{ marginRight: 8 }} />
                <Text style={styles.ridesHeaderText}>Nearby Rides</Text>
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
            ) : (
              <View style={styles.emptyStateContainer}>
                <Ionicons name="car-outline" size={64} color="#9ca3af" style={{ marginBottom: 16 }} />
                <Text style={styles.emptyStateText}>No nearby rides found</Text>
                <Text style={styles.emptyStateSubText}>Try posting a ride or checking back later.</Text>
              </View>
            )
          }
          contentContainerStyle={{
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingBottom: 100,
          }}
          keyboardShouldPersistTaps="handled"
        />


    </View>
  );

};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  topImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
  },

  headerRow: {
    position: 'absolute',
    paddingTop: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },

  name: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },

  initialAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#276ef1',
    justifyContent: 'center',
    alignItems: 'center',
  },

  initialText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  overlayContainer: {
    marginTop: -height * 0.2, // pull it slightly up into the header section
    marginHorizontal: '5%',
    backgroundColor: '#e5e5e5',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingBottom: 5,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  emptyStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
  },

  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280', // gray-500
  },

  emptyStateSubText: {
    fontSize: 14,
    color: '#9ca3af', // gray-400
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  ridesHeaderContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 5, // 8% of screen height, adjust as needed
      marginBottom: 12,
      paddingHorizontal: 20,
  },
  ridesHeaderText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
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


});

export default HomeScreen;

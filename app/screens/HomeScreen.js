import React, { useEffect, useState, useRef } from "react";
import {View, ScrollView, Text, TouchableOpacity, StyleSheet, Animated, Alert, Image, FlatList, ActivityIndicator, Dimensions
} from "react-native";
import { db, auth, functions } from "../../firebase/config";
import { collection, doc, getDoc, getDocs, query, where, addDoc, serverTimestamp, GeoPoint } from "firebase/firestore";
import Ionicons from "react-native-vector-icons/Ionicons";
import Icon from "react-native-vector-icons/Ionicons";
import FindRideForm from './passenger/FindRideScreen';

import RideCard from '../components/RideCard';

import { httpsCallable } from 'firebase/functions';
import { useStripe } from '@stripe/stripe-react-native';
import { CardField } from '@stripe/stripe-react-native';

import { handleRequestRide } from '../../utils/handleRequestRide';
import { getCoordinatesForCity } from '../../utils/getCoordinatesForCity';
import ngeohash from 'ngeohash';

const { height, width } = Dimensions.get('window');
const HomeScreen = ({ navigation }) => {
  const [userData, setUserData] = useState(null);
  const [nearbyRides, setNearbyRides] = useState([]);
  const [loadingRides, setLoadingRides] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { confirmPayment } = useStripe();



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


 const fetchNearbyRides = async (location) => {
   // Show loading spinner while rides are being fetched
   setLoadingRides(true);

   try {
     // Get today’s date in YYYY-MM-DD format to filter past rides
     const today = new Date().toISOString().split('T')[0];

     // -------------------------------
     // STEP 1: Try to find exact city match
     // -------------------------------
     // Query Firestore for rides where the 'from' field exactly matches the requested location
     const exactMatchQuery = query(collection(db, 'rides'), where('from', '==', location));
     let snapshot = await getDocs(exactMatchQuery);

     // If matches are found, use them
     let docsToUse = snapshot.docs;

     // -------------------------------
     // STEP 2: If no exact match found, search by nearby coordinates
     // -------------------------------
     if (docsToUse.length === 0) {
       // Use Google Geocoding API to get lat/lng for the requested city
       const coords = await getCoordinatesForCity(location);
       if (!coords) {
         // If geocoding fails, stop here and show empty list
         console.warn('Could not geocode location:', location);
         setNearbyRides([]);
         return;
       }

       const centerLat = coords.lat;
       const centerLng = coords.lng;
       const radiusInKm = 140; // Define the search radius (you can adjust this as needed)

       // Fetch all rides from Firestore (note: not efficient for large datasets)
       const allRidesSnapshot = await getDocs(collection(db, 'rides'));

       // Filter rides to keep only those within radius from the geocoded point
       docsToUse = allRidesSnapshot.docs.filter((docSnap) => {
         const data = docSnap.data();
         const originLoc = data.originLocation;

         // Skip if the ride doesn't have valid origin coordinates
         if (!originLoc?.geopoint) return false;

         const rideLat = originLoc.geopoint.latitude;
         const rideLng = originLoc.geopoint.longitude;

         // Haversine formula to calculate distance between two lat/lng points
         const toRad = (deg) => (deg * Math.PI) / 180;
         const dLat = toRad(rideLat - centerLat);
         const dLon = toRad(rideLng - centerLng);
         const a =
           Math.sin(dLat / 2) ** 2 +
           Math.cos(toRad(centerLat)) *
             Math.cos(toRad(rideLat)) *
             Math.sin(dLon / 2) ** 2;
         const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
         const distance = 6371 * c; // Earth's radius in km

         // Include the ride only if it's within the defined radius
         return distance <= radiusInKm;
       });
     }

     // -------------------------------
     // STEP 3: Filter out past rides and enrich with driver data
     // -------------------------------
     const allValidRides = [];

     for (const docSnap of docsToUse) {
       const ride = { id: docSnap.id, ...docSnap.data() };

       // Use the first available date (supports array of dates or single date)
       const dateToCheck = Array.isArray(ride.dates) ? ride.dates[0] : ride.date;

       // Skip if ride is in the past or date is missing
       if (!dateToCheck || dateToCheck < today) continue;

       // Fetch the driver's user document to attach name/photo
       const userSnap = await getDoc(doc(db, 'users', ride.driverId));
       const driverData = userSnap.exists() ? userSnap.data() : {};

       // Add ride to the list with additional user info
       allValidRides.push({
         ...ride,
         userName: driverData.name,
         userPhoto: driverData.photoURL,
         fromCity: ride.from,
         toCity: ride.to,
         rideDate: dateToCheck,
       });
     }

     // -------------------------------
     // STEP 4: Sort and show up to 3 upcoming rides
     // -------------------------------
     const upcomingRides = allValidRides
       .sort((a, b) => new Date(a.rideDate) - new Date(b.rideDate)) // Sort by soonest date
       .slice(0, 3); // Limit to 3 rides

     // Update the UI with the results
     setNearbyRides(upcomingRides);

   } catch (error) {
     // Log any unexpected errors
     console.error('Error fetching nearby rides:', error);
   } finally {
     // Hide the loading spinner regardless of success/failure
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
            <RideCard ride={item} navigation={navigation} onRequestRide={handleRequestRide} />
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
    marginTop: -height * 0.2,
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
    color: '#6b7280',
  },

  emptyStateSubText: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  ridesHeaderContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 5,
      marginBottom: 12,
      paddingHorizontal: 20,
  },
  ridesHeaderText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },

});

export default HomeScreen;

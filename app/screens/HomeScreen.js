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
   setLoadingRides(true);
   try {
     {/*const q = query(collection(db, 'rides'), where('from', '==', location));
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

     setNearbyRides(upcomingRides);*/}
     const coords = await getCoordinatesForCity(location);
     const originLocation = new GeoPoint(coords.lat, coords.lng);
     console.log(location, coords.lat, coords.lng, originLocation );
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

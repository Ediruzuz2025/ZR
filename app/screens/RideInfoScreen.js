import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, ScrollView,
  TouchableOpacity, Image,
} from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { Ionicons } from '@expo/vector-icons';
import SettingsSection from '.././components/SettingsSection';

const RideInfoScreen = ({ route, navigation }) => {
  const { rideId } = route.params;
  const [ride, setRide] = useState(null);
  const [driver, setDriver] = useState(null);

  useEffect(() => {
    const fetchRide = async () => {
      const docRef = doc(db, 'rides', rideId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const rideData = docSnap.data();
        setRide(rideData);

        // Fetch driver profile
        const userRef = doc(db, 'users', rideData.driverId);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const data = userSnap.data();


          setDriver(data);
        }
      }
    };

    fetchRide();
  }, [rideId]);

  if (!ride) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {driver && (
        <View style={styles.userInfoRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('ProfileView', { userId: ride.driverId })}
          >
            {driver.photoURL ? (
              <Image source={{ uri: driver.photoURL }} style={styles.headerAvatar} />
            ) : (
              <View style={styles.headerAvatar}>
                <Text style={styles.headerInitials}>{getInitials(driver.name)}</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.nameRow}>
            <Text style={styles.userName}>{driver.name}</Text>
            {!driver.isVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color="#276EF1"
                  style={styles.verificationIcon}
                />
                <Text style={styles.verifiedText}>Verified profile</Text>
              </View>
            )}
          </View>
        </View>
      )}
      <View style={styles.bigDivider} />
      <SettingsSection
        title="Ride Information"
        items={[
          { label: 'From', value: ride.from },
          { label: 'To', value: ride.to },
          { label: 'Date', value: ride.date },
          { label: 'Time', value: ride.time },
          { label: 'Seats Available', value: ride.seatsAvailable?.toString() || '0' },
          { label: 'Notes', value: ride.notes, show: !!ride.notes },
          { label: 'Price (CAD)', value: `$${ride.price}` },
        ]}
      />
      <View style={styles.bigDivider} />
        <SettingsSection
          title="Driver Preferences"
          items={[
            {
              label: 'Luggage',
              // Safely access .luggage, default to 'Not specified' if it's missing
              value: ride?.preferences?.luggage ?? 'Not specified',
            },
            {
              label: 'Pets',
              // ride?.preferences?.petsAllowed will be undefined if any part of the chain is missing.
              // Undefined is falsy, so this safely defaults to 'Not Allowed'.
              value: ride?.preferences?.petsAllowed ? 'Allowed' : 'Not Allowed',
            },
            {
              label: 'Music',
              // Same logic as 'Pets'
              value: ride?.preferences?.musicAllowed ? 'Allowed' : 'Not Allowed',
            },
            // This conditional spread is already safe. If ride.preferences.femaleOnly is undefined,
            // it will be treated as false and nothing will be added to the array.
            ...(ride?.preferences?.femaleOnly ? [{
                label: 'Passenger type',
                value: 'Female only',
              }] : [])
          ]}
        />
    </ScrollView>
  );
};

function getInitials(name) {
  const names = name?.trim().split(' ') || [];
  if (names.length === 1) return names[0][0].toUpperCase();
  return (names[0][0] + (names[1]?.[0] || '')).toUpperCase();
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfoRow: {
    flexDirection: 'column',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: '#fff',
    padding: 10,
  },
  headerAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#276ef1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  headerInitials: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
  },
  verificationIcon: {
    marginRight: 4,
  },
  verifiedText: {
    fontSize: 11,
    color: '#276EF1',
    fontWeight: '500',
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111',
  },
  bigDivider: {
    height: 5,
    backgroundColor: '#e5e5e5',
    width: '100%',
  },
});

export default RideInfoScreen;

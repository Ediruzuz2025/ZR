import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { db } from "../../firebase/config";
import { Ionicons } from '@expo/vector-icons';
import SettingsSection from '.././components/SettingsSection'; // update the path if needed

const ProfileViewScreen = ({ route }) => {
  const { userId } = route.params;
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const userRef = doc(db, 'users', userId);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        setUser({
          ...data,
          preferences: data.driverPreferences || { smoking: false, pets: false, music: true },
          tripsCount: data.tripsCount ?? 0,
          emailVerified: data.emailVerified,
        });
      }
    };

    fetchUser();
  }, [userId]);

  if (!user) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.overlay}>
        {user.photoURL ? (
          <Image source={{ uri: user.photoURL }} style={styles.avatar} />
        ) : (
          <View style={styles.initialAvatar}>
            <Text style={styles.initialText}>{getInitials(user.name || 'U')}</Text>
          </View>
        )}
        <View style={styles.nameRow}>
          <Text style={styles.userName}>{user.name}</Text>
          {!user.isVerified && (
            <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#276EF1" style={styles.verificationIcon} />
              <Text style={styles.verifiedText}>Verified profile</Text>
            </View>
          )}
        </View>

        <View style={styles.nameRow}>
          <View style={styles.ratingSection}>
            <Ionicons name="star" size={18} color="#facc15" />
            <Text style={styles.ratingText}> {user.rating ? `${user.rating}/5.0` : 'N/A'} </Text>
          </View>
          <View style={styles.ratingSection}>
            <Ionicons name="car" size={18} color="#000" />
            <Text style={styles.ratingText}> {user.tripsCount} Trips </Text>
          </View>
        </View>

        <View style={styles.bigDivider} />

        <SettingsSection
          title="Verifications"
          items={[
            { label: "Driver's License Verified", icon: "shield-checkmark-outline", show: !user.isVerified },
            { label: "Email Address Verified", icon: "shield-checkmark-outline", show: user.emailVerified },
          ]}
        />

        {user.roles.isDriver && (
          <>
            <View style={styles.bigDivider} />
            <SettingsSection
              title="Vehicle Information"
              items={[
                {
                  label: "Vehicle",
                  value: `${user.vehicleInfo.make} ${user.vehicleInfo.model} - ${user.vehicleInfo.plateNumber}`
                },
                {
                  label: "Seats",
                  value: `${user.vehicleInfo.seats}`
                }
              ]}
            />
          </>
        )}

        <View style={styles.bigDivider} />
        <SettingsSection
          title="Preferences"
          items={[
          {
            label: 'Luggage',
            value: user.driverPreferences?.luggage? user.driverPreferences.luggage: 'Not specified',
          },
          {
            label: 'Pets',
            value: user.driverPreferences?.petsAllowed ? 'Allowed' : 'Not Allowed',
          },
          {
            label: 'Music',
            value: user.driverPreferences?.musicAllowed ? 'Allowed' : 'Not Allowed',
          },
          (user.driverPreferences?.femaleOnly ? {
              label: 'Passenger type',
              value: 'Female only',
            } : [])
        ]}
        />
      </View>
    </ScrollView>
  );
};

function getInitials(name) {
  const names = name.trim().split(' ');
  if (names.length === 0) return 'U';
  if (names.length === 1) return names[0][0].toUpperCase();
  return (names[0][0] + names[1][0]).toUpperCase();
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#fff",
  },
  overlay: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  initialAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#276ef1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  initialText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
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
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    color: '#545454',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bigDivider: {
    height: 5,
    backgroundColor: '#e5e5e5',
    width: '100%',
  },
});

export default ProfileViewScreen;

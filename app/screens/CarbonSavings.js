import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Dimensions } from 'react-native';
import { getAuth } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config'; // Assuming this path is correct for your project structure
import { Ionicons } from '@expo/vector-icons';

// Get the full width of the device's screen
const { width: screenWidth } = Dimensions.get('window');

// Calculate the image height based on the screen width to maintain an aspect ratio.
// For example, a 2:1 width-to-height ratio. You can adjust the multiplier (0.5) as needed.
const imageHeight = screenWidth * 0.5;

export default function CarbonSavingsScreen() {
  const [co2Grams, setCo2Grams] = useState(0);
  const [sharedRides, setSharedRides] = useState(0);
  const [sharedKm, setSharedKm] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      const user = getAuth().currentUser;
      if (!user) {
        console.log("No user is signed in.");
        return;
      }

      try {
        const userDocRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(userDocRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setCo2Grams(data.allTimeCo2SavedGrams || 0);
          setSharedRides(data.totalSharedRides || 0);
          setSharedKm(data.totalSharedKm || 0);
        } else {
          console.log("No such document for user!");
        }
      } catch (error) {
        console.error("Error fetching user data: ", error);
      }
    };

    fetchData();
  }, []);

  // Convert grams to kilograms and fix to one decimal place
  const co2Kg = (co2Grams / 1000).toFixed(1);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.co2Pill}>
          <Text style={styles.co2Value}>{co2Kg} kg</Text>
          <Ionicons name="leaf" size={24} color="#06923E" style={{ marginLeft: 8 }} />
        </View>
        <Text style={styles.co2Label}>Estimated CO₂ saved</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Smart way to travel</Text>
        <Text style={styles.sectionSub}>Ride-sharing helps reduce carbon emissions and traffic congestion.</Text>

        <View style={styles.statItem}>
          <Ionicons name="car" size={32} color="#000" />
          <View style={styles.statTextContainer}>
            <Text style={styles.statType}>Shared Stats</Text>
            <Text style={styles.statDetail}>
              {co2Grams} g CO₂ saved · {sharedRides} rides · {sharedKm} km shared
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>10 kg CO₂ is equal to...</Text>

        <View style={styles.statItem}>
          <Image style={styles.rideIcon} source={require('../../assets/icons/gas-station.png')}/>
          <View style={styles.statTextContainer}>
            <Text style={styles.statType}>1.1 gal</Text>
            <Text style={styles.statDetail}>of gas consumed</Text>
          </View>
        </View>

        <View style={styles.statItem}>
          <Image style={styles.rideIcon} source={require('../../assets/icons/tree.png')}/>
          <View style={styles.statTextContainer}>
            <Text style={styles.statType}>1 tree month</Text>
            <Text style={styles.statDetail}>of CO₂ absorption</Text>
          </View>
        </View>
      </View>

      {/* The image now uses a responsive height */}
      <Image
        source={require('../../assets/images/tesla-Carbon.png')} // Make sure this path is correct
        style={styles.bottomImage}
        resizeMode="cover"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff'
  },
  header: {
    backgroundColor: '#06923E',
    padding: 24,
    alignItems: 'center',
  },
  rideIcon: {
    width: 80,
    height: 80,
    marginRight: 12,
  },
  co2Pill: {
    backgroundColor:"#000",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems:'center'
  },
  co2Value: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  co2Label: {
    color: 'white',
    fontSize: 18,
    marginTop: 15,
    fontWeight: '600',
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
    color: '#000',
  },
  sectionSub: {
    fontSize: 16,
    color: '#545454',
    marginBottom: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statTextContainer: {
    marginLeft: 16, // Adds space between icon and text
  },
  statType: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  statDetail: {
    fontSize: 14,
    color: '#555',
    marginTop: 2,
  },
  bottomImage: {
    width: '100%',
    height: imageHeight, // The height is now dynamic
  },
});

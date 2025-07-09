import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { handleBookingStatusChange } from '../../utils/handleBookingStatusChange';
import Icon from 'react-native-vector-icons/Ionicons';
import { Ionicons } from '@expo/vector-icons';
import SettingsSection from '.././components/SettingsSection';
export default function BookingView({navigation}) {

  const route = useRoute();
  const { booking } = route.params;

  const [passenger, setPassenger] = useState(null);
  const [ride, setRide] = useState(null);
  const [loading, setLoading] = useState(true);
  const getStatusStyle = (status) => {
    switch (status) {
      case 'accepted':
        return { backgroundColor: '#06923E' };
      case 'pending':
        return { backgroundColor: '#FBBF24' };
      case 'rejected':
      case 'cancelled':
        return { backgroundColor: '#F87171' };
      default:
        return { backgroundColor: '#E5E7EB' };
    }
  };

  useEffect(() => {
    const fetchPassenger = async () => {
      try {
        const userDoc = await getDoc(doc(db, 'users', booking.passengerId));
        if (userDoc.exists()) {
          setPassenger(userDoc.data());
        }
      } catch (e) {
        console.error('Error fetching passenger:', e);
      } finally {
        setLoading(false);
      }
    };
    const fetchRide = async () => {
      try {
        const rideDoc = await getDoc(doc(db, 'rides', booking.rideId));
        if (rideDoc.exists()) {
          setRide(rideDoc.data());
        }
      } catch (e) {
        console.error('Error fetching Ride:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchRide();
    fetchPassenger();
  }, []);

  const handleStatusChange = async (newStatus) => {
    await handleBookingStatusChange({
      booking,
      newStatus,
      onSuccess: () => navigation.goBack(),
      onError: (err) => console.log(err),
    });
  };


  if (loading || !passenger) {
    return <ActivityIndicator style={{ marginTop: 50 }} size="large" color="#000" />;
  }

  return (
    <ScrollView style={styles.container}>
      <View style={[styles.statusContainer, getStatusStyle(booking.status)]}>
        <Text style={styles.statusText}>{booking.status?.toUpperCase()}</Text>
      </View>
      <View style={styles.card}>
        <TouchableOpacity style={styles.passengerRow} onPress={() => navigation.navigate('ProfileView', { userId: booking.passengerId })}>
           <View>
             <Text style={styles.passengerName}>{passenger.name}</Text>
             <TouchableOpacity
              onPress={() =>
              navigation.navigate('Chat', {
              rideId: booking.rideId,
              otherUserId: booking.passengerId,
              })}>
                <Text style={styles.contactLink}>Contact {passenger.name.split(' ')[0]}</Text>
              </TouchableOpacity>
           </View>
            <View style={styles.passengerAvatarContainer}>
                {passenger.photoURL ? (
                    <Image source={{ uri: passenger.photoURL }} style={styles.avatar} />
                ) : (
                    <View style={[styles.avatar, styles.initialAvatar]}>
                        <Text style={styles.initialText}>{getInitials(passenger.name)}</Text>
                    </View>
                )}
                <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
            </View>
            </TouchableOpacity>
        </View>

      <View style={styles.bigDivider} />
        <SettingsSection
          title="Booking Details"
          items={[
            { label: 'From', value: ride.from },
            { label: 'To', value: ride.to },
            { label: 'Date', value: ride.date },
            { label: 'Time', value: ride.time },
          ]}
        />
      <View style={styles.bigDivider} />

      <View style={styles.card}>
          <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Total price for 1 passenger</Text>
              <Text style={styles.priceValue}>${ride.price || '0.00'}</Text>
          </View>
      </View>
      <View style={styles.bigDivider} />
      <SettingsSection title="Booking Status" items={[]}/>
      <View style={styles.actions}>
        <Text style={{fontWeight:"600", color:"#545454"}}>Change status</Text>
        {booking.status === 'pending' && (
          <>
            <TouchableOpacity style={[styles.button, styles.accept]} onPress={() => handleStatusChange('accepted')}>
              <Text style={styles.buttonText}>Accept</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.reject]} onPress={() => handleStatusChange('rejected')}>
              <Text style={styles.buttonText}>Reject</Text>
            </TouchableOpacity>
          </>
        )}
        {booking.status === 'accepted' && (
          <TouchableOpacity style={[styles.button, styles.cancel]} onPress={() => handleStatusChange('cancelled')}>
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
        )}
        {booking.status === 'cancelled' && (
          <Text style={{color:"#F87171" }}>This Booking has been Cancelled.</Text>
        )}
      </View>
      <View style={styles.bigDivider} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {backgroundColor: '#fff', flex: 1 , paddingVertical:20,},
  statusContainer: {
    backgroundColor: "#000",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 30,
    alignSelf: 'center',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginHorizontal: 15,
    paddingVertical:30,
  },
  passengerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  passengerName: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  contactLink: {
    fontSize: 15,
    color: '#007AFF',
    marginTop: 4,
  },
  passengerAvatarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 8,
  },
  initialAvatar: {
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialText: {
    color: '#FFF',
    fontSize: 18,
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
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    fontSize: 16,
    color: '#3C3C43',
  },
  priceValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  actions: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 20, justifyContent: 'space-between', alignItems: 'center' },
  button: { padding: 12, borderRadius: 6, },
  accept: { backgroundColor: '#06923E' },
  reject: { backgroundColor: '#F87171' },
  cancel: { backgroundColor: '#F87171' },
  buttonText: { color: '#fff', fontWeight: '600' },
  chatButton: {
    backgroundColor: '#276ef1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
  },
  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 8,
  },
});

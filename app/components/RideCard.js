import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { auth } from '../../firebase/config';
import { formatDateUTC } from '../../utils/formatDateUTC';

export default function RideCard({ ride, navigation, onRequestRide, showPrice = true }) {
  const [loadingRideId, setLoadingRideId] = useState(null);

  const handleRequestRide = async (ride) => {
    setLoadingRideId(ride.id);
    try {
      await onRequestRide(ride);
    } catch (err) {
      console.error('Ride request failed', err);
    } finally {
      setLoadingRideId(null);
    }
  };

  const isLoading = loadingRideId === ride.id;

  return (
    <TouchableOpacity
      style={styles.rideCard}
      onPress={showPrice ? () => navigation.navigate('RideInfo', { rideId: ride.id }) : undefined}
      activeOpacity={showPrice ? 0.7 : 1}
    >
      {/* Route Info */}
      <View style={styles.routeHeader}>
        <View style={styles.routePoint}>
          <Icon name="ellipse" size={10} color="#60A5FA" />
          <Text style={styles.routeLabel}>{ride.from || ride.fromCity}</Text>
        </View>
        <View style={styles.routeArrow} />
        <View style={styles.routePoint}>
          <Icon name="location" size={14} color="#34D399" />
          <Text style={styles.routeLabel}>{ride.to || ride.toCity}</Text>
        </View>
      </View>

      {/* Date & Time */}
      <View style={styles.metaRow}>
        <Icon name="calendar-outline" size={16} color="#94A3B8" />
        <Text style={styles.rideMeta}>{formatDateUTC(ride.date || ride.rideDate)}</Text>
        <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
        <Text style={styles.rideMeta}>{ride.time}</Text>
        {showPrice && (
          <>
            <Icon name="cash-outline" size={16} color="#16610E" style={{ marginLeft: 12 }} />
            <Text style={[styles.rideMeta, { color: '#16610E' }]}>{`$${ride.price}`}</Text>
          </>
        )}
      </View>

      {/* Driver Info and Actions */}
      <View style={styles.driverInfo}>
        <View style={styles.bookRow}>
          <View style={styles.driverRow}>
            <TouchableOpacity onPress={() => navigation.navigate('ProfileView', { userId: showPrice ? ride.driverId : ride.userId })}>
              <Icon name="person-circle-outline" size={20} color="#444" />
            </TouchableOpacity>
            <Text style={styles.driverName}>{ride.userName || ride.user?.name}</Text>
          </View>

          {ride.driverId !== auth.currentUser?.uid && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() =>
                  navigation.navigate('Chat', {
                    rideId: ride.id,
                    otherUserId: showPrice ? ride.driverId : ride.userId,
                  })
                }
              >
                <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
                <Text style={styles.chatButtonText}> Chat</Text>
              </TouchableOpacity>

              {showPrice && (
                <TouchableOpacity
                  style={[styles.actionButton, isLoading && { backgroundColor: '#888' }]}
                  onPress={() => handleRequestRide(ride)}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Icon name="id-card-outline" size={18} color="#fff" />
                      <Text style={styles.chatButtonText}> Request</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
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
    width: 2,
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
  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginLeft: 8,
  },
});

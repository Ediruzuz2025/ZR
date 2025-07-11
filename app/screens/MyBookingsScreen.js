import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase/config';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { formatDateUTC } from '../../utils/formatDateUTC';
export default function MyBookingsScreen({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [showCurrent, setShowCurrent] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const fetchBookings = async () => {
      try {
        const q = query(collection(db, 'bookings'), where('passengerId', '==', auth.currentUser.uid));
        const snapshot = await getDocs(q);

        const enriched = await Promise.all(snapshot.docs.map(async (docSnap) => {
          const booking = docSnap.data();

          const rideDoc = await getDoc(doc(db, 'rides', booking.rideId));
          if (!rideDoc.exists()) return null;
          const rideData = rideDoc.data();

          const driverDoc = await getDoc(doc(db, 'users', rideData.driverId));
          const driver = driverDoc.exists() ? driverDoc.data() : { name: 'Unknown', photoUrl: '' };

          return {
            id: docSnap.id,
            status: booking.status,
            driverName: driver.name,
            driverPhoto: driver.photoUrl || 'https://i.pravatar.cc/300',
            driverId: rideData.driverId,
            rideFrom: rideData.from,
            rideTo: rideData.to,
            rideDate: rideData.date,
            rideTime: rideData.time,
            rideId: booking.rideId,
          };
        }));

        setBookings(enriched.filter(Boolean));
      } catch (error) {
        console.error("Error fetching bookings:", error);
      }
    };

    fetchBookings();
  }, []);

  const navigateToChat = (rideId, driverId) => {
    navigation.navigate('Chat', { rideId, otherUserId: driverId });
  };

  const today = new Date().toISOString().split('T')[0];
  const filteredBookings = bookings.filter(b =>
    showCurrent ? b.rideDate >= today : b.rideDate < today
  );


  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleButton, showCurrent && styles.activeToggle]}
            onPress={() => setShowCurrent(true)}
          >
            <Text style={[styles.toggleText, showCurrent && styles.activeTabText]}>Current Bookings</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, !showCurrent && styles.activeToggle]}
            onPress={() => setShowCurrent(false)}
          >
            <Text style={[styles.toggleText, !showCurrent && styles.activeTabText]}>Past Bookings</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={filteredBookings}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => (
            <View style={styles.rideCard}>
              {/* From ➡ To Row with Border */}
              <View style={styles.routeHeader}>
                <View style={styles.routePoint}>
                  <Icon name="ellipse" size={10} color="#60A5FA" />
                  <Text style={styles.routeLabel}>{item.rideFrom}</Text>
                </View>

                <View style={styles.routeArrow} />

                <View style={styles.routePoint}>
                  <Icon name="location" size={14} color="#34D399" />
                  <Text style={styles.routeLabel}>{item.rideTo}</Text>
                </View>
              </View>

              {/* Ride Date & Time */}
              <View style={styles.metaRow}>
                <Icon name="calendar-outline" size={16} color="#94A3B8" />
                <Text style={styles.rideMeta}>{formatDateUTC(item.rideDate)}</Text>

                <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
                <Text style={styles.rideMeta}>{item.rideTime}</Text>
              </View>

              {/* Status Badge */}
              <View style={{flexDirection:"row", alignItems:"center"}}>
                  <Text style={[styles.statusLabel, styles[`status_${item.status}`]]}>
                    {item.status.toUpperCase()}
                  </Text>
                    <Pressable
                      style={[styles.statusLabel, {backgroundColor:"#000", marginLeft: 10}]}
                      onPress={() => navigation.navigate('PassengerBookingView', { booking: item })}
                    >
                      <Icon name="pencil-outline" size={15} color="#fff" />
                    </Pressable>
              </View>

              {/* Driver Info + Chat */}
                <View style={styles.driverInfo}>
                  <View style={styles.driverRow}>
                    <Icon name="person-circle-outline" size={20} color="#444" />
                    <Text style={styles.driverName}>{item.driverName}</Text>
                  </View>
                  {showCurrent && (
                    <Pressable
                      style={styles.chatButton}
                      onPress={() => navigateToChat(item.rideId, item.driverId)}
                    >
                      <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
                      <Text style={styles.chatButtonText}> Chat</Text>
                    </Pressable>
                  )}
                </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>No {showCurrent ? 'current' : 'past'} Bookings.</Text>}
        />
        <TouchableOpacity
          style={styles.floatingButton}
          onPress={() => navigation.navigate('PostRide')}
        >
          <Text style={styles.floatingButtonText}>＋ Post something</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFF" },
  container: { flex: 1 },

  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#e5e5e5',
    borderRadius: 6,
    overflow: 'hidden',
    marginVertical: 20,
    marginHorizontal:20,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  activeToggle: {
    backgroundColor: '#000',
  },
  toggleText: {
    color: '#000',
    fontWeight: 'bold',
  },
  activeTabText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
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

  statusLabel: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 'bold',
    overflow: 'hidden',
    marginBottom: 8,
  },

  status_accepted: {
    backgroundColor: '#10B98133',
    color: '#10B981',
  },
  status_pending: {
    backgroundColor: '#F59E0B33',
    color: '#F59E0B',
  },
  status_cancelled: {
    backgroundColor: '#EF444433',
    color: '#EF4444',
  },

  driverInfo: {
    borderTopWidth: 1,
    borderTopColor: '#545454',
    paddingTop: 10,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  driverName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#444',
  },

  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },

  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },
  floatingButton: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: '#276ef1',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 100,
  },
  floatingButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
  },
});

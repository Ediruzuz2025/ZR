import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase/config';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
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

  const formatDateUTC = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date));
  };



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
            <View style={styles.bookingCard}>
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
              <Text style={[styles.statusLabel, styles[`status_${item.status}`]]}>
                {item.status.toUpperCase()}
              </Text>

              {/* Driver Info + Chat */}
              {item.status === 'accepted' && (
                <View style={styles.driverInfo}>
                  <View style={styles.driverRow}>
                    <Icon name="person-circle-outline" size={20} color="#F1F5F9" />
                    <Text style={styles.driverName}>{item.driverName}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.chatButton}
                    onPress={() => navigateToChat(item.rideId, item.driverId)}
                  >
                    <Icon name="chatbubble-ellipses-outline" size={18} color="#fff" />
                    <Text style={styles.chatButtonText}> Chat</Text>
                  </TouchableOpacity>
                </View>
              )}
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
  safeArea: { flex: 1, backgroundColor: "#FFFDF6" },
  container: { padding: 20, flex: 1 },

  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#FAF6E9',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 20,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  activeToggle: {
    backgroundColor: '#222831',
  },
  toggleText: {
    color: '#000',
    fontFamily: 'NotoSans-Bold'
  },
  activeTabText: {
    color: '#FFFFFF',
    fontFamily: 'NotoSans-Bold'
  },
  bookingCard: {
    backgroundColor: '#222831',
    padding: 16,
    borderRadius: 20,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },

  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: '#334155',
    paddingBottom: 10,
    marginBottom: 12,
  },

  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '40%',
  },

  routeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E2E8F0',
    flexShrink: 1,
  },

  routeArrow: {
    flex: 1,
    height: 1,
    backgroundColor: '#475569',
    marginHorizontal: 10,
  },

  mapPreview: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  mapText: {
    color: '#94A3B8',
    fontSize: 14,
    fontStyle: 'italic',
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 4,
  },

  rideMeta: {
    fontSize: 14,
    color: '#94A3B8',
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
    borderTopColor: '#334155',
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
    color: '#E5E7EB',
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
  floatingButton: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: '#222831',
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

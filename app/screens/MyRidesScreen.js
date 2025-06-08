import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, Modal,
  TouchableOpacity, Pressable
} from 'react-native';
import { db, auth } from '../../firebase/config';
import {
  collection, query, where, getDocs, doc, getDoc, updateDoc
} from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { sendPushNotification } from '../../utils/notifications';

export default function MyRidesScreen({navigation}) {
  const [rides, setRides] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [tab, setTab] = useState('current'); // 'current' or 'past'


  useEffect(() => {
    fetchMyRidesWithBookings();
  }, []);

  const fetchMyRidesWithBookings = async () => {
    const rideQuery = query(collection(db, 'rides'), where('driverId', '==', auth.currentUser.uid));
    const rideSnapshot = await getDocs(rideQuery);

    const enriched = await Promise.all(rideSnapshot.docs.map(async (rideDoc) => {
      const ride = { id: rideDoc.id, ...rideDoc.data() };

      const bookingQuery = query(collection(db, 'bookings'),
        where('rideId', '==', rideDoc.id)
      );

      const bookingSnapshot = await getDocs(bookingQuery);

      const passengers = await Promise.all(bookingSnapshot.docs.map(async (bDoc) => {
        const bData = bDoc.data();
        const userDoc = await getDoc(doc(db, 'users', bData.passengerId));
        return {
          name: userDoc.exists() ? userDoc.data().name : 'Unknown',
          bookingId: bDoc.id,
          passengerId: bData.passengerId,
          rideId: rideDoc.id,
          status: bData.status,
        };
      }));

      return { ...ride, passengers };
    }));

    setRides(enriched);
  };

  const handleStatusChange = async (newStatus) => {
    if (selectedBooking) {
      const bookingRef = doc(db, 'bookings', selectedBooking.bookingId);

      // 1. Update booking status
      await updateDoc(bookingRef, {
        status: newStatus,
      });

      // 2. Fetch passenger's push token
      try {
        const userDoc = await getDoc(doc(db, 'users', selectedBooking.passengerId));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const pushToken = userData.expoPushToken;

          // 3. Send push notification
          if (pushToken) {
            await sendPushNotification(
              pushToken,
              'Booking Status Updated',
              `Your booking has been ${newStatus}.`,
              { rideId: selectedBooking.rideId, status: newStatus }
            );
          } else {
            console.warn('No push token found for user:', selectedBooking.passengerId);
          }
        }
      } catch (error) {
        console.error('Error sending notification:', error);
      }

      // 4. Cleanup UI state
      setModalVisible(false);
      setSelectedBooking(null);
      fetchMyRidesWithBookings();
    }
  };

  const RideCard = ({ ride, navigation, setSelectedBooking, setModalVisible }) => {
    // Convert Firestore Timestamp to JS Date object
    const dateObj = ride.date?.toDate ? ride.date.toDate() : new Date(ride.date);


    return (
      <View style={styles.rideCard}>
        {/* From ➝ To with arrow divider */}
        <View style={styles.routeHeader}>
          <View style={styles.routePoint}>
            <Icon name="ellipse" size={10} color="#60A5FA" />
            <Text style={styles.routeLabel}>{ride.from}</Text>
          </View>

          <View style={styles.routeArrow} />

          <View style={styles.routePoint}>
            <Icon name="location" size={14} color="#34D399" />
            <Text style={styles.routeLabel}>{ride.to}</Text>
          </View>
        </View>

        {/* Ride date & time */}
        <View style={styles.metaRow}>
          <Icon name="calendar-outline" size={16} color="#94A3B8" />
          <Text style={styles.rideMeta}>{formatDateUTC(dateObj)}</Text>

          <Icon name="time-outline" size={16} color="#94A3B8" style={{ marginLeft: 12 }} />
          <Text style={styles.rideMeta}>{ride.time}</Text>
        </View>

        {/* Seat Info */}
        <Text style={styles.rideSeats}>Seats Available: {ride.seatsAvailable}</Text>

        {/* Passengers Section */}
        <View style={styles.passengerSection}>
          <Text style={styles.passengerTitle}>Passengers</Text>

          {ride.passengers.length > 0 ? (
            ride.passengers.map((p, i) => (
              <View key={i} style={styles.passengerItemRow}>
                <Text style={styles.passengerText}>
                  • {p.name}{' '}
                  <Text style={styles[`status_${p.status}`]}>
                    ({p.status})
                  </Text>
                </Text>

                <View style={styles.iconGroup}>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('Chat', {
                        rideId: p.rideId,
                        otherUserId: p.passengerId,
                      })
                    }
                  >
                    <Icon name="chatbubble-ellipses-outline" size={20} color="#60A5FA" style={styles.icon} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedBooking(p);
                      setModalVisible(true);
                    }}
                  >
                    <Icon name="create-outline" size={20} color="#FBBF24" style={styles.icon} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.noPassenger}>No passengers yet.</Text>
          )}
        </View>
      </View>
    );
  };
  function formatDateUTC(date) {
    const options = { month: 'long', day: 'numeric', year: 'numeric' };
    // Use toLocaleDateString but specify UTC by using the Intl.DateTimeFormat with 'UTC' timeZone option
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date);
  }


  const filteredRides = rides
    .filter(ride => {
      const today = new Date().setHours(0, 0, 0, 0);
      const rideDate = new Date(ride.date).setHours(0, 0, 0, 0);
      return tab === 'current' ? rideDate >= today : rideDate < today;
    })
    .sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return tab === 'current' ? dateA - dateB : dateB - dateA;
    });


  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <Pressable
            style={[styles.tab, tab === 'current' && styles.activeTab]}
            onPress={() => setTab('current')}
          >
            <Text style={[styles.tabText, tab === 'current' && styles.activeTabText]}>Current Trips</Text>
          </Pressable>
          <Pressable
            style={[styles.tab, tab === 'past' && styles.activeTab]}
            onPress={() => setTab('past')}
          >
            <Text style={[styles.tabText, tab === 'past' && styles.activeTabText]}>Past Trips</Text>
          </Pressable>
        </View>

        {/* Ride List */}
        <FlatList
          data={filteredRides}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <RideCard
              ride={item}
              navigation={navigation} // FIX 1
              setSelectedBooking={setSelectedBooking} // FIX 2
              setModalVisible={setModalVisible}       // FIX 2
            />
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Text style={styles.emptyText}>No {tab === 'current' ? 'current' : 'past'} Bookings.</Text>}
        />

      </View>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => navigation.navigate('PostRide')}
      >
        <Text style={styles.floatingButtonText}>＋ Post something</Text>
      </TouchableOpacity>
      {/* Modal */}
      <Modal
        animationType="slide"
        transparent
        visible={modalVisible}
        onRequestClose={() => {
          setModalVisible(false);
          setSelectedBooking(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Booking Status</Text>
            {['accepted', 'pending', 'cancelled'].map(status => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.statusBtn,
                  status === 'accepted' && { backgroundColor: '#10B981' },
                  status === 'pending' && { backgroundColor: '#FBBF24' },
                  status === 'cancelled' && { backgroundColor: '#EF4444' },
                ]}
                onPress={() => handleStatusChange(status)}
              >
                <Text style={styles.statusText}>{status}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.statusBtn, styles.cancelBtn]}
              onPress={() => {
                setModalVisible(false);
                setSelectedBooking(null);
              }}
            >
              <Text style={styles.cancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFFDF6" },
  container: { flex: 1, padding: 20 },
  rideCard: {
    backgroundColor: '#222831',
    padding: 16,
    borderRadius: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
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

  rideSeats: {
    fontSize: 14,
    color: '#CBD5E1',
    marginBottom: 10,
  },

  passengerSection: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 10,
  },

  passengerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#E2E8F0',
    marginBottom: 6,
  },

  passengerItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },

  passengerText: {
    fontSize: 14,
    color: '#F1F5F9',
    flex: 1,
  },

  iconGroup: {
    flexDirection: 'row',
    gap: 10,
  },

  icon: {
    padding: 4,
  },

  status_accepted: {
    color: '#34D399',
  },

  status_pending: {
    color: '#FBBF24',
  },

  status_cancelled: {
    color: '#F87171',
  },

  noPassenger: {
    fontSize: 14,
    color: '#94A3B8',
    fontStyle: 'italic',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    backgroundColor: '#1E293B',
    padding: 25,
    borderRadius: 16,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 24,
    color: '#F8FAFC',
  },
  statusBtn: {
    paddingVertical: 12,
    paddingHorizontal: 25,
    borderRadius: 10,
    marginVertical: 6,
    width: '100%',
    alignItems: 'center',
  },
  statusText: {
    color: '#fff',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  cancelBtn: {
    backgroundColor: '#334155',
  },
  cancelText: {
    color: '#E2E8F0',
    fontWeight: '600',
  },

  // Tab styles
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FAF6E9',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#222831',
  },
  tabText: {
    color: '#000',
    fontFamily: 'NotoSans-Bold'
  },
  activeTabText: {
    color: '#FFFFFF',
    fontFamily: 'NotoSans-Bold'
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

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
import {
  Button, Box
} from '@gluestack-ui/themed';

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

          <Icon name="cash-outline" size={16} color="#16610E" style={{ marginLeft: 12 }} />
          <Text style={[styles.rideMeta, { color: '#16610E' }]}>{`$${ride.price}`}</Text>
        </View>

        {/* Passengers Section */}
        <View style={styles.passengerSection}>
          <Text style={styles.passengerTitle}>Passengers</Text>

          {ride.passengers.length > 0 ? (
            ride.passengers.map((p, i) => (
              <View key={i} style={styles.passengerItemRow}>
                {/* Passenger Name */}
                <Text style={styles.passengerText}>• {p.name}</Text>

                {/* Status + Edit + Chat Buttons */}
                <View style={styles.statusAndActions}>
                  <Text style={styles[`status_${p.status}`]}>({p.status})</Text>

                  <TouchableOpacity
                    onPress={() => {
                      setSelectedBooking(p);
                      setModalVisible(true);
                    }}
                    style={{ marginLeft: 8 }}
                  >
                    <Icon name="create-outline" size={20} color="#000" style={styles.icon} />
                  </TouchableOpacity>
                </View>
                  <Button
                    size="sm"
                    bg="black"
                    action="primary"
                    onPress={() =>
                      navigation.navigate('Chat', {
                        rideId: p.rideId,
                        otherUserId: p.passengerId,
                      })
                    }
                    style={{ marginLeft: 8 }}
                  >
                    <Icon name="chatbubble-ellipses-outline" size={16} color="#fff" />
                    <Text style={styles.chatButtonText}> Chat</Text>
                  </Button>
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
              navigation={navigation}
              setSelectedBooking={setSelectedBooking}
              setModalVisible={setModalVisible}
            />
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Text style={styles.emptyText}>No {tab === 'current' ? 'current' : 'past'} Rides.</Text>}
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
            {['accepted', 'cancelled'].map(status => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.statusBtn,
                  status === 'accepted' && { borderColor: '#34D399', borderWidth:1 },

                  status === 'cancelled' && { borderColor: '#EF4444', borderWidth:1 },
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
  safeArea: { flex: 1, backgroundColor: "#FFF" },
  container: { flex: 1,},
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

  passengerSection: {
    marginTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#545454',
    paddingTop: 10,
  },

  passengerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    marginBottom: 6,
  },

  passengerItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 8,
  },

  statusAndActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  passengerText: {
    fontSize: 14,
    color: '#444',
  },

  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },

  status_accepted: {
    color: '#34D399',
  },

  status_pending: {
    color: '#F97A00',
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
    backgroundColor: '#e5e5e5',
    padding: 25,
    borderRadius: 16,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 24,
    color: '#000',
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
    color: '#000',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  cancelBtn: {
    backgroundColor: '#000',
  },
  cancelText: {
    color: '#fff',
    fontWeight: '600',
  },

  // Tab styles
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#e5e5e5',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 20,
    marginHorizontal: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#000',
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

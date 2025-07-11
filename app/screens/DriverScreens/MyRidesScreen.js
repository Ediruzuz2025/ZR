import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, Modal,
  TouchableOpacity, Pressable
} from 'react-native';
import { db, auth, functions } from '../../../firebase/config';
import {
  collection, query, where, getDocs, doc, getDoc, updateDoc, serverTimestamp, increment
} from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { handleBookingStatusChange } from '../../../utils/handleBookingStatusChange';
import { formatDateUTC } from '../../../utils/formatDateUTC';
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
    await handleBookingStatusChange({
      booking: selectedBooking,
      newStatus,
      onSuccess: () => {
        setModalVisible(false);
        setSelectedBooking(null);
        fetchMyRidesWithBookings();
      },
      onError: (err) => {
        console.error(`Failed to update booking:`, err);
        alert("Failed to update booking. Please try again.");
      }
    });
  };

  const RideCard = ({ ride, navigation, setSelectedBooking, setModalVisible }) => {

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
          <Text style={styles.rideMeta}>{formatDateUTC(ride.date || ride.rideDate)}</Text>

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
                <TouchableOpacity
                  key={i}
                  onPress={() => navigation.navigate('BookingView', { booking: p })}
                  style={styles.passengerItemRow}
                >
                  <Text style={styles.passengerText}>• {p.name}</Text>
                  <Text style={styles[`status_${p.status}`]}>({p.status})</Text>
                  <Icon name="chevron-forward" size={20} color="#C7C7CC" />
                </TouchableOpacity>

            ))
          ) : (
            <Text style={styles.noPassenger}>No passengers yet.</Text>
          )}
        </View>
      </View>
    );
  };

  const filteredRides = rides
    .filter(ride => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [year, month, day] = ride.date.split('-').map(Number);
      const rideDate = new Date(year, month - 1, day); // local midnight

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
    marginVertical: 20,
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
    fontWeight: 'bold',
  },
  activeTabText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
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
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },

});

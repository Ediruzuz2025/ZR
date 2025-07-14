import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
  TouchableOpacity, RefreshControl,
} from 'react-native';
import { collection, getDocs, query, where, addDoc, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../../firebase/config';
import Icon from 'react-native-vector-icons/Ionicons';
import RideCard from '../../components/RideCard';
import { fetchRides } from '../../../utils/fetchRides';
import { handleRequestRide } from '../../../utils/handleRequestRide';
export default function RideResultsScreen({ route, navigation }) {
  const { from, to, showDriverRides } = route.params;

  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchRides({ from, to, showDriverRides, setRides, setLoading });
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRides();
    setRefreshing(false);
  };


  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          ListHeaderComponent={() => (
            <Text style={styles.title}>

            </Text>
          )}
          data={rides}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) =>
            <RideCard
              ride={item}
              navigation={navigation}
              onRequestRide={handleRequestRide}
              showPrice={showDriverRides}
            />}
          contentContainerStyle={{ paddingBottom: 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={!loading && (
            <Text style={styles.noRides}>No rides found. Try adjusting your search.</Text>
          )}
          style={{ marginTop: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff'
  },
  title: {
    color: '#000',
    fontWeight: 'bold',
    textAlign: 'center',
    fontSize: 20,
    marginBottom: 10,
    marginHorizontal: 20,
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
    justifyContent: 'space-between',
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
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginLeft: 6,
  },
  chatButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },
  noRides: { color: '#999', textAlign: 'center', marginTop: 40 },
});

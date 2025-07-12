import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function FindRideForm({ navigation }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showDriverRides, setShowDriverRides] = useState(true);

  const onSearchPress = () => {
    if (!from && !to) {
      alert('Please select origin and destination');
      return;
    }
    navigation.navigate('RideResults', { from, to, showDriverRides });
  };

  return (
    <View style={styles.container}>

      <GooglePlacesAutocomplete
        placeholder="Leaving From (City)"
        onPress={(data) => setFrom(data.description)}
        query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)', components: 'country:ca', }}
        fetchDetails
        enablePoweredByContainer={false}
        textInputProps={{ placeholderTextColor: '#545454' }}
        styles={{
          container: { marginTop: 20, marginVertical: 10, paddingHorizontal: 10, flex: 0 },
          textInputContainer: {
            marginBottom: 0,
            padding: 0,
            borderRadius: 10,
            overflow: 'hidden',
            backgroundColor: '#fff',
          },

          listView: { backgroundColor: '#fff' },
        }}
      />
      <GooglePlacesAutocomplete
        placeholder="Going To (City)"
        onPress={(data) => setTo(data.description)}
        query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)', components: 'country:ca', }}
        fetchDetails
        enablePoweredByContainer={false}
        textInputProps={{ placeholderTextColor: '#545454',  }}
        styles={{
          container: { marginBottom: 10, paddingHorizontal: 10, flex: 0 },
          textInputContainer: {
            marginBottom: 0,
            padding: 0,
            borderRadius: 10,
            overflow: 'hidden',
            backgroundColor: '#fff',
          },
          listView: { backgroundColor: '#fff' },
        }}
      />

      <View style={styles.toggleRow}>
        <TouchableOpacity
          onPress={() => setShowDriverRides(true)}
          style={[styles.toggleBtn, showDriverRides && styles.toggleActive]}
        >
          <Text style={[styles.toggleText, showDriverRides && styles.toggleTextActive]}>Rides</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowDriverRides(false)}
          style={[styles.toggleBtn, !showDriverRides && styles.toggleActive]}
        >
          <Text style={[styles.toggleText, !showDriverRides && styles.toggleTextActive]}>Requests</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.searchBtn} onPress={onSearchPress}>
        <Text style={styles.searchText}>Search</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  toggleRow: { flexDirection: 'row', justifyContent: 'center', marginVertical: 5 },
  toggleBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 5,
    backgroundColor: '#545454',
    marginHorizontal: 8,
  },
  toggleActive: { backgroundColor: '#000' },
  toggleText: { color: '#e5e5e5', fontWeight: '600' },
  toggleTextActive: { color: '#fff' },
  searchBtn: {
    backgroundColor: '#000',
    padding: 12,
    marginTop: 5,
    borderRadius: 10,
    alignItems: 'center',
  },
  searchText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

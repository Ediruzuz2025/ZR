import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function FindRideForm({ navigation }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Refs for GooglePlacesAutocomplete inputs
  const fromRef = useRef();
  const toRef = useRef();

  const onSearchPress = () => {
    if (!from || !to) {
      alert('Please select both origin and destination');
      return;
    }
    navigation.navigate('RideResults', { from, to });
  };

  const onSwapPress = () => {
    // Swap the state
    const temp = from;
    setFrom(to);
    setTo(temp);

    // Update the input text visually
    if (fromRef.current && toRef.current) {
      fromRef.current.setAddressText(to || '');
      toRef.current.setAddressText(from || '');
    }
  };

  return (
    <View style={styles.container}>
      {/* Inputs with Swap Button in a relative container */}
      <View style={styles.inputsContainer}>
        {/* Row: FROM */}
        <View style={styles.row}>
          <Text style={styles.label}>From</Text>
          {/* Swap Button */}

          <View style={styles.inputWrapper}>
            <GooglePlacesAutocomplete
              ref={fromRef}
              placeholder="Enter city"
              onPress={(data) => setFrom(data.description)}
              query={{
                key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8',
                language: 'en',
                types: '(cities)',
                components: 'country:ca'
              }}
              fetchDetails
              enablePoweredByContainer={false}
              textInputProps={{
                placeholderTextColor: '#e5e5e5',
                value: from,
                onChangeText: setFrom,
              }}
              styles={{
                container: { flex: 1 },
                textInputContainer: {
                  backgroundColor: 'transparent',
                  borderBottomWidth: 2,
                  borderBottomColor: '#fff',
                  borderRadius:10,
                  marginBottom:5,
                },
                textInput: {
                  fontSize: 16,
                  paddingVertical: 8,
                  backgroundColor: 'transparent',
                  color: "#fff",
                },
                listView: { backgroundColor: '#fff', borderRadius: 10 },
              }}
            />
          </View>
        </View>
          <TouchableOpacity style={styles.swapBtn} onPress={onSwapPress}>
            <Text style={styles.swapIcon}>⇅</Text>
          </TouchableOpacity>
        {/* Row: TO */}
        <View style={styles.row}>
          <Text style={styles.label}>To</Text>
          <View style={styles.inputWrapper}>
            <GooglePlacesAutocomplete
              ref={toRef}
              placeholder="Enter city"
              onPress={(data) => setTo(data.description)}
              query={{
                key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8',
                language: 'en',
                types: '(cities)',
                components: 'country:ca'
              }}
              fetchDetails
              enablePoweredByContainer={false}
              textInputProps={{
                placeholderTextColor: '#e5e5e5',
                value: to,
                onChangeText: setTo,
              }}
              styles={{
                container: { flex: 1 },
                textInputContainer: {
                  backgroundColor: 'transparent',
                  borderBottomWidth: 2,
                  borderBottomColor: '#fff',
                  borderRadius:10,
                  marginBottom:5,
                },
                textInput: {
                  fontSize: 16,
                  paddingVertical: 8,
                  backgroundColor: 'transparent',
                  color: "#fff",
                },
                listView: { backgroundColor: '#fff', borderRadius: 10 },
              }}
            />
          </View>
        </View>


      </View>

      {/* Search Button */}
      <View style={styles.searchRow}>
        <TouchableOpacity style={styles.searchBtn} onPress={onSearchPress}>
          <Text style={styles.searchText}>Search</Text>
        </TouchableOpacity>
      </View>
    </View>

  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  inputsContainer: {
    position: 'relative',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  label: {
    width: 50,
    fontSize: 16,
    color: '#fff',
    marginRight: 8,
    fontWeight: "bold",
    textAlign: "center"
  },
  inputWrapper: {
    flex: 1,
  },
  swapBtn: {
    backgroundColor: '#000',
    borderRadius: 8,
    padding: 4,
    zIndex: 10,
    elevation: 6,
    width: 36,
    height: 36,
    alignSelf: "center",
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapIcon: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  searchRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtn: {
    backgroundColor: '#000',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  searchText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
});

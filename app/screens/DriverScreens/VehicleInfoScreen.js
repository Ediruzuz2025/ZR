import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Image,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { db, auth } from '../../../firebase/config';
import { doc, updateDoc } from 'firebase/firestore';

export default function VehicleInfoScreen({ navigation }) {
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [plate, setPlate] = useState('');
  const [seats, setSeats] = useState('');

  const handleSubmit = async () => {
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      vehicleInfo: {
        make,
        model,
        plateNumber: plate,
        seats: parseInt(seats),
      },
    });
    navigation.replace('TermsOfUse');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: 'white' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.header}>
          <Image
            source={require('../../../assets/images/car-doodle.png')}
            style={styles.headerImage}
            resizeMode="cover"
          />
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.heading}>Update Vehicle</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Car Make</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your car's make year."
              placeholderTextColor="#6b7280"
              value={make}
              onChangeText={setMake}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Car Model</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your car's model."
              placeholderTextColor="#6b7280"
              value={model}
              onChangeText={setModel}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>License Plate</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your car's License Plate Number."
              placeholderTextColor="#6b7280"
              value={plate}
              onChangeText={setPlate}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Seats Available</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter the number of seats available."
              placeholderTextColor="#6b7280"
              keyboardType="phone-pad"
              value={seats}
              onChangeText={setSeats}
            />
          </View>

          <TouchableOpacity style={styles.button} onPress={handleSubmit}>
            <Text style={styles.buttonText}>Finish Setup</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 250,
    backgroundColor: '#0f0f0f',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  formContainer: {
    flex: 1,
    backgroundColor: '#fff',
    marginTop: -20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 24,
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 32,
    textAlign: 'center',
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 6,
    color: '#000',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#000',
  },
  button: {
    backgroundColor: '#000',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

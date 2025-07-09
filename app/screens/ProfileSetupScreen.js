import React, { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, Image, Alert, ActivityIndicator, Text, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Switch
} from 'react-native';
import { auth, db, storage } from '../../firebase/config';
import { doc, setDoc, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function ProfileSetupScreen({ navigation }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState('');
  const [isDriver, setIsDriver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isNameProvided, setIsNameProvided] = useState(false);
  const googlePlacesRef = useRef();

  useEffect(() => {
    const fetchUserProfile = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userDocRef = doc(db, 'users', user.uid);
        const userSnapshot = await getDoc(userDocRef);
        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();
          if (userData.name) {
            setName(userData.name);
            setIsNameProvided(true);
          }
          if (userData.phone) setPhone(userData.phone);
          if (userData.location) setLocation(userData.location);
          if (userData.photoURL) setPhoto(userData.photoURL);
        }
      } catch (error) {
        console.error('Failed to fetch user profile:', error);
      }
    };

    fetchUserProfile();
  }, []);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.length > 0) {
      setPhoto(result.assets[0].uri);
    }
  };

  const uploadImageAsync = async (uri) => {
    const response = await fetch(uri);
    const blob = await response.blob();
    const filename = `profile_photos/${auth.currentUser.uid}.jpg`;
    const imageRef = ref(storage, filename);
    await uploadBytes(imageRef, blob);
    return await getDownloadURL(imageRef);
  };

  const validatePhone = (num) => {
    const cleaned = num.replace(/\D/g, '');
    return cleaned.length >= 10;
  };

  const handleSave = async () => {
    if (!name || !validatePhone(phone) || !location) {
      Alert.alert("Incomplete Info", "Please enter a valid name, phone number, and select your location.");
      return;
    }

    setLoading(true);
    try {
      const user = auth.currentUser;
      let photoURL = '';

      if (photo && !photo.startsWith('https://')) {
        photoURL = await uploadImageAsync(photo);
      }

      const userRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(userRef);

      const dataToSave = {
        name,
        phone,
        location,
        ...(photoURL && { photoURL }),
        roles: {
          isDriver,
          isPassenger: true,
        },
        updatedAt: serverTimestamp(),
      };

      if (docSnap.exists()) {
        await updateDoc(userRef, dataToSave);
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email || '',
          ...dataToSave,
          vehicleInfo: {},
          rating: 'n/a',
          createdAt: serverTimestamp(),
          expoPushToken: null,
        });
      }

      navigation.replace(isDriver ? 'VehicleInfo' : 'TermsOfUse');
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: 'white' }}
        contentContainerStyle={{ paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ height: 200, backgroundColor: '#0f0f0f', justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity onPress={pickPhoto}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.image} />
            ) : (
              <Ionicons name="person-circle-outline" size={100} color="#fff" />
            )}
          </TouchableOpacity>
          <Text style={{ color: '#ccc', marginTop: 10 }}>Upload Profile Picture</Text>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.heading}>Complete Your Profile</Text>

          {!isNameProvided ? (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your Name"
                placeholderTextColor="#999"
                value={name}
                onChangeText={setName}
              />
            </View>
          ) : (
            <Text style={styles.greeting}>Hi, {name}</Text>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your Phone number"
              placeholderTextColor="#999"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>City</Text>
            <GooglePlacesAutocomplete
              ref={googlePlacesRef}
              placeholder="Enter your City"
              fetchDetails={true}
              onPress={(data) => setLocation(data.description)}
              query={{
                key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8',
                language: 'en',
                types: '(cities)',
                components: 'country:ca',
              }}
              enablePoweredByContainer={false}
              textInputProps={{
                placeholderTextColor: '#545454',
                value: location,
                onChangeText: setLocation,
              }}
              styles={{
                container: {
                  marginBottom: 10,
                  paddingHorizontal: 10,
                  flex: 0,
                  borderBottomWidth: 1,
                  borderColor: '#e5e5e5',
                },
                textInputContainer: {
                  padding: 0,
                  borderRadius: 10,
                  overflow: 'hidden',
                  backgroundColor: '#fff',
                },
                listView: { backgroundColor: '#fff' },
              }}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchT}>I can offer rides</Text>
            <Switch value={isDriver} onValueChange={setIsDriver} />
          </View>

          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />
          ) : (
            <TouchableOpacity style={styles.button} onPress={handleSave}>
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  greeting: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 20,
    textAlign: 'center',
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20,
    color: '#111',
  },
  image: {
    width: 100,
    height: 100,
    borderRadius: 20,
    margin: 10,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontWeight: '600',
    fontSize: 16,
    marginBottom: 6,
    color: '#333',
  },
  input: {
    height: 50,
    borderColor: '#ddd',
    borderWidth: 1,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  switchT: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#000',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 20,
  },
  formContainer: {
    backgroundColor: '#fff',
    padding: 24,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -20,
  },
  button: {
    backgroundColor: '#000',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});

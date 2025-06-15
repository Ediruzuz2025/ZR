import React, { useState, useEffect, useRef } from 'react';
import {
  View, TextInput, Switch, StyleSheet, Image,
  Alert, ActivityIndicator, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import {
  Box, VStack, Input, Button, Text, Divider,
  FormControl, Heading
} from '@gluestack-ui/themed';
import { auth, db, storage } from '../../firebase/config';
import { doc, setDoc, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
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
    if (!result.canceled && result.assets.length > 0) {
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

      if (photo) {
        photoURL = await uploadImageAsync(photo);
      }

      const userRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(userRef);

      if (docSnap.exists()) {
        await updateDoc(userRef, {
          name,
          phone,
          location,
          ...(photoURL && { photoURL }),
          roles: {
            isDriver,
            isPassenger: true,
          },
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email || '',
          name,
          phone,
          location,
          photoURL,
          roles: {
            isDriver,
            isPassenger: true,
          },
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
          <Box height={200} bg="#0f0f0f">
            <VStack alignItems="center" mt="$8">
              <TouchableOpacity onPress={pickPhoto}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.image} />
                ) : (
                  <Ionicons name="person-circle-outline" size={100} color="#fff" />
                )}
              </TouchableOpacity>
              <Text textAlign="center" color="$coolGray600" mb="$4">
                Upload Profile Picture
              </Text>
            </VStack>
          </Box>

          <Box
            px="$6"
            py="$6"
            bg="$white"
            borderTopLeftRadius="$3xl"
            borderTopRightRadius="$3xl"
            mt="-20"
          >
            <Heading size="2xl" mb="$10" textAlign="center">
              Complete Your Profile
            </Heading>

            {!isNameProvided ? (
              <FormControl w="100%" mb="$6">
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">Username</Text>
                </FormControl.Label>
                <Input variant="outline" size="lg" bg="$white">
                  <Input.Input
                    placeholder="Enter your Name."
                    placeholderTextColor="$coolGray400"
                    value={name}
                    onChangeText={setName}
                  />
                </Input>
              </FormControl>
            ) : (
              <Text style={styles.greeting}>Hi, {name}</Text>
            )}

            <FormControl w="100%" mb="$6">
              <FormControl.Label>
                <Text fontWeight="$bold" color="$black">Phone number</Text>
              </FormControl.Label>
              <Input variant="outline" size="lg" bg="$white">
                <Input.Input
                  placeholder="Enter your Phone number."
                  placeholderTextColor="$coolGray400"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </Input>
            </FormControl>

            <FormControl w="100%" mb="$6">
              <FormControl.Label>
                <Text fontWeight="$bold" color="$black">City</Text>
              </FormControl.Label>

              <GooglePlacesAutocomplete
                ref={googlePlacesRef}
                placeholder="Enter your City"
                fetchDetails={true}
                onPress={(data) => setLocation(data.description)}
                query={{ key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8', language: 'en', types: '(cities)', components: 'country:ca', }}
                enablePoweredByContainer={false}
                textInputProps={{ placeholderTextColor: '#545454' }}
                styles={{
                  container: { marginBottom: 10, paddingHorizontal: 10, flex: 0, borderBottomWidth:1, borderColor:'#e5e5e5' },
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
            </FormControl>

            <View style={styles.switchRow}>
              <Text style={styles.switchT}>I can offer rides</Text>
              <Switch value={isDriver} onValueChange={setIsDriver} />
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />
            ) : (
              <Button bg="$black" size="lg" w="100%" action="primary" onPress={handleSave}>
                <Text color="$white" fontWeight="$bold">Next</Text>
              </Button>
            )}
          </Box>
        </ScrollView>
      </KeyboardAvoidingView>

  );
}

const styles = StyleSheet.create({
  greeting: {
    fontSize: 20,
    fontWeight: 'bold',
    color:'#000',
    marginBottom: 20,
    textAlign: 'center',
  },
  image: {
    width: 100,
    height: 100,
    borderRadius: 20,
    margin: 10,
  },
  switchT: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 20,
  },
});

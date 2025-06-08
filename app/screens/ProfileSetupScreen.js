import React, { useState,useEffect, useRef } from 'react';
import {
  View, TextInput, Switch,
  StyleSheet, Image, Alert, ActivityIndicator, TouchableOpacity,
} from 'react-native';
import {
  Box,
  VStack,
  Input,
  Button,
  Text,
  Divider,
  HStack,
  Pressable,
  FormControl,
  Checkbox,
  Icon, Heading
} from '@gluestack-ui/themed';
import { auth, db, storage } from '../../firebase/config';
import { doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from "react-native-vector-icons/Ionicons";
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

      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        name,
        phone,
        location,
        photoURL,
        roles: {
          isDriver,
          isPassenger: true
        },
        createdAt: serverTimestamp(),
      });

      navigation.replace(isDriver ? 'VehicleInfo' : 'TermsOfUse');
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
          <Box height={200} bg="#0f0f0f"> {/* Bright greenish background */}
            {/* Avatar and Name */}
            <VStack alignItems="center" mt="$8">
              <TouchableOpacity onPress={pickPhoto}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.image} />
                ) : (
                  <Ionicons name="person-circle-outline" size={100} color="#fff" />
                )}
              </TouchableOpacity>
              <Text textAlign="center" color="$coolGray600" mb="$4">Upload Profile Picture</Text>
            </VStack>
          </Box>

          {/* Bottom Drawer-like white box */}
          <Box
            flex={1}
            px="$6"
            py="$6"
            bg="$white"
            borderTopLeftRadius="$3xl"
            borderTopRightRadius="$3xl"
            mt="-20" // overlap effect

          >

            <Heading size="2xl" mb="$10" textAlign="center">Complete Your Profile</Heading>
            {!isNameProvided ? (
              <>

                <FormControl w="100%" mb="10" >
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
              </>
            ) : (
              <Text style={styles.greeting}>Hi {name}</Text>
            )}
            <FormControl w="100%" mb="10">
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
            <Divider className="my-0.5" mb="20" mt="20"/>
            <FormControl w="100%" >
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">City</Text>
                </FormControl.Label>

                 <GooglePlacesAutocomplete
                   ref={googlePlacesRef}
                   placeholder="Enter your City"
                   fetchDetails={true}
                   onPress={(data) => setLocation(data.description)}
                   query={{
                     key: 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8',
                     language: 'en',
                     types: '(cities)',
                   }}
                   styles={{
                     container: { ...styles.autocompleteContainer, zIndex: 10 },
                     textInputContainer: styles.autocompleteInputContainer,
                     textInput: styles.autocompleteInput,
                     listView: { backgroundColor: '#FFF' },
                   }}
                   textInputProps={{ placeholderTextColor: '#aaa' }}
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
               <Text color="$white" fontWeight="$bold">
                Next
               </Text>
              </Button>
            )}
          </Box>
    </>
  );

}

const styles = StyleSheet.create({

  title: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 20,
    alignSelf: 'center'
  },
  greeting: {
    fontSize: 25,
    margin: 10,
    fontFamily: "Delius-Regular",
  },
  autocompleteContainer: {
    flex: 0,
    marginBottom: 10,
  },
  autocompleteInputContainer: {
    borderRadius: 3,
    borderBottomWidth:1,
    borderColor: 'coolGray500',
    overflow: 'hidden',
    backgroundColor: '#FFF',
  },
  autocompleteInput: {
    height: 40,
    paddingHorizontal: 10,
    backgroundColor: 'fff',
  },
  image: {
    width: 100,
    height: 100,
    borderRadius: 20,
    margin: 10,
  },
  uploadTextLabel: {
    marginVertical: 5,
    color: '#666',
    fontSize: 14,
    alignSelf: 'center'
  },
  switchT: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },

});

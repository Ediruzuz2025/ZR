import React, { useState, useEffect } from 'react';
import {
  View, Text, Image, StyleSheet, TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { doc, updateDoc } from 'firebase/firestore';
import { storage, db, auth } from '../../firebase/config';
import { AntDesign } from '@expo/vector-icons';
const IDVerificationScreen = ({navigation}) => {
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    requestCameraPermission();
  }, []);

  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Camera access is needed for ID verification.');
    }
  };

  const takeSelfie = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        cameraType: ImagePicker.CameraType.front,
        quality: 0.7,
      });

      if (!result.canceled) {
        setImage(result.assets[0].uri);
      }
    } catch (error) {
      console.log('Camera error:', error);
    }
  };

  const uploadImage = async () => {
    if (!image) {
      Alert.alert('No image', 'Please take a selfie first.');
      return;
    }

    try {
      setUploading(true);
      const response = await fetch(image);
      const blob = await response.blob();
      const userId = auth.currentUser.uid;
      const storageRef = ref(storage, `verifications/${userId}.jpg`);

      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);

      await updateDoc(doc(db, 'users', userId), {
        verificationStatus: 'pending',
        verificationImageURL: downloadURL,
      });

      Alert.alert('Success', 'Your ID verification has been submitted.');
      navigation.replace('NotificationSetup');
    } catch (error) {
      console.error('Upload failed:', error);
      Alert.alert('Error', 'Something went wrong while uploading.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>

      {image ? (
        <Image source={{ uri: image }} style={styles.imagePreview} />
      ) : (
        <TouchableOpacity style={styles.imagePlaceholder} onPress={takeSelfie}>
          <Text style={styles.imagePlaceholderText}>Tap to Take Selfie</Text>
        </TouchableOpacity>
      )}

      <View style={styles.drawer}>
        <AntDesign name="idcard" size={100} color="#fff" />
        <Text style={styles.title}>ID Verification</Text>
        <Text style={styles.instructions}>
          To keep our platform safe, we need to verify your identity.
        </Text>

        <Text style={styles.instructions}>
          Please upload a selfie holding your driver’s license clearly visible in the photo.
        </Text>
        {uploading ? (
            <ActivityIndicator size="large" color="#276EF1" style={{ marginTop: 20 }} />
          ) : (
            image && (
              <TouchableOpacity style={styles.submitButton} onPress={uploadImage}>
                <Text style={styles.submitText}>Submit for Verification</Text>
              </TouchableOpacity>
            )
          )}
      </View>


    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    flex: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,

  },
  instructions: {
    fontSize: 16,
    color: '#e5e5e5',
    marginBottom: 20,
    textAlign: 'center',
  },
  drawer: {
    backgroundColor: '#000',
    flex: 1,
    borderTopLeftRadius:20,
    borderTopRightRadius:20,
    alignItems: 'center',
    padding:20,
  },
  imagePlaceholder: {
    height: 240,
    borderRadius: 12,
    backgroundColor: '#e5e5e5',
    justifyContent: 'center',
    alignItems: 'center',
    margin: 20,
  },
  imagePlaceholderText: {
    fontSize: 16,
    color: '#555',
  },
  imagePreview: {
    margin: 20,
    height: 240,
    borderRadius: 12,
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: '#276EF1',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default IDVerificationScreen;

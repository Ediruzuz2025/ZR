import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, Image, Switch, Alert,
  StyleSheet, ActivityIndicator, TouchableOpacity,
} from 'react-native';
import { auth, db, storage } from '../../firebase/config'; // make sure storage is initialized in your config
import { doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { signOut, deleteUser, updateProfile } from 'firebase/auth';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'; // for image upload

export default function ProfileScreen({ navigation }) {
  const [userData, setUserData] = useState(null);
  const [editableData, setEditableData] = useState({ name: '', phone: '', email: '' });
  const [isDriver, setIsDriver] = useState(false);
  const [vehicle, setVehicle] = useState({ make: '', model: '', plateNumber: '', seats: '' });
  const [loading, setLoading] = useState(true);

  const userRef = doc(db, 'users', auth.currentUser.uid);

  useEffect(() => {
    const fetchData = async () => {
      const docSnap = await getDoc(userRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserData(data);
        setEditableData({ name: data.name || '', phone: data.phone || '', email: data.email || '' });
        setIsDriver(data.roles?.isDriver || false);
        setVehicle(data.vehicleInfo || { make: '', model: '', plateNumber: '', seats: '' });
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  const pickImageAndUpload = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permission required', 'Camera roll access is needed to upload a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      try {
        const response = await fetch(result.assets[0].uri);
        const blob = await response.blob();
        const imageRef = ref(storage, `profilePictures/${auth.currentUser.uid}.jpg`);
        await uploadBytes(imageRef, blob);
        const downloadURL = await getDownloadURL(imageRef);

        await updateProfile(auth.currentUser, { photoURL: downloadURL });
        await updateDoc(userRef, { photoURL: downloadURL });
        setUserData((prev) => ({ ...prev, photoURL: downloadURL }));
        Alert.alert('Success', 'Profile picture updated.');
      } catch (error) {
        console.error('Error uploading image:', error);
        Alert.alert('Error', 'Could not update profile picture.');
      }
    }
  };

  const toggleDriverMode = async (value) => {
    setIsDriver(value);
    await updateDoc(userRef, { 'roles.isDriver': value });
  };

  const updateProfileInfo = async () => {
    try {
      const user = auth.currentUser;

      // Update email if changed
      if (editableData.email !== user.email) {
        await user.updateEmail(editableData.email); // Firebase Auth update
      }

      // Update Firestore
      await updateDoc(userRef, {
        name: editableData.name,
        phone: editableData.phone,
        email: editableData.email,
      });

      Alert.alert('Success', 'Profile updated successfully.');
    } catch (error) {
      console.error('Profile update error:', error);
      Alert.alert('Error', error.message || 'Failed to update profile.');
    }
  };


  const updateVehicle = async () => {
    await updateDoc(userRef, {
      vehicleInfo: {
        make: vehicle.make,
        model: vehicle.model,
        plateNumber: vehicle.plateNumber,
        seats: Number(vehicle.seats),
      },
    });
    Alert.alert('Success', 'Vehicle info updated.');
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            const uid = auth.currentUser?.uid;
            if (uid) {
              const userRef = doc(db, 'users', uid);
              await updateDoc(userRef, { expoPushToken: null }); // Clear the token
            }

            await signOut(auth);
            navigation.replace('Auth');
          } catch (error) {
            console.error('Logout Error:', error);
            Alert.alert('Logout Error', 'Something went wrong while logging out.');
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = async () => {
    Alert.alert('Delete Account', 'This action is permanent. Proceed?', [
      { text: 'Cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const user = auth.currentUser;
            await deleteDoc(userRef);
            await deleteUser(user);
            alert('Your account has been deleted.');
            navigation.replace('Auth');
          } catch (error) {
            console.error('Error deleting account:', error);
            alert('Failed to delete account. Please re-login and try again.');
          }
        },
      },
    ]);
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <View style={styles.userinfo}>
          <TouchableOpacity onPress={pickImageAndUpload}>
            <Image
              source={{ uri: userData.photoURL || 'https://i.pravatar.cc/300' }}
              style={styles.avatar}
            />
            <Text style={styles.editPic}>Edit</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Profile Information</Text>
        <Text style={styles.header2}>Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Full Name"
          value={editableData.name}
          onChangeText={(text) => setEditableData({ ...editableData, name: text })}
          placeholderTextColor="#888"
        />
        <Text style={styles.header2}>Phone number</Text>
        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          value={editableData.phone}
          keyboardType="phone-pad"
          onChangeText={(text) => setEditableData({ ...editableData, phone: text })}
          placeholderTextColor="#888"
        />
        <Text style={styles.header2}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={editableData.email}
          onChangeText={(text) => setEditableData({ ...editableData, email: text })}
          placeholderTextColor="#888"
        />


        <TouchableOpacity style={styles.saveButton} onPress={updateProfileInfo}>
          <Text style={styles.saveButtonText}>Save Profile</Text>
        </TouchableOpacity>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>I can offer rides</Text>
          <Switch value={isDriver} onValueChange={toggleDriverMode} />
        </View>

        {isDriver && (
          <>
            <Text style={styles.sectionTitle}>Vehicle Info</Text>
            <Text style={styles.header2}>Make Year</Text>
            <TextInput
              style={styles.input}
              placeholder="Make"
              value={vehicle.make}
              onChangeText={(text) => setVehicle({ ...vehicle, make: text })}
              placeholderTextColor="#888"
            />
            <Text style={styles.header2}>Model</Text>
            <TextInput
              style={styles.input}
              placeholder="Model"
              value={vehicle.model}
              onChangeText={(text) => setVehicle({ ...vehicle, model: text })}
              placeholderTextColor="#888"
            />
            <Text style={styles.header2}>Plate Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Plate Number"
              value={vehicle.plateNumber}
              onChangeText={(text) => setVehicle({ ...vehicle, plateNumber: text })}
              placeholderTextColor="#888"
            />
            <Text style={styles.header2}>Number of Seats</Text>
            <TextInput
              style={styles.input}
              placeholder="Seats Available"
              keyboardType="numeric"
              value={vehicle.seats.toString()}
              onChangeText={(text) => setVehicle({ ...vehicle, seats: text })}
              placeholderTextColor="#888"
            />
            <TouchableOpacity style={styles.saveButton} onPress={updateVehicle}>
              <Text style={styles.saveButtonText}>Update Vehicle Info</Text>
            </TouchableOpacity>
          </>
        )}
        <View style={{flexDirection:'row', justifyContent: 'space-between', marginVertical: 10,}}>
        <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#276ef1' }]} onPress={handleLogout}>
          <Text style={styles.actionButtonText}>Log Out</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#EA2F14',}]} onPress={handleDeleteAccount}>
          <Text style={styles.actionButtonText}>Delete Account</Text>
        </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFF' },
  container: { padding: 20 },
  userinfo: { alignItems: 'center', marginBottom: 20 },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  editPic: {
    color: '#38BDF8',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 25,
    fontWeight: '600',
    color: '#000',
    marginBottom: 10,
    marginTop: 20,
    fontFamily: 'NotoSans-Bold'
  },
  input: {
    backgroundColor: '#fff',
    color: '#000',
    borderRadius: 10,
    borderColor: '#e5e5e5',
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  saveButton: {
    backgroundColor: '#000',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 16,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 20,
  },
  switchLabel: {
    fontSize: 16,
    color: '#000'
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 5,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  header2: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom:5,
    color: '#393E46'
  },
});

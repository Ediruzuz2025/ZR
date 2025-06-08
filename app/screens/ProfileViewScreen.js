// screens/ProfileViewScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { db } from "../../firebase/config";
import Icon from "react-native-vector-icons/Ionicons";

const ProfileViewScreen = ({ route }) => {
  const { userId } = route.params;
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const userRef = doc(db, 'users', userId);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) setUser(userSnap.data());
    };

    fetchUser();
  }, [userId]);

  if (!user) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {user.photoURL?<Image source={{ uri: user.photoURL }} style={styles.avatar} />:<Icon name="person-circle-outline" style={styles.avatar}  color="#F1F5F9" />}
      <Text style={styles.name}>{user.name}</Text>
      <Text style={styles.phone}>📞 {user.phone}</Text>
      {user.vehicleInfo && (
        <>
          <Text style={styles.label}>Vehicle:</Text>
          <Text style={styles.detail}>
            {user.vehicleInfo.make} {user.vehicleInfo.model} - {user.vehicleInfo.plateNumber}
          </Text>
          <Text style={styles.detail}>Seats: {user.vehicleInfo.seats}</Text>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#0f0f0f', flex: 1 },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 100, height: 100, borderRadius: 50, alignSelf: 'center', marginBottom: 16 },
  name: { fontSize: 20, fontWeight: '600', color: '#fff', textAlign: 'center' },
  phone: { fontSize: 16, color: '#ccc', textAlign: 'center', marginBottom: 20 },
  label: { fontSize: 16, fontWeight: 'bold', color: '#22c55e', marginTop: 12 },
  detail: { fontSize: 16, color: '#fff' },
});

export default ProfileViewScreen;

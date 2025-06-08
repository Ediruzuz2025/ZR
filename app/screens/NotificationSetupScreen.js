import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { registerPushToken } from '../../utils/registerPushToken';
import { db, auth } from "../../firebase/config";
import { doc, getDoc, getDocs, addDoc, updateDoc } from "firebase/firestore";
export default function NotificationSetupScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    handleSetup();
  }, []);

  const handleSetup = async () => {
    setLoading(true);
    setError(false);

    try {
      const token = await registerPushToken();

      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("User not authenticated");

      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, { expoPushToken: token || null });

      navigation.replace('MainTabs');
    } catch (err) {
      console.error("Push token setup error:", err);
      setError(true);
    }

    setLoading(false);
  };


  return (
    <View style={styles.container}>
      {loading ? (
        <>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.text}>Setting up notifications...</Text>
        </>
      ) : error ? (
        <>
          <Text style={[styles.text, { color: '#dc2626' }]}>
            Something went wrong.
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={handleSetup}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </>
      ) : (
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={handleSetup}
        >
          <Text style={styles.retryText}>Enable Notifications</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFDF6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  text: {
    marginTop: 20,
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 20,
    backgroundColor: '#3B82F6',
    padding: 14,
    borderRadius: 10,
    minWidth: 180,
    alignItems: 'center',
  },
  retryText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});

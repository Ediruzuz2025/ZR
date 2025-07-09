import React from 'react';
import {
  SafeAreaView,
  View,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase/config';

export default function TermsOfUseScreen({ navigation }) {
  const handleAccept = async () => {
    const uid = auth.currentUser.uid;
    await setDoc(doc(db, 'users', uid), { acceptedTerms: true }, { merge: true });
    navigation.replace('IDVerificationScreen'); // or 'NotificationSetup'
  };

  const pdfUrl =
    'https://firebasestorage.googleapis.com/v0/b/skiptheride.firebasestorage.app/o/Terms%20and%20Conditions.pdf?alt=media&token=89155063-bdfc-4a87-8a63-89df976e9441';

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <WebView
          source={{ uri: pdfUrl }}
          style={styles.webview}
          startInLoadingState={true}
          renderLoading={() => (
            <ActivityIndicator size="large" color="#222831" style={{ marginTop: 20 }} />
          )}
        />
        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.button} onPress={handleAccept}>
            <Text style={styles.buttonText}>Accept</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  buttonContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  button: {
    backgroundColor: '#000',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 8,
    width: '80%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

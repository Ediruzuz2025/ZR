import React from 'react';
import { SafeAreaView, View, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { Button, Text, Box } from '@gluestack-ui/themed';
import { WebView } from 'react-native-webview';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase/config';

export default function TermsOfUseScreen({ navigation }) {
  const handleAccept = async () => {
    const uid = auth.currentUser.uid;
    await setDoc(doc(db, 'users', uid), { acceptedTerms: true }, { merge: true });
    navigation.replace('IDVerificationScreen');//NotificationSetup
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
         <Box alignItems="center">
        <Button
          bg="$black"
          size="lg"
          w="80%"
          action="primary"
          onPress={handleAccept}
        >
          <Text color="$white" fontWeight="$bold">
            Accept
          </Text>
        </Button>
        </Box>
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
});

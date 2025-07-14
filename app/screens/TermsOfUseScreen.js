import React from 'react';
import {
  SafeAreaView,
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
} from 'react-native';
import Markdown from 'react-native-markdown-display';
import { auth, db } from '../../firebase/config';
import { doc, setDoc } from 'firebase/firestore';

const termsContent = `
# Terms of Service

**Last Updated**: June 6, 2025
**Version**: 1.0

Welcome to **ZUZURIDE**. These Terms of Service ("Terms") govern your access to and use of our peer-to-peer ride-sharing platform (the "Service"). Please read them carefully. By accessing or using the Service, you agree to be bound by these Terms.

&nbsp;


---

&nbsp;


## 1. Acceptance of Terms

By creating an account, browsing, or using any part of the Service, you agree to comply with and be legally bound by these Terms. If you do not agree to the Terms, you may not access or use the Service.

&nbsp;

## 2. About the Platform

**ZUZURIDE** provides a technology platform that allows individuals to connect for the purpose of arranging carpooling trips ("Trips"). Users who offer seats are referred to as "Drivers" and those who book rides are "Passengers." All users are collectively referred to as "Members."

**ZUZURIDE does not:**
- Provide transportation or logistics services
- Operate as a carrier, broker, or agent
- Manage or control vehicles or trip logistics
- Enter into any agreement between Drivers and Passengers

You acknowledge and agree that **ZUZURIDE** acts solely as a technology intermediary.

&nbsp;

## 3. Beta Notice

**ZUZURIDE** is currently offered as a beta version. This means the Service is still under development and may contain bugs, incomplete features, or unexpected behavior. You use the Service at your own risk.

&nbsp;

## 4. Member Responsibilities

By using the Service, you agree that:
- You are at least the age of majority in your province or territory.
- You will comply with all applicable local laws, including licensing, traffic, and insurance laws.
- You are solely responsible for assessing the suitability, legality, and safety of any Trip.
- You will not use the Service for commercial, unlawful, or unsafe purposes.

**ZUZURIDE** does not verify Member identities, vehicles, insurance coverage, or driving qualifications.

&nbsp;

## 5. Disclaimers and Limitation of Liability

You expressly acknowledge and agree that:

- **ZUZURIDE** is not responsible for any agreements made between Members.
- **ZUZURIDE** does not verify Trip details, vehicle conditions, user conduct, or content.
- You assume all risks related to participating in a Trip.

**ZUZURIDE** disclaims all liability for any injury, loss, claim, or damage, whether direct or indirect, arising from the use of the Service or the conduct of its users. The Service is provided "as is" and "as available" without warranties of any kind.

&nbsp;

## 6. Termination

We may suspend or terminate access to the Service at any time without notice if we believe you are violating these Terms or acting in a way that may harm other users or the integrity of the platform.

&nbsp;

## 7. Governing Law

These Terms are governed by the laws of the province or territory in Canada where you reside or access the Service, and by the federal laws of Canada. Disputes will be resolved by the courts of competent jurisdiction in that region.

&nbsp;

## 8. Changes to These Terms

We reserve the right to modify these Terms at any time. Changes will be posted with an updated version and date. Your continued use of the Service after changes are posted constitutes acceptance of the updated Terms.

&nbsp;

## 9. Privacy Policy

Before you continue using our app, we advise you to read our [Privacy Policy](https://zuzuride.com/privacy-policy) regarding user data collection. It will help you better understand our practices.

---

By accessing or using the platform, you confirm that you understand and agree to these Terms of Service.

`;

export default function TermsOfUseScreen({ navigation }) {
  const handleAccept = async () => {
    const uid = auth.currentUser.uid;
    await setDoc(doc(db, 'users', uid), { acceptedTerms: true }, { merge: true });
    navigation.replace('NotificationSetup');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Markdown>{termsContent}</Markdown>
        </ScrollView>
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
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 40, backgroundColor: '#fff' },
  buttonContainer: { alignItems: 'center', paddingVertical: 20 },
  button: {
    backgroundColor: '#000',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 8,
    width: '80%',
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});

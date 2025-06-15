//import React, { useEffect, useState } from 'react';
//import {
//  ScrollView,
//  KeyboardAvoidingView,
//  Platform,
//  Keyboard,
//  Image, Alert, TouchableOpacity, StyleSheet, ActivityIndicator
//} from 'react-native';
//import {
//  Box,
//  VStack,
//  Input,
//  Button,
//  Text,
//  Divider,
//  HStack,
//  Pressable,
//  FormControl,
//  Checkbox,
//  Icon,
//} from '@gluestack-ui/themed';
//import {
//  signInWithEmailAndPassword,
//  createUserWithEmailAndPassword,
//  signInWithCredential,
//  GoogleAuthProvider,
//  OAuthProvider, sendEmailVerification
//} from 'firebase/auth';
//import { doc, getDoc, setDoc} from 'firebase/firestore';
//import { auth, db } from '../../firebase/config';
//import { Ionicons, AntDesign, Feather, FontAwesome } from '@expo/vector-icons';
//import * as Google from 'expo-auth-session/providers/google';
//import * as WebBrowser from 'expo-web-browser';
//import * as AuthSession from 'expo-auth-session';
//import * as AppleAuthentication from 'expo-apple-authentication';
//
//import { registerPushToken } from '../../utils/registerPushToken';
//
//WebBrowser.maybeCompleteAuthSession();
//
//export default function AuthScreen({ navigation }) {
//  const [email, setEmail] = useState('');
//  const [password, setPassword] = useState('');
//  const [isLogin, setIsLogin] = useState(true);
//  const [loading, setLoading] = useState(false);
//  const [request, response, promptAsync] = Google.useAuthRequest({
//    clientId: '577076618336-ihiqa9eoad9mpgbh2s2n83ae98rhku18.apps.googleusercontent.com',
//  });
//
//  useEffect(() => {
//    if (response?.type === 'success') {
//      const { id_token } = response.params;
//      const credential = GoogleAuthProvider.credential(id_token);
//      signInWithCredential(auth, credential)
//        .then(handlePostLogin)
//        .catch(err => Alert.alert("Login Error", err.message));
//    }
//  }, [response]);
//
//  const handlePostLogin = async (userCred) => {
//    const uid = userCred.user.uid;
//    const userRef = doc(db, 'users', uid);
//    const docSnap = await getDoc(userRef);
//    if (docSnap.exists()) {
//      const userData = docSnap.data();
//      navigation.replace(userData.expoPushToken ? 'MainTabs' : 'NotificationSetup');
//    } else {
//      await setDoc(userRef, {
//        name: userCred.user.displayName || '',
//        email: userCred.user.email || '',
//        photoURL: userCred.user.photoURL || '',
//        uid,
//        createdAt: new Date(),
//        roles: {},
//        isDriver: false,
//        isPassenger: true,
//        vehicleInfo: {},
//        expoPushToken: null,
//        rating: 'n/a',
//      });
//      navigation.replace('ProfileSetup');
//    }
//  };
//
//  const handleAuth = async () => {
//    setLoading(true);
//    try {
//      if (isLogin) {
//        const userCred = await signInWithEmailAndPassword(auth, email, password);
//        await handlePostLogin(userCred);
//      } else {
//        const userCred = await createUserWithEmailAndPassword(auth, email, password);
//        const uid = userCred.user.uid;
//        await sendEmailVerification(userCred.user);
//        Alert.alert('Verify Email', 'A verification email has been sent. Please check your inbox.');
//        const userRef = doc(db, 'users', uid);
//
//        await setDoc(userRef, {
//          name: '',
//          email: userCred.user.email || '',
//          photoURL: '',
//          uid,
//          createdAt: new Date(),
//          roles: {},
//          isDriver: false,
//          isPassenger: true,
//          vehicleInfo: {},
//          expoPushToken: null,
//          rating: 'n/a',
//        });
//
//        navigation.replace('ProfileSetup');
//      }
//    } catch (e) {
//      let message = 'Something went wrong. Please try again.';
//      switch (e.code) {
//        case 'auth/invalid-email':
//          message = 'Invalid email format.'; break;
//        case 'auth/user-not-found':
//          message = 'No account found with this email.'; break;
//        case 'auth/wrong-password':
//          message = 'Incorrect password.'; break;
//        case 'auth/email-already-in-use':
//          message = 'This email is already registered.'; break;
//        case 'auth/weak-password':
//          message = 'Password should be at least 6 characters.'; break;
//        case 'auth/network-request-failed':
//          message = 'Network error. Please check your internet connection.'; break;
//      }
//      Alert.alert("Authentication Error", message);
//    }finally {
//         setLoading(false);
//       }
//  };
//
//  const handleAppleSignIn = async () => {
//    try {
//      const appleCredential = await AppleAuthentication.signInAsync({
//        requestedScopes: [
//          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
//          AppleAuthentication.AppleAuthenticationScope.EMAIL,
//        ],
//      });
//
//      const provider = new OAuthProvider('apple.com');
//      const credential = provider.credential({
//        idToken: appleCredential.identityToken,
//      });
//
//      const userCred = await signInWithCredential(auth, credential);
//      const uid = userCred.user.uid;
//      const userRef = doc(db, 'users', uid);
//      const docSnap = await getDoc(userRef);
//
//      if (docSnap.exists()) {
//        navigation.replace(docSnap.data().expoPushToken ? 'MainTabs' : 'NotificationSetup');
//      } else {
//        await setDoc(userRef, {
//          name: userCred.user.displayName || appleCredential.fullName?.givenName || '',
//          email: userCred.user.email || appleCredential.email || '',
//          photoURL: '',
//          uid,
//          createdAt: new Date(),
//          roles: {},
//          isDriver: false,
//          isPassenger: true,
//          vehicleInfo: {},
//          expoPushToken: null,
//          rating: 'n/a',
//        });
//
//        navigation.replace('ProfileSetup');
//      }
//    } catch (err) {
//      if (err.code !== 'ERR_CANCELED') {
//        Alert.alert("Apple Sign-In Error", err.message || "Something went wrong.");
//      }
//    }
//  };
//
//   const [showPassword, setShowPassword] = useState(false);
//   const [rememberMe, setRememberMe] = useState(false);
//
//   return (
//
//       <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
//         {loading && (
//           <ActivityIndicator size="large" color="#1D4ED8" style={{ marginVertical: 20 }} />
//         )}
//         <KeyboardAvoidingView
//           behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
//           keyboardVerticalOffset={100}
//           style={{ flex: 1 }}
//         >
//           <Box flex={1} justifyContent="center" bg="$white" px="$6">
//             <Image source={require('../../assets/images/icon.png')}
//               style={{ width: 150, height: 150, alignSelf: 'center', borderRadius: 10, marginBottom: 20 }}
//             />
//             <VStack space="lg" alignItems="flex-start" py="$10" w="100%" maxW={400} alignSelf="center">
//               {/* Title */}
//               <Text fontSize="$2xl" fontWeight="$bold" color="$black">
//                 {isLogin ? 'Login to your account' : 'Create an account'}
//               </Text>
//
//               {/* Toggle Auth Mode */}
//               <HStack space="xs">
//                 <Text color="$coolGray700">
//                   {isLogin ? "Don’t have an account?" : "Already have an account?"}
//                 </Text>
//                 <Pressable onPress={() => setIsLogin(!isLogin)}>
//                   <Text color="$primary600" fontWeight="$medium">
//                     {isLogin ? 'Sign up' : 'Log in'}
//                   </Text>
//                 </Pressable>
//               </HStack>
//
//               {/* Email Field */}
//               <FormControl w="100%" isRequired>
//                 <FormControl.Label>
//                   <Text fontWeight="$bold" color="$black">Email</Text>
//                 </FormControl.Label>
//                 <Input variant="outline" size="lg" bg="$coolGray100">
//                   <Input.Input
//                     placeholder="abc@gmail.com"
//                     placeholderTextColor="$coolGray400"
//                     value={email}
//                     onChangeText={setEmail}
//                     keyboardType="email-address"
//                     autoCapitalize="none"
//                   />
//                 </Input>
//               </FormControl>
//
//               {/* Password Field */}
//               <FormControl w="100%" isRequired>
//                <FormControl.Label>
//                  <Text fontWeight="$bold" color="$black">Password</Text>
//                </FormControl.Label>
//
//                 <Input variant="outline" size="lg" bg="$coolGray100">
//                   <Input.Input
//                     placeholder="Enter password"
//                     placeholderTextColor="$coolGray400"
//                     value={password}
//                     onChangeText={setPassword}
//                     secureTextEntry={!showPassword}
//                     autoCapitalize="none"
//                   />
//
//                 </Input>
//
//               </FormControl>
//
//               {/* Remember Me & Forgot Password */}
//               <HStack justifyContent="space-between" alignItems="center" w="100%">
//
//                 <Pressable>
//                   <Text fontSize="$sm" color="$primary600" fontWeight="$medium">
//                     Forgot Password?
//                   </Text>
//                 </Pressable>
//               </HStack>
//
//               {/* Auth Button */}
//                <TouchableOpacity style={styles.saveButton} onPress={handleAuth}>
//                  <Text style={styles.saveButtonText}>{isLogin ? 'Login' : 'Sign Up'}</Text>
//                </TouchableOpacity>
//
//
//               {/* Social Buttons: Google + Apple Only */}
//               {/* OR Divider */}
//                 <HStack alignItems="center" w="100%" my="$4">
//                   <Divider flex={1} bg="$coolGray700" />
//                   <Text mx="$2" color="$coolGray400" fontWeight="$medium">
//                     OR CONTINUE WITH
//                   </Text>
//                   <Divider flex={1} bg="$coolGray700" />
//                 </HStack>
//
//                 {/* Social Buttons */}
//                 <HStack space="md" w="100%" justifyContent="center">
//                   {/* Google Sign-In */}
//                   <Pressable onPress={() => promptAsync()} isDisabled={!request}>
//                     <Box bg="$black" p="$3" rounded="$md">
//                       <AntDesign name="google" size={20} color="white" />
//                     </Box>
//                   </Pressable>
//
//                   {/* Apple Sign-In (iOS only) */}
//                   {Platform.OS === 'ios' && (
//                     <AppleAuthentication.AppleAuthenticationButton
//                       buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
//                       buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
//                       cornerRadius={8}
//                       style={{
//                         width: 48,
//                         height: 44,
//                         borderRadius: 8,
//                       }}
//                       onPress={handleAppleSignIn}
//                     />
//                   )}
//                 </HStack>
//
//             </VStack>
//           </Box>
//         </KeyboardAvoidingView>
//       </ScrollView>
//
//   );
//
//}
//
//const styles = StyleSheet.create({
//  saveButton: {
//    backgroundColor: '#000',
//    paddingVertical: 12,
//    borderRadius: 10,
//    alignItems: 'center',
//    width: '100%',
//  },
//  saveButtonText: {
//    color: '#F8FAFC',
//    fontWeight: 'bold',
//    fontSize: 16,
//  },
//
//
//});

// Updated AuthScreen.js with performance fixes and full-screen loader

import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Image,
  Alert,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  View,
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
} from '@gluestack-ui/themed';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase/config';
import { AntDesign } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';

WebBrowser.maybeCompleteAuthSession();

export default function AuthScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: '577076618336-ihiqa9eoad9mpgbh2s2n83ae98rhku18.apps.googleusercontent.com',
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      setLoading(true);
      signInWithCredential(auth, credential)
        .then(handlePostLogin)
        .catch(err => Alert.alert('Login Error', err.message))
        .finally(() => setLoading(false));
    }
  }, [response]);

  const handlePostLogin = async (userCred) => {
    const uid = userCred.user.uid;
    const userRef = doc(db, 'users', uid);
    const docSnap = await getDoc(userRef);
    if (docSnap.exists()) {
      const userData = docSnap.data();
      navigation.replace(userData.expoPushToken ? 'MainTabs' : 'NotificationSetup');
    } else {
      await setDoc(userRef, {
        name: userCred.user.displayName || '',
        email: userCred.user.email || '',
        photoURL: userCred.user.photoURL || '',
        uid,
        createdAt: new Date(),
        roles: {},
        isDriver: false,
        isPassenger: true,
        vehicleInfo: {},
        expoPushToken: null,
        rating: null,
      });
      navigation.replace('ProfileSetup');
    }
  };

  const handleAuth = async () => {
    setLoading(true);
    try {
      if (isLogin) {
        const userCred = await signInWithEmailAndPassword(auth, email, password);
        await handlePostLogin(userCred);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        const uid = userCred.user.uid;
        await Promise.all([
          sendEmailVerification(userCred.user),
          setDoc(doc(db, 'users', uid), {
            name: '',
            email: userCred.user.email || '',
            photoURL: '',
            uid,
            createdAt: new Date(),
            roles: {},
            isDriver: false,
            isPassenger: true,
            vehicleInfo: {},
            expoPushToken: null,
            rating: null,
          }),
        ]);
        Alert.alert('Verify Email', 'A verification email has been sent. Please check your inbox.');
        navigation.replace('ProfileSetup');
      }
    } catch (e) {
      let message = 'Something went wrong. Please try again.';
      switch (e.code) {
        case 'auth/invalid-email': message = 'Invalid email format.'; break;
        case 'auth/user-not-found': message = 'No account found with this email.'; break;
        case 'auth/wrong-password': message = 'Incorrect password.'; break;
        case 'auth/email-already-in-use': message = 'This email is already registered.'; break;
        case 'auth/weak-password': message = 'Password should be at least 6 characters.'; break;
        case 'auth/network-request-failed': message = 'Network error. Please check your internet connection.'; break;
      }
      Alert.alert('Authentication Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setLoading(true);
      const appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      const provider = new OAuthProvider('apple.com');
      const credential = provider.credential({
        idToken: appleCredential.identityToken,
      });
      const userCred = await signInWithCredential(auth, credential);
      await handlePostLogin(userCred);
    } catch (err) {
      if (err.code !== 'ERR_CANCELED') {
        Alert.alert('Apple Sign-In Error', err.message || 'Something went wrong.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1D4ED8" />
        </View>
      )}

      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <Box flex={1} justifyContent="center" bg="$white" px="$6">
            <Image source={require('../../assets/images/icon.png')} style={styles.logo} />
            <VStack space="lg" py="$10" w="100%" maxW={400} alignSelf="center">
              <Text fontSize="$2xl" fontWeight="$bold" color="$black">
                {isLogin ? 'Login to your account' : 'Create an account'}
              </Text>
              <HStack space="xs">
                <Text color="$coolGray700">
                  {isLogin ? "Don’t have an account?" : "Already have an account?"}
                </Text>
                <Pressable onPress={() => setIsLogin(!isLogin)}>
                  <Text color="$primary600" fontWeight="$medium">
                    {isLogin ? 'Sign up' : 'Log in'}
                  </Text>
                </Pressable>
              </HStack>

              <FormControl isRequired>
                <FormControl.Label><Text fontWeight="$bold">Email</Text></FormControl.Label>
                <Input bg="$coolGray100">
                  <Input.Input
                    placeholder="abc@gmail.com"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </Input>
              </FormControl>

              <FormControl isRequired>
                <FormControl.Label><Text fontWeight="$bold">Password</Text></FormControl.Label>
                <Input bg="$coolGray100">
                  <Input.Input
                    placeholder="Enter password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                  />
                </Input>
              </FormControl>

              <HStack justifyContent="flex-end">
                <Pressable>
                  <Text fontSize="$sm" color="$primary600">Forgot Password?</Text>
                </Pressable>
              </HStack>

              <TouchableOpacity style={styles.saveButton} onPress={handleAuth} disabled={loading}>
                <Text style={styles.saveButtonText}>{isLogin ? 'Login' : 'Sign Up'}</Text>
              </TouchableOpacity>

              <HStack alignItems="center" w="100%" my="$4">
                <Divider flex={1} bg="$coolGray700" />
                <Text mx="$2" color="$coolGray400">OR CONTINUE WITH</Text>
                <Divider flex={1} bg="$coolGray700" />
              </HStack>

              <HStack space="md" justifyContent="center">
                <Pressable onPress={() => promptAsync()} disabled={!request}>
                  <Box bg="$black" p="$3" rounded="$md">
                    <AntDesign name="google" size={20} color="white" />
                  </Box>
                </Pressable>

                {Platform.OS === 'ios' && (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                    cornerRadius={8}
                    style={{ width: 48, height: 44 }}
                    onPress={handleAppleSignIn}
                  />
                )}
              </HStack>
            </VStack>
          </Box>
        </KeyboardAvoidingView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 150,
    height: 150,
    alignSelf: 'center',
    borderRadius: 10,
    marginBottom: 20,
  },
  saveButton: {
    backgroundColor: '#000',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    width: '100%',
  },
  saveButtonText: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 16,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});

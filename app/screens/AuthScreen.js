import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback, Image, Alert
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
  Icon,
} from '@gluestack-ui/themed';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase/config';
import { Ionicons, AntDesign, Feather, FontAwesome } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as AppleAuthentication from 'expo-apple-authentication';

import { registerPushToken } from '../../utils/registerPushToken';

WebBrowser.maybeCompleteAuthSession();

export default function AuthScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: '577076618336-ihiqa9eoad9mpgbh2s2n83ae98rhku18.apps.googleusercontent.com',
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      signInWithCredential(auth, credential)
        .then(handlePostLogin)
        .catch(err => Alert.alert("Login Error", err.message));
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
      });
      navigation.replace('ProfileSetup');
    }
  };

  const handleAuth = async () => {
    try {
      if (isLogin) {

        const userCred = await signInWithEmailAndPassword(auth, email, password);
        await handlePostLogin(userCred);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        const uid = userCred.user.uid;
        const userRef = doc(db, 'users', uid);

        await setDoc(userRef, {
          name: '',
          email,
          photoURL: '',
          uid,
          createdAt: new Date(),
          roles: {},
          isDriver: false,
          isPassenger: true,
          vehicleInfo: {},
          expoPushToken: null,
        });

        navigation.replace('ProfileSetup');
      }
    } catch (e) {
      let message = 'Something went wrong. Please try again.';
      switch (e.code) {
        case 'auth/invalid-email':
          message = 'Invalid email format.'; break;
        case 'auth/user-not-found':
          message = 'No account found with this email.'; break;
        case 'auth/wrong-password':
          message = 'Incorrect password.'; break;
        case 'auth/email-already-in-use':
          message = 'This email is already registered.'; break;
        case 'auth/weak-password':
          message = 'Password should be at least 6 characters.'; break;
        case 'auth/network-request-failed':
          message = 'Network error. Please check your internet connection.'; break;
      }
      Alert.alert("Authentication Error", message);
    }
  };

  const handleAppleSignIn = async () => {
    try {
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
      const uid = userCred.user.uid;
      const userRef = doc(db, 'users', uid);
      const docSnap = await getDoc(userRef);

      if (docSnap.exists()) {
        navigation.replace(docSnap.data().expoPushToken ? 'MainTabs' : 'NotificationSetup');
      } else {
        console.log(appleCredential)
        await setDoc(userRef, {
          name: userCred.user.displayName || appleCredential.fullName?.givenName || '',
          email: userCred.user.email || appleCredential.email || '',
          photoURL: '',
          uid,
          createdAt: new Date(),
          roles: {},
          isDriver: false,
          isPassenger: true,
          vehicleInfo: {},
          expoPushToken: null,
        });

        navigation.replace('ProfileSetup');
      }
    } catch (err) {
      if (err.code !== 'ERR_CANCELED') {
        Alert.alert("Apple Sign-In Error", err.message || "Something went wrong.");
      }
    }
  };

   const [showPassword, setShowPassword] = useState(false);
   const [rememberMe, setRememberMe] = useState(false);

   return (
     <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
       <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
         <KeyboardAvoidingView
           behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
           keyboardVerticalOffset={100}
           style={{ flex: 1 }}
         >
           <Box flex={1} justifyContent="center" bg="$white" px="$6">
             <Image source={require('../../assets/images/icon.png')}
               style={{ width: 150, height: 150, alignSelf: 'center', borderRadius: 10, marginBottom: 20 }}
             />
             <VStack space="lg" alignItems="flex-start" py="$10" w="100%" maxW={400} alignSelf="center">
               {/* Title */}
               <Text fontSize="$2xl" fontWeight="$bold" color="$black">
                 {isLogin ? 'Login to your account' : 'Create an account'}
               </Text>

               {/* Toggle Auth Mode */}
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

               {/* Email Field */}
               <FormControl w="100%" isRequired>
                 <FormControl.Label>
                   <Text fontWeight="$bold" color="$black">Email</Text>
                 </FormControl.Label>
                 <Input variant="outline" size="lg" bg="$coolGray100">
                   <Input.Input
                     placeholder="abc@gmail.com"
                     placeholderTextColor="$coolGray400"
                     value={email}
                     onChangeText={setEmail}
                     keyboardType="email-address"
                     autoCapitalize="none"
                   />
                 </Input>
               </FormControl>

               {/* Password Field */}
               <FormControl w="100%" isRequired>
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">Password</Text>
                </FormControl.Label>

                 <Input variant="outline" size="lg" bg="$coolGray100">
                   <Input.Input
                     placeholder="Enter password"
                     placeholderTextColor="$coolGray400"
                     value={password}
                     onChangeText={setPassword}
                     secureTextEntry={!showPassword}
                     autoCapitalize="none"
                   />

                 </Input>

               </FormControl>

               {/* Remember Me & Forgot Password */}
               <HStack justifyContent="space-between" alignItems="center" w="100%">

                 <Pressable>
                   <Text fontSize="$sm" color="$primary600" fontWeight="$medium">
                     Forgot Password?
                   </Text>
                 </Pressable>
               </HStack>

               {/* Auth Button */}

               <Button bg="$black" size="lg" w="100%" action="primary" onPress={handleAuth}>
                 <Text color="$white" fontWeight="$bold">
                   {isLogin ? 'Login' : 'Sign Up'}
                 </Text>
               </Button>

               {/* Social Buttons: Google + Apple Only */}
               {/* OR Divider */}
                 <HStack alignItems="center" w="100%" my="$4">
                   <Divider flex={1} bg="$coolGray700" />
                   <Text mx="$2" color="$coolGray400" fontWeight="$medium">
                     OR CONTINUE WITH
                   </Text>
                   <Divider flex={1} bg="$coolGray700" />
                 </HStack>

                 {/* Social Buttons */}
                 <HStack space="md" w="100%" justifyContent="center">
                   {/* Google Sign-In */}
                   <Pressable onPress={() => promptAsync()} isDisabled={!request}>
                     <Box bg="$black" p="$3" rounded="$md">
                       <AntDesign name="google" size={20} color="white" />
                     </Box>
                   </Pressable>

                   {/* Apple Sign-In (iOS only) */}
                   {Platform.OS === 'ios' && (
                     <AppleAuthentication.AppleAuthenticationButton
                       buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                       buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                       cornerRadius={8}
                       style={{
                         width: 48,
                         height: 44,
                         borderRadius: 8,
                       }}
                       onPress={handleAppleSignIn}
                     />
                   )}
                 </HStack>

             </VStack>
           </Box>
         </KeyboardAvoidingView>
       </ScrollView>
     </TouchableWithoutFeedback>

   );

}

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
  Text,
  TextInput,
} from 'react-native';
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
import CustomTextInput from '../components/CustomTextInput';
WebBrowser.maybeCompleteAuthSession();

export default function AuthScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: '577076618336-hsg7eaivvjmmd8giq19shh105n4443bn.apps.googleusercontent.com',
    androidClientId: '577076618336-5hurogo2pj4nb62ranvvg2fhs8qksfed.apps.googleusercontent.com',
    iosClientId: '577076618336-ihiqa9eoad9mpgbh2s2n83ae98rhku18.apps.googleusercontent.com',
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
    <View style={{ flex: 1, backgroundColor:'#fff' }}>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1D4ED8" />
        </View>
      )}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
          <Image source={require('../../assets/images/Icon_Only.png')} style={styles.logo} />

          <Text style={styles.title}>{isLogin ? 'Login to your account' : 'Create an account'}</Text>

          <View style={styles.switchContainer}>
            <Text>{isLogin ? "Don’t have an account?" : "Already have an account?"}</Text>
            <TouchableOpacity onPress={() => setIsLogin(!isLogin)}>
              <Text style={styles.linkText}>{isLogin ? ' Sign up' : ' Log in'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <CustomTextInput
              placeholder="abc@gmail.com"
              placeholderTextColor="#ccc"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <CustomTextInput
              placeholder="Enter password"
              placeholderTextColor="#ccc"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity style={styles.forgotPassword}>
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveButton} onPress={handleAuth} disabled={loading}>
            <Text style={styles.saveButtonText}>{isLogin ? 'Login' : 'Sign Up'}</Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.socialButtons}>
            <TouchableOpacity onPress={() => promptAsync()} disabled={!request} style={styles.iconButton}>
              <AntDesign name="google" size={20} color="white" />
            </TouchableOpacity>

            {Platform.OS === 'ios' && (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={8}
                style={{ width: 48, height: 44 }}
                onPress={handleAppleSignIn}
              />
            )}
          </View>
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    alignSelf: 'center',
    marginBottom: 10,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  linkText: {
    color: '#2563EB',
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontWeight: 'bold',
    marginBottom: 6,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotPasswordText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#000',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  saveButtonText: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 16,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#CBD5E1',
  },
  dividerText: {
    marginHorizontal: 12,
    color: '#94A3B8',
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  iconButton: {
    backgroundColor: '#000',
    padding: 12,
    borderRadius: 8,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});

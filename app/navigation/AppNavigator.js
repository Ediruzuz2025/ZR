import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { View, Image, Text, TouchableOpacity } from 'react-native';
import * as Linking from 'expo-linking'; // <-- Step 1: Import Linking

// Import all your existing screens
import SplashScreen from '../screens/SplashScreen';
import AuthScreen from '../screens/AuthScreen';
import ProfileSetupScreen from '../screens/ProfileSetupScreen';
import VehicleInfoScreen from '../screens/DriverScreens/VehicleInfoScreen';
import TermsOfUseScreen from '../screens/TermsOfUseScreen';
import HomeScreen from '../screens/HomeScreen';
import PostRideScreen from '../screens/DriverScreens/PostRideScreen';

import MyBookingsScreen from '../screens/MyBookingsScreen';
import InboxScreen from '../screens/InboxScreen';
import MyRidesScreen from '../screens/DriverScreens/MyRidesScreen';
import ChatScreen from '../screens/ChatScreen';
import ProfileScreen from '../screens/ProfileScreen';
import ProfileViewScreen from '../screens/ProfileViewScreen';
import NotificationSetupScreen from '../screens/NotificationSetupScreen';
import AppSettingsScreen from '../screens/AppSettingsScreen';
import AboutScreen from '../screens/About';
import NotificationSettingsScreen from '../screens/NotificationSettingsScreen';
import RideResultsScreen from '../screens/passenger/RideResultsScreen';
import RideInfoScreen from '../screens/RideInfoScreen';
import IDVerificationScreen from '../screens/IDVerificationScreen';
import SetupPayoutsScreen from '../screens/DriverScreens/SetupPayoutsScreen';
import PayoutsDashboardScreen from '../screens/DriverScreens/PayoutsDashboardScreen';
import CarbonSavingsScreen from '../screens/CarbonSavings';
import ZuzuChatScreen from '../screens/ZuzuChatScreen'; // Adjust path as needed
import BookingView from '../screens/BookingView';
import PassengerBookingView from '../screens/PassengerBookingView';
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();




function MainTabs({ navigation }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: true,
        headerStyle: {
          backgroundColor: '#FFF',
          shadowColor: '#e5e5e5',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.3,
          shadowRadius: 2,
          elevation: 1,
        },
        headerTintColor: '#fff',
        headerTitleAlign: 'center',

        headerLeft: () => (
          <Image
            source={require('../../assets/images/Icon_Only.png')}
            style={{
              width: 36,
              height: 36,
              marginLeft: 16,
              borderRadius: 8,
            }}
            resizeMode="contain"
          />
        ),
        // ✅ Add a button to the right of the header
        headerRight: () => (
            <TouchableOpacity
              style={{backgroundColor:'#000', paddingHorizontal:10, padding: 5, borderRadius: 10, marginRight:10,}}
              onPress={() => navigation.navigate('PostRide')}
            >
            <Text style={{fontWeight:"bold", color:"#fff"}}>Post +</Text>

            </TouchableOpacity>

        ),
        tabBarStyle: {
          backgroundColor: '#FFF',
          borderTopWidth: 1,

        },
        tabBarActiveTintColor: '#000',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarLabelStyle: {
          fontSize: 12,
        },
        tabBarIcon: ({ color, size }) => {
          let iconName;
          switch (route.name) {
            case 'Home': iconName = 'home'; break;
            case 'Bookings': iconName = 'calendar'; break;

            case 'Rides': iconName = 'person'; break;
            case 'Inbox': iconName = 'chatbubble-ellipses-outline'; break;
            default: iconName = 'ellipse';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Bookings" component={MyBookingsScreen} />

      <Tab.Screen name="Rides" component={MyRidesScreen} />
      <Tab.Screen name="Inbox" component={InboxScreen} />
    </Tab.Navigator>
  );
}

//<Tab.Screen name="Help" component={ZuzuChatScreen} />
//case 'Help': iconName = 'help-buoy-outline'; break;

export default function AppNavigator() {


  return (
    <SafeAreaProvider>
      {/* <-- Step 4: Add NavigationContainer and pass the linking config */}

        <Stack.Navigator screenOptions={{
           headerStyle: {
           backgroundColor: '#fff',
           elevation: 4,
           },
           headerTintColor: '#000',
           headerTitleStyle: {
             fontWeight: 'bold',
             fontSize: 18,
           },
           headerBackVisible: true,
           headerBackTitle: 'back',
           headerBackButtonMenuEnabled: false,
         }}>
          {/* All your existing screens are here */}
          <Stack.Screen name="Splash" component={SplashScreen} options={{ headerShown: false }}/>
          <Stack.Screen name="Auth" component={AuthScreen} options={{ headerShown: false }}/>
          <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} options={{ title: "Profile Setup" }} />
          <Stack.Screen name="VehicleInfo" component={VehicleInfoScreen} options={{ title: "Vehicle Info", headerStyle: { backgroundColor: '#111' }, headerTintColor: '#fff', headerBackVisible: false, headerTitleStyle: { fontFamily: "Noto_Sans", fontSize: 18, }, }} />
          <Stack.Screen name="TermsOfUse" component={TermsOfUseScreen} options={{ title: "Terms Of Use", headerStyle: { backgroundColor: '#111' }, headerTintColor: '#fff', headerBackVisible: false, headerTitleStyle: { fontFamily: "Noto_Sans", fontSize: 18, }, }} />
          <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }}/>

          <Stack.Screen name="RideResults" component={RideResultsScreen} options={{ title: 'Ride Results' }} />
          <Stack.Screen name="PostRide" component={PostRideScreen} options={{ title: "Post Ride" }} />
          <Stack.Screen name="NotificationSetup" component={NotificationSetupScreen} options={{ headerShown: false }} />
          <Stack.Screen name="AppSettingsScreen" component={AppSettingsScreen} options={{ title: "Settings" }} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="About" component={AboutScreen} options={{ title: "About" }} />
          <Stack.Screen name="Chat" component={ChatScreen} options={{ title: "Chat" }} />
          <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: "Notification" }} />
          <Stack.Screen name="ProfileView" component={ProfileViewScreen} options={{ title: 'User Profile' }} />
          <Stack.Screen name="RideInfo" component={RideInfoScreen} options={{ title: 'Ride Info' }} />
          <Stack.Screen name="IDVerificationScreen" component={IDVerificationScreen} options={{ title: 'Verification' }} />
          <Stack.Screen name="PayoutsDashboardScreen" component={PayoutsDashboardScreen} options={{ title: 'Account History' }} />
          <Stack.Screen name="SetupPayoutsScreen" component={SetupPayoutsScreen} options={{ title: 'Payout Setup' }} />
          <Stack.Screen name="CarbonSavingsScreen" component={CarbonSavingsScreen} options={{ title: 'Carbon Savings' }} />
          <Stack.Screen name="BookingView" component={BookingView} options={{ title: 'Booking' }} />
          <Stack.Screen name="PassengerBookingView" component={PassengerBookingView} options={{ title: 'Booking' }} />
        </Stack.Navigator>

    </SafeAreaProvider>
  );
}
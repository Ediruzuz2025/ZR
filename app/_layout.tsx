import React, { useState, useEffect, useRef } from "react";
import "@/global.css"; // only if using with web or CSS-in-JS
import { GluestackUIProvider, Text } from "@gluestack-ui/themed";
import { config } from "../gluestack-ui.config";
import AppNavigator from "./navigation/AppNavigator";
import 'react-native-get-random-values';
import * as Font from "expo-font";
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const loadFonts = async () => {
  await Font.loadAsync({
    "Delius-Regular": require("../assets/fonts/Delius-Regular.ttf"),
    "DeliusUnicase-Bold": require("../assets/fonts/Noto_Sans/DeliusUnicase-Bold.ttf"),
    "Noto_Sans": require("../assets/fonts/Noto_Sans/NotoSans-VariableFont_wdth,wght.ttf"),
    "NotoSans-Bold": require("../assets/fonts/Noto_Sans/NotoSans-Bold.ttf"),
  });
};

export default function RootLayout() {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    loadFonts().then(() => setFontsLoaded(true));

    const setupNotifications = async () => {
      notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
        console.log('Foreground notification:', notification);
      });

      responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
        const data = response.notification.request.content.data;
        console.log('Notification tapped:', data);
        // TODO: Add navigation logic here
      });
    };

    setupNotifications();

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, []);

  if (!fontsLoaded) {
    return (
      <GluestackUIProvider config={config}>
        <Text>Loading...</Text>
      </GluestackUIProvider>
    );
  }

  return (
    <GluestackUIProvider config={config}>
      <AppNavigator />
    </GluestackUIProvider>
  );
}

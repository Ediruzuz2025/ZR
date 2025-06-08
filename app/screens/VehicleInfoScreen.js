import React, { useState } from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity, Image} from 'react-native';
import { db, auth } from '../../firebase/config';
import { doc, updateDoc } from 'firebase/firestore';
import Ionicons from "react-native-vector-icons/Ionicons";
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
  Icon, Heading
} from '@gluestack-ui/themed';
export default function VehicleInfoScreen({ navigation }) {
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [plate, setPlate] = useState('');
  const [seats, setSeats] = useState('');

  const handleSubmit = async () => {
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      vehicleInfo: {
        make,
        model,
        plateNumber: plate,
        seats: parseInt(seats)
      }
    });
    navigation.replace('TermsOfUse');
  };

  return (
  <>
      <Box height={250} bg="#0f0f0f">
        <Image
          source={require('../../assets/images/car-doodle.png') }
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </Box>

      <Box flex={1} px="$6" py="$6" bg="$white" borderTopLeftRadius="$3xl" borderTopRightRadius="$3xl" mt="-20">

          <Heading size="2xl" mb="$10" textAlign="center">Update Vehicle</Heading>
            <FormControl w="100%" mb="10">
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">Car Make</Text>
                </FormControl.Label>

                 <Input variant="outline" size="lg" bg="$white">
                   <Input.Input
                     placeholder="Enter your car's make year."
                     placeholderTextColor="$coolGray400"
                     value={make}
                     onChangeText={setMake}

                   />
                 </Input>
            </FormControl>
            <FormControl w="100%" mb="10">
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">Car Model</Text>
                </FormControl.Label>

                 <Input variant="outline" size="lg" bg="$white">
                   <Input.Input
                     placeholder="Enter your car's model."
                     placeholderTextColor="$coolGray400"
                     value={model}
                     onChangeText={setModel}
                   />
                 </Input>
            </FormControl>
            <FormControl w="100%" mb="10">
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">License Plate</Text>
                </FormControl.Label>

                 <Input variant="outline" size="lg" bg="$white">
                   <Input.Input
                     placeholder="Enter your car's License Plate Number."
                     placeholderTextColor="$coolGray400"
                     value={plate}
                     onChangeText={setPlate}
                   />
                 </Input>
            </FormControl>
            <FormControl w="100%" mb="10">
                <FormControl.Label>
                  <Text fontWeight="$bold" color="$black">Seats Available</Text>
                </FormControl.Label>

                 <Input variant="outline" size="lg" bg="$white">
                   <Input.Input
                     placeholder="Enter the number of seats available."
                     placeholderTextColor="$coolGray400"
                     value={seats}
                     onChangeText={setSeats}
                     keyboardType="phone-pad"
                   />
                 </Input>
            </FormControl>
            <Button bg="$black" size="lg" w="100%" action="primary" onPress={handleSubmit}>
               <Text color="$white" fontWeight="$bold">
                Finish Setup
               </Text>
            </Button>
      </Box>
  </>
  );
}



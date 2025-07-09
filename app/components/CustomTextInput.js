import React, { useState } from 'react';
import { TextInput, StyleSheet } from 'react-native';

// All the props are passed down to the built-in TextInput
const CustomTextInput = (props) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <TextInput
      {...props} // Pass all props (value, onChangeText, etc.)
      style={[styles.input, isFocused && styles.inputFocused, props.style]}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    />
  );
};

const styles = StyleSheet.create({
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  inputFocused: {
    borderColor: '#000', // Highlight color
    borderWidth: 2,
  },
});

export default CustomTextInput;
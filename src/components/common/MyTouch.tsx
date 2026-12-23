import React from 'react';
import { TouchableOpacity, TouchableOpacityProps } from 'react-native';

const MyTouch = (props: TouchableOpacityProps) => {
  return (
    <TouchableOpacity 
      activeOpacity={1} 
      {...props}
    >
      {props.children}
    </TouchableOpacity>
  );
};

export default MyTouch;

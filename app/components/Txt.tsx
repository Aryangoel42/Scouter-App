import React from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { colors, textStyleByToken } from './theme';

export type TxtVariant = keyof typeof textStyleByToken;
export type TxtColor = keyof typeof colors;

export interface TxtProps extends Omit<TextProps, 'style' | 'allowFontScaling' | 'maxFontSizeMultiplier'> {
  variant?: TxtVariant;
  color?: TxtColor;
  uppercase?: boolean;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
}

export function Txt({
  variant = 'body',
  color = 'ink',
  uppercase = false,
  align,
  style,
  children,
  ...rest
}: TxtProps): React.JSX.Element {
  const token = textStyleByToken[variant];
  const content =
    uppercase && typeof children === 'string' ? children.toUpperCase() : children;

  return (
    <Text
      {...rest}
      allowFontScaling={token.allowFontScaling}
      maxFontSizeMultiplier={token.maxFontSizeMultiplier}
      style={[
        token.style,
        { color: colors[color] },
        align ? { textAlign: align } : undefined,
        style,
      ]}
    >
      {content}
    </Text>
  );
}

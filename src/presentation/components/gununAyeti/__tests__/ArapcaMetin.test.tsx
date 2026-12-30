import * as React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { ArapcaMetin } from '../ArapcaMetin';

it('kutuyu son satırın altına uzatır, yerleşimi değiştirmez', () => {
  const e = render(<ArapcaMetin style={{ fontSize: 20 }}>بِسْمِ</ArapcaMetin>);
  const stil = () => StyleSheet.flatten(e.getByText('بِسْمِ').props.style);
  expect(stil().overflow).toBe('visible');
  expect(stil().minHeight).toBeUndefined();
  fireEvent(e.getByText('بِسْمِ'), 'textLayout', { nativeEvent: { lines: [{ y: 0, height: 40 }, { y: 40, height: 40 }] } });
  expect(stil()).toMatchObject({ minHeight: 92, marginBottom: -12 });
});

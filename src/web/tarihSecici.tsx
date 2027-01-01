/** Tarayıcıda `@react-native-community/datetimepicker`'in yerine geçer: tarayıcının kendi takvimi, Esc ya da dışına tıklayınca vazgeçilir. */
import * as React from 'react';

type Ozellikler = {
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onChange?: (e: { type: 'set' | 'dismissed' }, tarih?: Date) => void;
};

const yaz = (t?: Date) =>
  t && `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

const TarihSecici: React.FC<Ozellikler> = ({ value, minimumDate, maximumDate, onChange }) => {
  const pencere = React.useRef<HTMLDialogElement>(null);
  const alan = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    pencere.current?.showModal();
    try {
      alan.current?.showPicker();
    } catch {
      // Tarayıcı kendiliğinden açtırmadı; alan ekranda, tıklanınca açılır.
    }
  }, []);
  const vazgec = () => onChange?.({ type: 'dismissed' });
  return (
    <dialog ref={pencere} onCancel={vazgec} onClick={(e) => e.target === pencere.current && vazgec()} style={{ border: 0, borderRadius: 16, padding: 20 }}>
      <input
        ref={alan}
        type="date"
        defaultValue={yaz(value)}
        min={yaz(minimumDate)}
        max={yaz(maximumDate)}
        onChange={({ target }) => {
          if (!target.value || !target.validity.valid) return;
          const [yil, ay, gun] = target.value.split('-').map(Number);
          // Yıl elle yazılırken "0002" gibi ara değerler gelir.
          if (yil > 1900) onChange?.({ type: 'set' }, new Date(yil, ay - 1, gun, 12));
        }}
        style={{ fontSize: 20, padding: 8, minHeight: 44 }}
      />
    </dialog>
  );
};
export default TarihSecici;

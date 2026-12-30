/**
 * Redux hooks - tip guvenli versiyonlar
 */

import { useDispatch, useSelector, useStore, TypedUseSelectorHook } from 'react-redux';
import type { RootState, AppDispatch } from './store';

/**
 * Tip guvenli dispatch hook
 */
export const useAppDispatch = () => useDispatch<AppDispatch>();

/**
 * Tip guvenli selector hook
 */
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

/** Geri cagrinin CALISTIGI andaki durumu okumak icin (ekran sokulmus olabilir). */
export const useAppStore = () => useStore<RootState>();


import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import { Txt } from './ui';
import type { AlertState, AlertType } from './useAlert';

const COLORS: Record<AlertType, string> = {
  success: '#22C55E',
  error: '#EF4444',
  warning: '#FBBF24',
  info: '#0EA5E9',
};

type Props = { state: AlertState; onClose: () => void };

/** Boite d'alerte reutilisable. A utiliser a la place de Alert.alert(). */
export function AlertBox({ state, onClose }: Props) {
  const type = state.type ?? 'info';
  const color = COLORS[type];
  const dismissable = state.isDismissable !== false;
  const hasCancel = !!state.cancelText;
  const confirm = () => {
    onClose();
    state.onConfirm?.();
  };
  return (
    <Modal visible={state.visible} transparent animationType="fade" onRequestClose={dismissable ? onClose : undefined}>
      <Pressable style={s.backdrop} onPress={dismissable ? onClose : undefined}>
        <Pressable style={[s.box, { borderLeftColor: color }]} onPress={() => {}}>
          <Txt w="semi" style={s.title}>
            {state.title}
          </Txt>
          {state.message ? <Txt style={s.msg}>{state.message}</Txt> : null}
          <View style={s.row}>
            {hasCancel ? (
              <Pressable onPress={onClose} style={s.cancel} accessibilityRole="button">
                <Txt w="med" style={{ color: C.sub }}>
                  {state.cancelText}
                </Txt>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable onPress={confirm} style={[s.confirm, { backgroundColor: color }]} accessibilityRole="button">
              <Txt w="semi" style={{ color: type === 'warning' ? C.ink : C.white }}>
                {state.confirmText ?? 'OK'}
              </Txt>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(21,18,14,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 340, backgroundColor: C.card, borderRadius: 12, borderLeftWidth: 4, padding: 16 },
  title: { fontSize: 18, marginBottom: 6 },
  msg: { fontSize: 15, lineHeight: 22, color: C.sub },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  cancel: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  confirm: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, minWidth: 88, alignItems: 'center' },
});

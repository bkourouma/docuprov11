'use client';

import { forwardRef, useState } from 'react';
import { Button, type ButtonProps } from 'antd';

/**
 * Bouton de retrait ou de suppression : encre secondaire au repos, rouge d'erreur seulement au
 * survol et au focus. Un tableau de lignes ne répète ainsi pas autant d'icônes rouges que de
 * lignes ; le rouge n'apparaît qu'au moment où l'on s'apprête à agir.
 *
 * Transmet ses props et sa réf : à placer sous un `Popconfirm`, qui y injecte son `onClick`.
 */
export const RestDangerButton = forwardRef<HTMLButtonElement, ButtonProps>(
  function RestDangerButton({ style, onMouseEnter, onMouseLeave, onFocus, onBlur, ...rest }, ref) {
    const [active, setActive] = useState(false);
    return (
      <Button
        type="text"
        {...rest}
        ref={ref}
        style={{
          color: active ? 'var(--ant-color-error)' : 'var(--ant-color-text-secondary)',
          ...style,
        }}
        onMouseEnter={(e) => {
          setActive(true);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setActive(false);
          onMouseLeave?.(e);
        }}
        onFocus={(e) => {
          setActive(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setActive(false);
          onBlur?.(e);
        }}
      />
    );
  },
);
